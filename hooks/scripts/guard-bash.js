'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, shellCommand, verdict, disabled, safe } = require('./lib');

// One git option that can sit between `git` and its subcommand: -C <dir>, -c <k=v>, --git-dir <dir>, --no-pager...
// A value may hold quoted spaces (-c core.sshCommand="ssh -i key").
const VAL = `(?:[^\\s"']|"[^"]*"|'[^']*')+`;
// Each option parses one way only (-C never doubles as a bare flag), which keeps these regexes linear.
const VALUED = 'git-dir|work-tree|namespace|config-env|super-prefix';
const GIT_OPT = `(?:-[Cc]\\s+${VAL}|--(?:${VALUED})(?:=${VAL}|\\s+${VAL})|--(?!(?:${VALUED})\\b)[A-Za-z][\\w-]*(?:=${VAL})?|-[A-BD-Za-bd-z][\\w-]*)`;
// `git <options> <sub>` -> `git <sub>`, so `git -C dir reset --hard` meets the same rules as `git reset --hard`.
const GIT_OPTIONS = new RegExp(`\\bgit(?:\\s+${GIT_OPT})+(?=\\s+[a-z])`, 'g');
// Every `git push`: [1] the options before push, [2] its arguments up to the end of that command.
const GIT_PUSH = new RegExp(`\\bgit((?:\\s+${GIT_OPT})*)\\s+push\\b([^|;&\\n]*)`, 'g');
// Push options that take the next word as their value.
const VALUE_FLAGS = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
const PROTECTED = /^(main|master)$/;

