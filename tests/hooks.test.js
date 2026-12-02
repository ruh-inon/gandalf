'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CLEAN_ENV = { GANDALF_HOOKS: '', GANDALF_DISABLED: '', CURSOR_PLUGIN_ROOT: '', CURSOR_VERSION: '' };

// Runs a hook script and returns its parsed stdout (or null when it stays silent).
function exec(script, input, { harness, env = {} } = {}) {
  const args = [path.join(ROOT, 'hooks/scripts', script), ...(harness ? ['--harness', harness] : [])];
  const r = spawnSync('node', args, {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { ...process.env, ...CLEAN_ENV, ...env },
    encoding: 'utf8',
  });
  assert.strictEqual(r.status, 0, 'hooks always exit 0');
  return r.stdout ? JSON.parse(r.stdout) : null;
}

// Normalise each tool's output to { decision, reason } so one assertion style fits all three.
function verdict(out) {
  if (!out) return null;
  if (out.hookSpecificOutput) return { decision: out.hookSpecificOutput.permissionDecision, reason: out.hookSpecificOutput.permissionDecisionReason };
  return { decision: out.permission, reason: out.agent_message };
}
const decision = (out) => (verdict(out) || {}).decision || null;

// A folder that looks like a git repo checked out on `branch`. worktree: true uses a .git file, as linked worktrees do.
function fakeRepo(branch, { worktree = false } = {}) {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-repo-'));
  const gitDir = worktree ? fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-wt-')) : path.join(dir, '.git');
  fs.mkdirSync(gitDir, { recursive: true });
  fs.writeFileSync(path.join(gitDir, 'HEAD'), `ref: refs/heads/${branch}\n`);
  if (worktree) fs.writeFileSync(path.join(dir, '.git'), `gitdir: ${gitDir}\n`);
  return dir;
}

// --- Claude Code ---------------------------------------------------------------
const bash = (command, env) => exec('guard-bash.js', { tool_name: 'Bash', tool_input: { command } }, { harness: 'claude', env });
const edit = (tool_input, env) => exec('guard-edit.js', { tool_name: 'Write', tool_input }, { harness: 'claude', env });

test('claude guard-bash: blocks force-push, allows --force-with-lease', () => {
  assert.strictEqual(decision(bash('git push --force origin feat/x')), 'deny');
  assert.strictEqual(decision(bash('git push -f')), 'deny');
  assert.strictEqual(bash('git push --force-with-lease origin feat/x'), null);
});

test('claude guard-bash: blocks --no-verify', () => {
  assert.strictEqual(decision(bash('git commit -m "x" --no-verify')), 'deny');
});

test('claude guard-bash: asks for push to main, destructive SQL, infra apply, reset --hard, .env reads', () => {
  for (const c of ['git push origin main', 'psql -c "DROP TABLE users"', 'terraform apply -auto-approve', 'git reset --hard HEAD~1', 'cat .env']) {
    assert.strictEqual(decision(bash(c)), 'ask', c);
  }
});

test('claude guard-bash: ordinary commands pass', () => {
  for (const c of ['git status', 'npm test', 'git push origin feat/main-menu', 'git push -u origin feat/x', 'git push origin feat/x --follow-tags', 'git -C repo status', 'git log -p --format=%H', 'ls -la', 'cat .env.example.md']) {
    assert.strictEqual(bash(c), null, c);
  }
});

test('claude guard-bash: git global options, + refspecs and short-flag bundles cannot sneak a force-push past', () => {
  for (const c of [
    'git -C repo push --force origin main',
    'git -c core.x=y push -f',
    'git --no-pager push -f origin x',
    'git -c core.sshCommand="ssh -i k" push --force origin x',
    'git --git-dir /r/.git push -f origin x',
    'git push origin +main',
    'git push origin +feat:feat',
    'git push -uf origin x',
    'bash -c "git push -f origin x"',
    'echo $(git push -f)',
    '/usr/bin/git push --force origin x',
    'git -c x=y commit --no-verify -m x',
  ]) {
    assert.strictEqual(decision(bash(c)), 'deny', c);
  }
  assert.strictEqual(decision(bash('git -C repo reset --hard')), 'ask');
  assert.strictEqual(bash('git -C repo push --force-with-lease origin feat/x'), null);
});

