'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, shellCommand, verdict, disabled, safe } = require('./lib');
const { hasSecret } = require('./secrets');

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
// main and master always; a team adds its own (develop, release/*) in GANDALF_PROTECTED_BRANCHES, comma-separated,
// where * stands for any text. An entry that isn't a branch name adds nothing.
function protectedBranches() {
  const extra = String(process.env.GANDALF_PROTECTED_BRANCHES || '').split(',').map((b) => b.trim()).filter((b) => /^[\w./*-]+$/.test(b));
  const glob = (b) => b.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^(?:main|master${extra.map((b) => `|${glob(b)}`).join('')})$`);
}
const PROTECTED = protectedBranches();

// Every rule reads the live command: text that is only carried (a commit message, a search pattern, a heredoc
// saved to a file) is blanked first, see shell-text.js. Regex rules also have git's global options taken out.
// Push rules read the parsed push. Where a tool can't ask (Codex), every "ask" here falls back to deny with a reason.
const RULES = [
  { id: 'force-push', decision: 'deny', push: (p) => p.force, reason: 'Force-push is blocked, and a + refspec counts. Use --force-with-lease on your own branch, and only when asked.' },
  { id: 'no-verify', decision: 'deny', test: skipsHooks, reason: 'Skipping git hooks (--no-verify, commit -n, core.hooksPath, HUSKY=0) is blocked. Fix what the hook reports.' },
  { id: 'reset-hard', decision: 'ask', re: /\bgit\s+(reset\s+--hard|clean\b[^|;&\n]*\s(-[a-zA-Z]*f[a-zA-Z]*|--force)(?=\s|$))/, reason: 'This discards uncommitted work. Confirm first.' },
  { id: 'push-main', decision: 'ask', push: (p) => p.main, reason: 'Pushing directly to main/master, or to a branch listed in GANDALF_PROTECTED_BRANCHES. Confirm this is intended.' },
  { id: 'push-mirror', decision: 'ask', push: (p) => p.mirror, reason: 'git push --mirror makes the remote match this repo exactly, and can overwrite or delete every branch and tag there. Confirm first.' },
  { id: 'push-delete', decision: 'ask', push: (p) => p.deletes, reason: 'This push deletes branches or tags on the remote. Confirm the names first.' },
  { id: 'rm-rf-root', decision: 'deny', test: deletesRoot, reason: 'Recursive delete of a root or home path is blocked.' },
  { id: 'sql-destructive', decision: 'ask', test: (plain) => SQL_DESTRUCTIVE.test(plain) || deletesEveryRow(plain), reason: 'Destructive SQL. Confirm the target and that a backup exists.' },
  { id: 'infra-apply', decision: 'ask', test: (plain) => changesInfra(plain, INFRA), reason: 'Infrastructure change or delete. Confirm the environment and the plan first.' },
  { id: 'deploy-run', decision: 'warn', test: (plain) => changesInfra(plain, DEPLOY), reason: 'This deploys or changes running infrastructure (pulumi up, cdk deploy, kubectl patch, scale or drain, helm install, gh workflow run). Check the target environment first.' },
  { id: 'secret-in-command', decision: 'warn', test: (plain, live, raw) => hasSecret(raw), reason: 'This command holds what looks like a secret or private key, which lands in shell history, logs and this transcript. Use an env var or the secret store, and rotate it if it was real.' },
  { id: 'env-write', decision: 'warn', test: (plain) => writes(plain).some(isEnvFile), reason: 'This writes to a .env file, which holds secrets. Confirm with the user first.' },
  { id: 'lint-config-write', decision: 'warn', test: (plain) => writes(plain).some(isLintConfig), reason: "This writes to lint config from the shell. Confirm it isn't weakening a check to get green." },
  { id: 'env-read', decision: 'ask', re: /(^|[\s<|;&])(cat|less|more|head|tail|bat)\s+[^|;&]*\.env(\.(?!(?:example|sample|template)(?:\s|$))[\w-]+)?(\s|$)/, reason: 'Reading a .env file may expose secrets. Confirm first.' },
  { id: 'gh-remote', decision: 'ask', test: (plain) => GH_REMOTE.test(plain) || ghApiWrite(plain), reason: 'This changes the repo on GitHub (a merge, approval, delete, rename, settings change or API write). Confirm first.' },
];

const GH_REMOTE = /\bgh\s+(pr\s+merge|pr\s+review\b[^|;&\n]*\s(--approve|-a)\b|repo\s+(delete|edit|rename|archive)|release\s+delete|api\b[^|;&\n]*\s(-X|--method)[\s=]*['"]?(DELETE|PUT|PATCH)\b|api\s+graphql\b[^|;&\n]*\bmutation\b)/i;

// `gh api` sends a POST when it has fields, with no -X: a merge (/merges, /pulls/N/merge) or an approving review.
function ghApiWrite(plain) {
  return plain.split(/[|;&\n]+/).some((seg) => {
    if (!/\bgh\s+api\b/.test(seg)) return false;
    if (/\bevent=APPROVE\b/.test(seg)) return true;
    const writes = /\s(-[fF]|--field|--raw-field|--input)(\s|=)/.test(seg) || /\s(-X|--method)[\s=]*['"]?(POST|PUT)\b/i.test(seg);
    return writes && /\/(merges|pulls\/\d+\/merge)\b/.test(seg);
  });
}

const SQL_DESTRUCTIVE = /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE?)\b/i;
// DELETE FROM a table with no WHERE before the statement ends empties it. The table name may be quoted.
const DELETE_FROM = /\bDELETE\s+FROM\s+(?:"[^"\n]*"|`[^`\n]*`|\[[^\]\n]*\]|[\w.$])+([^;'"]*)/gi;
function deletesEveryRow(plain) {
  for (const m of plain.matchAll(DELETE_FROM)) if (!/\bWHERE\b/i.test(m[1])) return true;
  return false;
}

// Quoted text (a commit message, a heredoc line) is never a flag.
const unquoted = (cmd) => cmd.replace(/"[^"]*"|'[^']*'/g, '""');

// The live command. If the reader is missing, breaks or answers anything but the same-length string it promises,
// the rules read the whole command, as they did before it existed.
function liveText(cmd) {
  try {
    const out = require('./shell-text').liveText(cmd);
    return typeof out === 'string' && out.length === cmd.length ? out : cmd;
  } catch {
    return cmd;
  }
}

// terraform, kubectl or helm changing what is deployed, and deletes no one can undo: a Pulumi or CDK destroy,
// Terraform state removed or overwritten, a cloud CLI deleting, terminating or deregistering (aws, gcloud, az).
// Up to four words (a --profile, a service, a resource type) may sit between the CLI and its verb. Asking for help,
// or a dry run that says so, changes nothing: --dry-run alone, =client, =server or =true, and aws s3's --dryrun.
// --dry-run=none and =false are real runs.
const INFRA = new RegExp([
  /\b(?:terraform|tofu)\s+(?:apply|destroy|state\s+(?:rm|push)|workspace\s+delete)\b/,
  /\bkubectl\s+(?:delete|apply)\b/, /\bhelm\s+(?:uninstall|upgrade)\b/,
  /\b(?:pulumi|cdk|cdktf)\s+destroy\b/, /\bpulumi\s+stack\s+rm\b/,
  /\baws\s+(?:\S+\s+){0,4}?(?:s3\s+(?:rm|rb)\b|(?:delete|terminate|deregister)-[\w-]+)/,
  /\b(?:gcloud|az)\s+(?:\S+\s+){1,4}?delete\b/,
].map((r) => r.source).join('|'));
const CHANGES_NOTHING = /\s(?:--help|-help|-h|--dryrun|--dry-run(?:=(?:client|server|true))?)(?=\s|$)/;
// Deploys and changes to running workloads: these warn for one minor version before they may ask (CLAUDE.md rule 5).
const DEPLOY = /\bpulumi\s+up\b|\b(?:cdk|cdktf)\s+deploy\b|\bkubectl\s+(?:patch|scale|drain|rollout\s+restart)\b|\bhelm\s+(?:install|rollback)\b|\bgh\s+workflow\s+run\b/;
function changesInfra(plain, re) {
  return plain.split(/[|;&\n()`]+/).some((seg) => {
    const hit = re.exec(seg);
    // The flag has to be this command's own: not inside quotes, and not after a bare `--`.
    return hit && !CHANGES_NOTHING.test(unquoted(seg.slice(hit.index)).split(/\s--(?=\s|$)/)[0]);
  });
}

// Files a command writes to: redirect and tee targets, the last argument of cp and mv, every file sed -i or perl -i
// names, and dd's of=. Read from the live command, so quoted text that is only carried never counts. Word by word.
function writes(plain) {
  const out = [];
  const bare = (w) => w.replace(/["'`]/g, '');
  for (const m of plain.matchAll(/(?:^|[^<>&\d-])\d?>>?\|?\s*([^\s;|&<>()]+)/g)) out.push(bare(m[1]));
  for (const seg of plain.split(/[|;&\n()`]+/)) {
    const words = seg.trim().split(/\s+/).map(bare).filter(Boolean);
    const at = words.findIndex((w) => /^(?:\S*\/)?(?:tee|cp|mv|sed|perl|dd)$/.test(w));
    if (at < 0) continue;
    const cmd = words[at].replace(/^.*\//, '');
    const args = words.slice(at + 1);
    if (cmd === 'tee') out.push(...args.filter((w) => !w.startsWith('-')));
    else if (cmd === 'cp' || cmd === 'mv') out.push(args[args.length - 1] || '');
    else if (cmd === 'dd') out.push(...args.filter((w) => w.startsWith('of=')).map((w) => w.slice(3)));
    else if (args.some((w) => /^-[a-zA-Z]*i/.test(w) || w.startsWith('--in-place'))) out.push(...args.filter((w) => !w.startsWith('-')));
  }
  return out.filter(Boolean);
}
const isEnvFile = (file) => /^\.env(\.|$)/.test(path.basename(file)) && !/\.(example|sample|template)$/.test(file);
function isLintConfig(file) {
  try {
    return require(path.join(__dirname, '..', '..', 'skills', 'code-review', 'floor-guard.js')).LINT_CONFIG.test(path.basename(file));
  } catch {
    return false; // fail open for this rule only
  }
}

// A git commit, push, merge or rebase that skips the repo's hooks: --no-verify, `commit -n` (its short form; -n means
// something else on push, merge and rebase), a core.hooksPath override for that one command, or husky's HUSKY=0.
function skipsHooks(plain, raw) {
  const cmd = unquoted(plain);
  if (/\bgit\s+(commit|push|merge|rebase)\b[^|;&\n]*\s--no-verify\b/.test(cmd)) return true;
  if (/\bgit\s+commit\b[^|;&\n]*\s-[^\s\-mFcCtS]*n/.test(cmd)) return true;
  const bare = unquoted(raw);
  const hooked = /\bgit\b[^|;&\n]*\s(commit|push|merge|rebase)\b/.test(bare);
  return hooked && (/\bcore\.hooksPath\s*=/i.test(raw) || /(^|[\s;&|])HUSKY=0\b/.test(bare));
}

// rm with a recursive flag (-r, -R, --recursive, in any bundle or order) and a target that is /, ~ or $HOME, quoted
// or not, with a trailing slash or /*. Word by word, so a long command can't make it backtrack.
const ROOT_TARGET = /^(\/|~|\$HOME|\$\{HOME\})\/?\*?$/;
function deletesRoot(plain) {
  for (const seg of plain.split(/[|;&\n()`]+/)) {
    const words = seg.trim().split(/\s+/);
    const at = words.findIndex((w) => /^(\S*\/)?rm$/.test(w));
    if (at < 0) continue;
    let recursive = false;
    let root = false;
    for (const word of words.slice(at + 1)) {
      const w = word.replace(/["']/g, '');
      if (w === '--recursive' || (/^-[a-zA-Z]+$/.test(w) && /[rR]/.test(w))) recursive = true;
      else if (ROOT_TARGET.test(w)) root = true;
    }
    if (recursive && root) return true;
  }
  return false;
}

// Shell steps that move, rename, delete or rewrite files in place.
const MUTATES = /\b(?:git\s+(?:mv|rm)|mv|rm|rmdir|rename|unlink|truncate)\s|\bsed\s+(?:[^|;&]*\s)?-[a-zA-Z]*i|\bsed\s+[^|;&]*--in-place|\bperl\s+-[a-zA-Z]*i|--remove-source-files|\bfind\b[^|;&]*\s-(?:delete|exec\s+(?:git\s+)?(?:mv|rm))\b/;
// A redirect that overwrites or appends to a file under memory-bank/.
const REDIRECT = />>?\s*["']?(\.\/)?memory-bank\//;
const KEEP_BOTH = { id: 'memory-bank-keep-both', decision: 'ask' };
const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Keep both means the other tool's files in memory-bank/ stay as they are. A command that moves, renames, deletes
// or rewrites one of them, or the whole bank, needs a fresh yes. Returns what it would touch, or null.
function touchesKept(cmd, dir) {
  if (!dir || !cmd.includes('memory-bank') || !(MUTATES.test(cmd) || REDIRECT.test(cmd))) return null;
  let s;
  try {
    s = require(path.join(__dirname, '..', '..', 'skills', 'memory', 'memory-bank.js')).survey(dir);
  } catch {
    return null;
  }
  if (s.state !== 'mixed') return null;
  // The whole bank as an argument (not just `cd memory-bank`) takes the kept files with it.
  const whole = [...cmd.matchAll(/(^|[\s"'=])(\.\/)?memory-bank\/?(?=$|[\s"';|&)])/g)].some((m) => !/\bcd\s+["']?$/.test(cmd.slice(0, m.index + m[1].length)));
  if (whole && MUTATES.test(cmd)) return 'memory-bank/';
  const inside = /\bcd\s+["']?(\.\/)?memory-bank\b/.test(cmd);
  const redirected = (name) => new RegExp(`>>?\\s*["']?(\\./)?memory-bank/${escape(name)}`).test(cmd);
  const named = (name) => cmd.includes(`memory-bank/${name}`) || (inside && new RegExp(`(^|[\\s/"'])${escape(name)}($|[\\s/"';|&])`).test(cmd));
  const hit = s.other.find((name) => (MUTATES.test(cmd) && named(name)) || redirected(name));
  return hit ? `memory-bank/${hit}` : null;
}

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

// What each `git push` in the live command would do. dir is the project folder from the input, or null if unknown.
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
    const implicit = refspecs.every((r) => /^\+?(HEAD|@)$/.test(r)) && !has('--tags', '--all', '--branches', '--mirror');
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
  const live = liveText(cmd);
  const plain = live.replace(GIT_OPTIONS, 'git');
  const pushList = pushes(live, dir);
  const matches = (rule) => (rule.re ? rule.re.test(plain) : rule.test ? rule.test(plain, live, cmd) : pushList.some(rule.push));
  const hits = RULES.filter((rule) => !disabled(rule.id) && matches(rule)).map((rule) => ({ rule, reason: rule.reason }));
  const kept = !disabled(KEEP_BOTH.id) && touchesKept(cmd, dir);
  if (kept) hits.push({ rule: KEEP_BOTH, reason: `This changes ${kept}, which holds the other tool's memory bank files the user chose to keep as they are (Keep both). Ask the user before you move, rename, delete or rewrite them.` });
  verdict(h, 'shell', hits);
});