// Regex rules run on the command with git's global options taken out. Push rules read the parsed push.
// Where a tool can't ask (Codex), every "ask" here falls back to deny with a reason.
const RULES = [
  { id: 'force-push', decision: 'deny', push: (p) => p.force, reason: 'Force-push is blocked, and a + refspec counts. Use --force-with-lease on your own branch, and only when asked.' },
  { id: 'no-verify', decision: 'deny', re: /\bgit\s+(commit|push|merge|rebase)\b[^|;&]*\s--no-verify\b/, reason: 'Skipping git hooks (--no-verify) is blocked. Fix what the hook reports.' },
  { id: 'reset-hard', decision: 'ask', re: /\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/, reason: 'This discards uncommitted work. Confirm first.' },
  { id: 'push-main', decision: 'ask', push: (p) => p.main, reason: 'Pushing directly to main/master. Confirm this is intended.' },
  { id: 'push-mirror', decision: 'ask', push: (p) => p.mirror, reason: 'git push --mirror makes the remote match this repo exactly, and can overwrite or delete every branch and tag there. Confirm first.' },
  { id: 'push-delete', decision: 'ask', push: (p) => p.deletes, reason: 'This push deletes branches or tags on the remote. Confirm the names first.' },
  { id: 'rm-rf-root', decision: 'deny', re: /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+(\/|~|\$HOME)(\s|$)/, reason: 'Recursive delete of a root or home path is blocked.' },
  { id: 'sql-destructive', decision: 'ask', re: /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE?)\b/i, reason: 'Destructive SQL. Confirm the target and that a backup exists.' },
  { id: 'infra-apply', decision: 'ask', re: /\b(terraform|tofu)\s+(apply|destroy)\b|\bkubectl\s+(delete|apply)\b|\bhelm\s+(uninstall|upgrade)\b/, reason: 'Infrastructure change. Confirm environment and plan first.' },
  { id: 'env-read', decision: 'ask', re: /(^|[\s<|;&])(cat|less|more|head|tail|bat)\s+[^|;&]*\.env(\.[\w-]+)?(\s|$)/, reason: 'Reading a .env file may expose secrets. Confirm first.' },
  { id: 'gh-remote', decision: 'ask', re: /\bgh\s+(pr\s+merge|pr\s+review\b[^|;&\n]*\s--approve|repo\s+(delete|edit|rename|archive)|release\s+delete|api\b[^|;&\n]*\s(-X|--method)[\s=]*['"]?(DELETE|PUT|PATCH)\b|api\s+graphql\b[^|;&\n]*\bmutation\b)/i, reason: 'This changes the repo on GitHub (a merge, approval, delete, rename, settings change or API write). Confirm first.' },
];

// The branch checked out in the repo that holds `start`, read from .git/HEAD (linked worktrees too).
// null when there's no repo, HEAD is detached, or anything looks odd: never guess.
function currentBranch(start) {
  try {
    for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
      const dotGit = path.join(dir, '.git');
      if (fs.existsSync(dotGit)) {
        let gitDir = dotGit;
        if (fs.statSync(dotGit).isFile()) {
          const link = fs.readFileSync(dotGit, 'utf8').match(/^gitdir:\s*(.+)$/m);
          if (!link) return null;
          gitDir = path.resolve(dir, link[1].trim());
        }
        const head = path.join(gitDir, 'HEAD');
        const stat = fs.statSync(head);
        if (!stat.isFile() || stat.size > 4096) return null;
        const ref = fs.readFileSync(head, 'utf8').match(/^ref:\s*refs\/heads\/(\S+)/m);
        return ref ? ref[1] : null;
      }
      if (path.dirname(dir) === dir) return null;
    }
  } catch {
    return null;
  }
}

// Where the remote branch of a refspec lands: `+HEAD:refs/heads/main` -> `main`.
function target(refspec) {
  const spec = refspec.replace(/^\+/, '');
  return spec.slice(spec.lastIndexOf(':') + 1).replace(/^refs\/heads\//, '');
}

// What each `git push` in the command would do. dir is the project folder from the input, or null if unknown.
function pushes(cmd, dir) {
  const found = [];
  for (const [, opts, rest] of cmd.matchAll(GIT_PUSH)) {
    const words = rest.trim().split(/\s+/).map((w) => w.replace(/["'`()]/g, '')).filter(Boolean);
    const flags = [];
    const args = [];
    for (let i = 0; i < words.length; i++) {
      if (words[i] === '--') {
        args.push(...words.slice(i + 1));
        break;
      }
      if (words[i].startsWith('-')) {
        flags.push(words[i].split('=')[0]);
        if (VALUE_FLAGS.has(words[i])) i++;
      } else {
        args.push(words[i]);
      }
    }
    const refspecs = args.slice(1);
    const short = flags.filter((f) => /^-[a-zA-Z]+$/.test(f)).join('');
    const has = (...names) => flags.some((f) => names.includes(f));
    // No refspec (or just HEAD) pushes the current branch, unless a flag picks what to push.
    const implicit = refspecs.every((r) => /^\+?HEAD$/.test(r)) && !has('--tags', '--all', '--branches', '--mirror');
    const chdir = opts.match(/-C\s+((?:[^\s"']|"[^"]*"|'[^']*')+)/);
    const repo = dir && !/--git-dir|--work-tree/.test(opts) ? path.resolve(dir, chdir ? chdir[1].replace(/["']/g, '') : '.') : null;
    found.push({
      force: has('--force') || short.includes('f') || refspecs.some((r) => r.startsWith('+')),
      deletes: has('--delete', '--prune') || short.includes('d') || refspecs.some((r) => /^\+?:/.test(r)),
      mirror: has('--mirror'),
      main: has('--all', '--branches') || refspecs.some((r) => PROTECTED.test(target(r))) || (implicit && !!repo && PROTECTED.test(currentBranch(repo) || '')),
    });
  }
  return found;
}

safe(() => {
  const input = readInput();
  const h = harness(input);
  const cmd = shellCommand(input);
  if (!cmd) return;
  // Only trust a folder the tool told us about; the hook's own cwd may be the plugin folder.
  const roots = Array.isArray(input.workspace_roots) ? input.workspace_roots.filter((r) => typeof r === 'string') : [];
  const dir = (typeof input.cwd === 'string' && input.cwd) || roots[0] || null;
  const plain = cmd.replace(GIT_OPTIONS, 'git');
  const pushList = pushes(cmd, dir);
  const hits = RULES.filter((rule) => !disabled(rule.id) && (rule.re ? rule.re.test(plain) : pushList.some(rule.push))).map((rule) => ({ rule, reason: rule.reason }));
  verdict(h, 'shell', hits);
});