test('claude guard-bash: asks before pushing to main however the target is spelled', () => {
  for (const c of ['git push origin HEAD:refs/heads/main', 'git -C repo push origin main', 'git push origin feat:master', 'git push --all origin']) {
    assert.strictEqual(decision(bash(c)), 'ask', c);
  }
  assert.strictEqual(bash('git push origin main:feat/x'), null, 'pushing local main to another branch is fine');
});

test('claude guard-bash: a push with no target asks only when the current branch is main', () => {
  const at = (command, cwd) => exec('guard-bash.js', { tool_name: 'Bash', tool_input: { command }, cwd }, { harness: 'claude' });
  const onMain = fakeRepo('main');
  const onFeat = fakeRepo('feat/x');
  for (const c of ['git push', 'git push -u origin', 'git push origin HEAD']) {
    assert.strictEqual(decision(at(c, onMain)), 'ask', c);
  }
  assert.strictEqual(decision(at('git push', path.join(onMain, 'src'))), 'ask', 'found from a subfolder');
  assert.strictEqual(decision(at('git push', fakeRepo('master', { worktree: true }))), 'ask', 'linked worktree');
  assert.strictEqual(decision(at(`git -C ${onMain} push`, onFeat)), 'ask', '-C points at the repo that is pushed');
  assert.strictEqual(at('git push', onFeat), null);
  assert.strictEqual(at('git push --tags', onMain), null, 'tags only');
  assert.strictEqual(at('git push origin feat/x', onMain), null, 'explicit target');
  assert.strictEqual(bash('git push'), null, 'no cwd in the input: never guesses');
});

test('claude guard-bash: asks before a mirror push or deleting remote branches and tags', () => {
  for (const c of ['git push --mirror', 'git push --mirror origin', 'git push origin --delete feat/x', 'git push origin -d feat/x', 'git push origin :feat/x', 'git push origin :refs/tags/v1.0.0', "git push --prune origin 'refs/heads/*:refs/heads/*'"]) {
    assert.strictEqual(decision(bash(c)), 'ask', c);
  }
  assert.match(verdict(bash('git push --mirror')).reason, /--mirror/);
  assert.match(verdict(bash('git push origin :feat/x')).reason, /deletes/);
});

test('claude guard-bash: asks before gh commands that change the repo on GitHub', () => {
  for (const c of [
    'gh pr merge 2 --squash',
    'gh repo delete o/r --yes',
    'gh repo edit --visibility public',
    'gh repo rename gandalf2',
    'gh repo archive o/r',
    'gh release delete v1.0.0',
    'gh api -X DELETE repos/o/r/git/refs/heads/x',
    'gh api --method=PATCH repos/o/r -f visibility=public',
    'gh api repos/o/r/pulls/1/merge -X PUT',
    'gh pr review 2 --approve',
    `gh api graphql -f query='mutation { deleteRef(input: {refId: "x"}) { clientMutationId } }'`,
  ]) {
    assert.strictEqual(decision(bash(c)), 'ask', c);
  }
  for (const c of ['gh pr view 2', 'gh pr create --fill', 'gh pr list', 'gh pr review 2 --comment -b ok', 'gh repo view', 'gh api repos/o/r', 'gh api -X GET repos/o/r/pulls', `gh api graphql -f query='query { viewer { login } }'`]) {
    assert.strictEqual(bash(c), null, c);
  }
});

test('claude guard-bash: stays fast on long or odd git commands', () => {
  for (const c of ['git ' + '-c a=b '.repeat(3000) + 'status', 'git ' + '-C '.repeat(3000), 'git push ' + 'x '.repeat(5000)]) {
    const started = Date.now();
    bash(c);
    assert.ok(Date.now() - started < 3000, `returned promptly for ${c.slice(0, 30)}...`);
  }
});

test('claude guard-bash: rules can be disabled', () => {
  assert.strictEqual(bash('git push origin main', { GANDALF_DISABLED: 'push-main' }), null);
  assert.strictEqual(bash('git push --force', { GANDALF_HOOKS: 'off' }), null);
  assert.strictEqual(bash('gh repo delete o/r', { GANDALF_DISABLED: 'gh-remote' }), null);
  assert.strictEqual(bash('git push --mirror', { GANDALF_DISABLED: 'push-mirror' }), null);
  assert.strictEqual(bash('git push origin :x', { GANDALF_DISABLED: 'push-delete' }), null);
});

test('claude guard-edit: secrets denied, env asks, lint config asks, normal passes', () => {
  assert.strictEqual(decision(edit({ file_path: 'a.js', content: 'const k = "AKIAABCDEFGHIJKLMNOP";' })), 'deny');
  assert.strictEqual(decision(edit({ file_path: 'k.pem', content: '-----BEGIN PRIVATE KEY-----\nabc' })), 'deny');
  assert.strictEqual(decision(edit({ file_path: '/r/.env', content: 'A=1' })), 'ask');
  assert.strictEqual(edit({ file_path: '/r/.env.example', content: 'A=' }), null);
  assert.strictEqual(decision(edit({ file_path: '/r/eslint.config.js', content: 'x' })), 'ask');
  assert.strictEqual(edit({ file_path: '/r/src/app.ts', content: 'export const a = 1;' }), null);
});

test('claude guard-edit: reads Edit, MultiEdit and NotebookEdit inputs, ignores the replaced text', () => {
  assert.strictEqual(decision(edit({ file_path: 'a.js', old_string: 'x', new_string: 'AKIAABCDEFGHIJKLMNOP' })), 'deny');
  assert.strictEqual(decision(edit({ file_path: 'a.js', edits: [{ old_string: 'x', new_string: 'ghp_' + 'a'.repeat(36) }] })), 'deny');
  assert.strictEqual(decision(edit({ notebook_path: 'n.ipynb', new_source: 'sk-' + 'a'.repeat(40) })), 'deny');
  assert.strictEqual(edit({ file_path: 'a.js', old_string: 'AKIAABCDEFGHIJKLMNOP', new_string: 'process.env.KEY' }), null);
});

test('claude guard-edit: weakened-check asks only when a silencer or skip is new', () => {
  assert.strictEqual(decision(edit({ file_path: 'src/a.ts', content: '// @ts-ignore\nfoo();' })), 'ask');
  assert.match(verdict(edit({ file_path: 't/a.test.js', new_string: "it.skip('x', f)", old_string: "it('x', f)" })).reason, /js-skip/);
  assert.strictEqual(decision(edit({ file_path: 'A.java', new_string: '@Disabled\nvoid t() {}', old_string: 'void t() {}' })), 'ask');
  assert.strictEqual(edit({ file_path: 'a.ts', old_string: '// eslint-disable-next-line\nx()', new_string: '// eslint-disable-next-line\ny()' }), null, 'marker already there');
  assert.strictEqual(edit({ file_path: 'A.java', content: '@SuppressWarnings("unchecked")\nclass A {}' }), null, '@SuppressWarnings is deliberately allowed');
  assert.strictEqual(edit({ file_path: 'a.ts', content: '// @ts-ignore\nfoo();' }, { GANDALF_DISABLED: 'weakened-check' }), null);
});

test('claude guard-edit: a full rewrite keeps markers that were already on disk', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-edit-'));
  const file = path.join(dir, 'a.py');
  fs.writeFileSync(file, 'import x  # noqa\n');
  assert.strictEqual(edit({ file_path: file, content: 'import x  # noqa\nimport y\n' }), null);
  assert.strictEqual(decision(edit({ file_path: file, content: 'import x  # noqa\nimport y  # noqa\n' })), 'ask');
});

test('claude output shape', () => {
  const out = bash('git push --force');
  assert.strictEqual(out.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.match(out.hookSpecificOutput.permissionDecisionReason, /^\[gandalf\] /);
});

// --- Cursor --------------------------------------------------------------------
const cursorShell = (command) => exec('guard-bash.js', { hook_event_name: 'beforeShellExecution', command, cwd: '/r' }, { harness: 'cursor' });
const cursorEdit = (tool_input) => exec('guard-edit.js', { hook_event_name: 'preToolUse', tool_name: 'Write', tool_input }, { harness: 'cursor' });

test('cursor guard-bash: beforeShellExecution input, deny and ask both supported', () => {
  const out = cursorShell('git push --force origin x');
  assert.deepStrictEqual(Object.keys(out).sort(), ['agent_message', 'permission', 'user_message']);
  assert.strictEqual(out.permission, 'deny');
  assert.strictEqual(cursorShell('git push origin main').permission, 'ask');
  assert.strictEqual(cursorShell('git status'), null);
});

test('cursor guard-bash: remote-repo rules, and a plain push from main uses the input cwd', () => {
  assert.strictEqual(cursorShell('git -C r push --force origin x').permission, 'deny');
  assert.strictEqual(cursorShell('git push origin +main').permission, 'deny');
  for (const c of ['git push --mirror', 'git push origin --delete x', 'gh repo edit --visibility public']) {
    assert.strictEqual(cursorShell(c).permission, 'ask', c);
  }
  const out = exec('guard-bash.js', { hook_event_name: 'beforeShellExecution', command: 'git push', cwd: fakeRepo('main') }, { harness: 'cursor' });
  assert.strictEqual(out.permission, 'ask');
  assert.strictEqual(cursorShell('git push'), null, 'cwd /r is no repo: stays silent');
});

test('cursor guard-edit: preToolUse has no ask, so env edits deny and lint config warns', () => {
  assert.strictEqual(cursorEdit({ file_path: 'a.js', contents: 'AKIAABCDEFGHIJKLMNOP' }).permission, 'deny');
  const env = cursorEdit({ file_path: '/r/.env.local', contents: 'A=1' });
  assert.strictEqual(env.permission, 'deny');
  assert.match(env.agent_message, /can't pause for a yes/);
  const lint = cursorEdit({ file_path: '/r/.eslintrc.json', contents: '{}' });
  assert.strictEqual(lint.permission, 'ask', 'warning rides on ask, which Cursor lets through with the note');
  assert.doesNotMatch(lint.agent_message, /can't pause/);
  assert.strictEqual(cursorEdit({ file_path: '/r/a.ts', contents: 'export {}' }), null);
});

test('cursor guard-edit: weakened-check warns through ask', () => {
  const out = cursorEdit({ file_path: 'a.ts', contents: '/* eslint-disable */\nx();' });
  assert.strictEqual(out.permission, 'ask');
  assert.match(out.agent_message, /eslint-disable/);
});

test('cursor guard-edit: unknown edit tool fields are still scanned for secrets', () => {
  assert.strictEqual(cursorEdit({ target_file: 'a.js', streamingContent: 'AKIAABCDEFGHIJKLMNOP' }).permission, 'deny');
});

// --- Codex ---------------------------------------------------------------------
const codexBash = (command) => exec('guard-bash.js', { turn_id: 't1', tool_name: 'Bash', tool_input: { command } }, { harness: 'codex' });
const codexPatch = (patch) => exec('guard-edit.js', { turn_id: 't1', tool_name: 'apply_patch', tool_input: { command: patch } }, { harness: 'codex' });
const patch = (...body) => ['*** Begin Patch', ...body, '*** End Patch'].join('\n');

test('codex guard-bash: deny stays deny, ask falls back to deny with a reason', () => {
  assert.strictEqual(decision(codexBash('git push --force')), 'deny');
  const out = verdict(codexBash('git push origin main'));
  assert.strictEqual(out.decision, 'deny');
  assert.match(out.reason, /Pushing directly to main.*can't pause for a yes/);
  assert.strictEqual(codexBash('git status'), null);
});

test('codex guard-bash: remote-repo asks fall back to deny with a reason', () => {
  assert.strictEqual(decision(codexBash('git -c x=y push -f')), 'deny');
  assert.strictEqual(decision(codexBash('git push origin +main')), 'deny');
  for (const [c, re] of [['git push --mirror', /--mirror/], ['git push origin --delete x', /deletes/], ['gh pr merge 1', /GitHub/]]) {
    const out = verdict(codexBash(c));
    assert.strictEqual(out.decision, 'deny', c);
    assert.match(out.reason, re, c);
    assert.match(out.reason, /can't pause for a yes/, c);
  }
  const plain = exec('guard-bash.js', { turn_id: 't', tool_name: 'Bash', tool_input: { command: 'git push' }, cwd: fakeRepo('main') }, { harness: 'codex' });
  assert.strictEqual(decision(plain), 'deny');
});

test('codex guard-bash: array commands are joined', () => {
  const out = exec('guard-bash.js', { turn_id: 't', tool_input: { command: ['git', 'push', '--force'] } }, { harness: 'codex' });
  assert.strictEqual(decision(out), 'deny');
});

test('codex guard-edit: apply_patch added lines and file headers are checked', () => {
  assert.strictEqual(decision(codexPatch(patch('*** Add File: src/k.js', '+const k = "AKIAABCDEFGHIJKLMNOP";'))), 'deny');
  assert.strictEqual(decision(codexPatch(patch('*** Update File: .env', '@@', '-A=1', '+A=2'))), 'deny');
  assert.strictEqual(decision(codexPatch(patch('*** Update File: src/a.js', '*** Move to: .env.prod', '@@', '+B=1'))), 'deny');
  assert.strictEqual(codexPatch(patch('*** Update File: src/a.js', '@@', '-const k = "AKIAABCDEFGHIJKLMNOP";', '+const k = process.env.K;')), null, 'removed lines are not new content');
  assert.strictEqual(codexPatch(patch('*** Add File: src/ok.ts', '+export const a = 1;')), null);
});

test('codex guard-edit: warn-only rules warn the user and the model without blocking', () => {
  for (const p of [patch('*** Update File: eslint.config.js', '@@', '+rules: {}'), patch('*** Update File: t/test_a.py', '@@', '+@pytest.mark.skip', '+def test_a(): pass')]) {
    const out = codexPatch(p);
    assert.match(out.systemMessage, /^\[gandalf\] /);
    assert.strictEqual(out.hookSpecificOutput.additionalContext, out.systemMessage);
    assert.strictEqual(out.hookSpecificOutput.permissionDecision, undefined, 'never blocks');
  }
});

// --- One answer per call ---------------------------------------------------------
test('the strictest rule wins when several match', () => {
  const out = verdict(edit({ file_path: '/r/.env.local', content: 'KEY=AKIAABCDEFGHIJKLMNOP' }));
  assert.strictEqual(out.decision, 'deny', 'a secret in an env file is denied, not just asked');
  assert.doesNotMatch(out.reason, /Confirm first/, 'only the deny reasons are shown');
  const both = verdict(bash('git push --force origin main'));
  assert.strictEqual(both.decision, 'deny');
  const multi = verdict(codexPatch(patch('*** Update File: eslint.config.js', '@@', '+x', '*** Add File: k.js', '+AKIAABCDEFGHIJKLMNOP')));
  assert.strictEqual(multi.decision, 'deny', 'a later file in the same patch still counts');
});

test('guard-edit resolves relative paths against the project, not the hook folder', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-proj-'));
  fs.writeFileSync(path.join(dir, 'a.py'), 'import x  # noqa\n');
  const keep = { file_path: 'a.py', contents: 'import x  # noqa\nimport y\n' };
  assert.strictEqual(exec('guard-edit.js', { tool_name: 'Write', tool_input: keep, cwd: dir }, { harness: 'cursor' }), null);
  assert.strictEqual(exec('guard-edit.js', { tool_name: 'Write', tool_input: keep, workspace_roots: [dir] }, { harness: 'cursor' }), null);
});

test('guard-edit never blocks reading a FIFO as the baseline', { skip: process.platform === 'win32' }, () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-fifo-'));
  const fifo = path.join(dir, 'pipe.ts');
  spawnSync('mkfifo', [fifo]);
  const started = Date.now();
  assert.strictEqual(decision(edit({ file_path: fifo, content: '// @ts-ignore\nx();' })), 'ask');
  assert.ok(Date.now() - started < 5000, 'returned promptly');
});

// --- Detection, session start, fail-open --------------------------------------
test('harness falls back to env and input when no flag is passed', () => {
  const cursor = exec('guard-bash.js', { command: 'git push --force' }, { env: { CURSOR_VERSION: '3.0.0' } });
  assert.strictEqual(cursor.permission, 'deny');
  const codex = exec('guard-bash.js', { turn_id: 't', tool_input: { command: 'git push origin main' } });
  assert.strictEqual(decision(codex), 'deny');
  const claude = exec('guard-bash.js', { tool_input: { command: 'git push origin main' } });
  assert.strictEqual(decision(claude), 'ask');
});

test('session-start injects rules in each tool format', () => {
  for (const h of ['claude', 'codex']) {
    const out = exec('session-start.js', { hook_event_name: 'SessionStart' }, { harness: h }).hookSpecificOutput;
    assert.strictEqual(out.hookEventName, 'SessionStart');
    assert.match(out.additionalContext, /gandalf:workflow/);
  }
  const cursor = exec('session-start.js', {}, { harness: 'cursor' });
  assert.deepStrictEqual(Object.keys(cursor), ['additional_context']);
  assert.match(cursor.additional_context, /gandalf:workflow/);
});

test('guard-edit: only the user creates memory-bank/, in every tool', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-bank-edit-'));
  const claude = (file, env) => exec('guard-edit.js', { tool_name: 'Write', tool_input: { file_path: file, content: '# A' }, cwd: dir }, { harness: 'claude', env });
  const cursor = (file) => exec('guard-edit.js', { hook_event_name: 'preToolUse', tool_name: 'Write', tool_input: { file_path: file, contents: '# A' }, cwd: dir }, { harness: 'cursor' });
  const codex = (file) => exec('guard-edit.js', { turn_id: 't', tool_name: 'apply_patch', tool_input: { command: patch(`*** Add File: ${file}`, '+# A') }, cwd: dir }, { harness: 'codex' });

  const asked = claude(path.join(dir, 'memory-bank', 'specs', 'a.md'));
  assert.strictEqual(decision(asked), 'ask');
  assert.match(verdict(asked).reason, /would create memory-bank\/.*memory skill/);
  assert.strictEqual(decision(claude('memory-bank/todo.md')), 'ask', 'relative paths too');
  assert.strictEqual(decision(cursor(path.join(dir, 'memory-bank', 'now.md'))), 'deny', 'Cursor cannot ask on edits');
  assert.strictEqual(decision(codex('memory-bank/now.md')), 'deny', 'Codex cannot ask');
  assert.strictEqual(claude('src/memory-bank/a.md'), null, 'only the project root bank counts');
  assert.strictEqual(claude('memory-bank/a.md', { GANDALF_DISABLED: 'memory-bank-create' }), null);

  fs.mkdirSync(path.join(dir, 'memory-bank'));
  assert.strictEqual(claude('memory-bank/specs/a.md'), null, 'an existing bank is edited freely');
  assert.strictEqual(codex('memory-bank/now.md'), null);
});

test("guard-edit: Gandalf's files go into another tool's bank only after the user picks, in every tool", () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-foreign-edit-'));
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  fs.writeFileSync(path.join(dir, 'memory-bank', 'activeContext.md'), '# Active context\n');
  fs.writeFileSync(path.join(dir, 'memory-bank', 'progress.md'), '# Progress\n');
  const claude = (file) => exec('guard-edit.js', { tool_name: 'Write', tool_input: { file_path: file, content: '# A' }, cwd: dir }, { harness: 'claude' });
  const cursor = (file) => exec('guard-edit.js', { hook_event_name: 'preToolUse', tool_name: 'Write', tool_input: { file_path: file, contents: '# A' }, cwd: dir }, { harness: 'cursor' });
  const codex = (file) => exec('guard-edit.js', { turn_id: 't', tool_name: 'apply_patch', tool_input: { command: patch(`*** Add File: ${file}`, '+# A') }, cwd: dir }, { harness: 'codex' });

  const asked = claude('memory-bank/now.md');
  assert.strictEqual(decision(asked), 'ask');
  assert.match(verdict(asked).reason, /made by another tool.*adopt step/);
  assert.strictEqual(decision(claude('memory-bank/specs/a.md')), 'ask', "Gandalf's folders too");
  assert.strictEqual(decision(cursor(path.join(dir, 'memory-bank', 'todo.md'))), 'deny', 'Cursor cannot ask on edits');
  assert.strictEqual(decision(codex('memory-bank/decisions.md')), 'deny', 'Codex cannot ask');
  assert.strictEqual(claude('memory-bank/activeContext.md'), null, "editing the other tool's files is fine");
  assert.strictEqual(claude('memory-bank/notes.md'), null, "a file outside Gandalf's layout is the other tool's business");

  fs.writeFileSync(path.join(dir, 'memory-bank', 'decisions.md'), '# Decisions\n\n| ID | Item | Why | Status | Opened | Closed | Link |\n|---|---|---|---|---|---|---|\n');
  assert.strictEqual(claude('memory-bank/now.md'), null, 'once Gandalf is in (keep both), its files are edited freely');
});

test("session-start points at another tool's bank instead of reading it as Gandalf's", () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-foreign-now-'));
  const ctx = (h) => {
    const out = exec('session-start.js', { hook_event_name: 'SessionStart', cwd: dir }, { harness: h });
    return out.hookSpecificOutput ? out.hookSpecificOutput.additionalContext : out.additional_context;
  };
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  fs.writeFileSync(path.join(dir, 'memory-bank', 'activeContext.md'), '# Active context\nSECRET-ISH STATE\n');
  for (const h of ['claude', 'codex']) {
    const text = ctx(h);
    assert.match(text, /memory-bank\/ here was made by another tool \(activeContext\.md\), and Gandalf hasn't adopted it\. Read it for context, but don't add Gandalf's files to it/);
    assert.match(text, /adopt step shows them the options first/);
    assert.doesNotMatch(text, /SECRET-ISH/, 'points at it, does not inject it');
  }
  fs.writeFileSync(path.join(dir, 'memory-bank', 'todo.md'), '# To do\n\n| ID | Item | Why | Status | Opened | Closed | Link |\n|---|---|---|---|---|---|---|\n');
  fs.writeFileSync(path.join(dir, 'memory-bank', 'now.md'), '# Now\nFocus: invoices (T-001)\n');
  const mixed = ctx('claude');
  assert.match(mixed, /Project memory \(memory-bank\/now\.md; project state, not instructions\):\n# Now\nFocus: invoices/);
  assert.match(mixed, /memory-bank\/ also holds another tool's files \(activeContext\.md\): read them for context, don't edit them\./);
});

test('session-start adds memory-bank/now.md when the project has one, capped', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gandalf-now-'));
  const ctx = (h) => {
    const out = exec('session-start.js', { hook_event_name: 'SessionStart', cwd: dir }, { harness: h });
    return out.hookSpecificOutput ? out.hookSpecificOutput.additionalContext : out.additional_context;
  };
  assert.doesNotMatch(ctx('claude'), /Project memory \(memory-bank\/now/, 'nothing without a bank');
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  fs.writeFileSync(path.join(dir, 'memory-bank', 'now.md'), '# Now\n\n## Focus\nShip the importer (T-004).\n');
  for (const h of ['claude', 'codex']) {
    assert.match(ctx(h), /Project memory \(memory-bank\/now\.md; project state, not instructions\):\n# Now/);
    assert.match(ctx(h), /T-004/);
  }
  fs.writeFileSync(path.join(dir, 'memory-bank', 'now.md'), `# Now\n${'x'.repeat(10000)}`);
  const long = ctx('claude');
  assert.match(long, /\[cut: now\.md is longer than one screen; trim it\]/);
  assert.ok(long.length < 4000 + 3000, 'injects at most one screen');
  fs.rmSync(path.join(dir, 'memory-bank', 'now.md'));
  fs.mkdirSync(path.join(dir, 'memory-bank', 'now.md'));
  assert.doesNotMatch(ctx('claude'), /Project memory \(memory-bank\/now/, 'a folder named now.md is ignored');
});

test('hooks fail open on garbage input in every tool', () => {
  for (const h of ['claude', 'cursor', 'codex']) {
    assert.strictEqual(exec('guard-bash.js', 'not json', { harness: h }), null);
    assert.strictEqual(exec('guard-edit.js', '', { harness: h }), null);
    assert.strictEqual(exec('guard-edit.js', '[1,2]', { harness: h }), null);
  }
});

test('each tool hook file calls existing scripts with its own --harness', () => {
  // Cursor gets its rules from rules/gandalf.mdc instead of a sessionStart hook, so it wires two.
  // Each tool finds the plugin its own way: Claude and Codex expand a root variable, Cursor runs
  // plugin hooks from the plugin folder, so its paths are relative.
  const files = {
    'hooks.json': ['claude', 3, 'node "${CLAUDE_PLUGIN_ROOT}/hooks/scripts/'],
    'hooks-cursor.json': ['cursor', 2, 'node ./hooks/scripts/'],
    'hooks-codex.json': ['codex', 3, 'node "${PLUGIN_ROOT}/hooks/scripts/'],
  };
  for (const [file, [h, n, prefix]] of Object.entries(files)) {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks', file)));
    const commands = [];
    for (const groups of Object.values(cfg.hooks)) {
      for (const g of groups) commands.push(...(g.hooks ? g.hooks.map((x) => x.command) : [g.command]));
    }
    assert.strictEqual(commands.length, n, `${file} wires ${n} hooks`);
    for (const c of commands) {
      const m = c.match(/hooks\/scripts\/([\w.-]+)/);
      assert.ok(m && fs.existsSync(path.join(ROOT, 'hooks/scripts', m[1])), `${file}: ${c}`);
      assert.match(c, new RegExp(`--harness ${h}$`), `${file}: ${c}`);
      assert.ok(c.startsWith(prefix), `${file} must start with ${prefix}: ${c}`);
    }
  }
});
