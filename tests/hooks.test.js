'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const path = require('path');

const run = (script, input, env = {}) => {
  const r = spawnSync('node', [path.join(__dirname, '..', 'hooks/scripts', script)], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { ...process.env, GANDALF_HOOKS: '', GANDALF_DISABLED: '', ...env },
    encoding: 'utf8',
  });
  assert.strictEqual(r.status, 0, 'hooks always exit 0');
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
};
const bash = (command, env) => run('guard-bash.js', { tool_name: 'Bash', tool_input: { command } }, env);
const edit = (tool_input) => run('guard-edit.js', { tool_name: 'Write', tool_input });

test('guard-bash: blocks force-push, allows --force-with-lease', () => {
  assert.strictEqual(bash('git push --force origin feat/x').permissionDecision, 'deny');
  assert.strictEqual(bash('git push -f').permissionDecision, 'deny');
  assert.strictEqual(bash('git push --force-with-lease origin feat/x'), null);
});

test('guard-bash: blocks --no-verify', () => {
  assert.strictEqual(bash('git commit -m "x" --no-verify').permissionDecision, 'deny');
});

test('guard-bash: asks for push to main, destructive SQL, infra apply, reset --hard', () => {
  assert.strictEqual(bash('git push origin main').permissionDecision, 'ask');
  assert.strictEqual(bash('psql -c "DROP TABLE users"').permissionDecision, 'ask');
  assert.strictEqual(bash('terraform apply -auto-approve').permissionDecision, 'ask');
  assert.strictEqual(bash('git reset --hard HEAD~1').permissionDecision, 'ask');
  assert.strictEqual(bash('cat .env').permissionDecision, 'ask');
});

test('guard-bash: ordinary commands pass', () => {
  for (const c of ['git status', 'npm test', 'git push origin feat/main-menu', 'git push -u origin feat/x', 'ls -la', 'cat .env.example.md']) {
    assert.strictEqual(bash(c), null, c);
  }
});

test('guard-bash: rules can be disabled', () => {
  assert.strictEqual(bash('git push origin main', { GANDALF_DISABLED: 'push-main' }), null);
  assert.strictEqual(bash('git push --force', { GANDALF_HOOKS: 'off' }), null);
});

test('guard-edit: secrets denied, env asks, lint config asks, normal passes', () => {
  assert.strictEqual(edit({ file_path: 'a.js', content: 'const k = "AKIAABCDEFGHIJKLMNOP";' }).permissionDecision, 'deny');
  assert.strictEqual(edit({ file_path: 'k.pem', content: '-----BEGIN PRIVATE KEY-----\nabc' }).permissionDecision, 'deny');
  assert.strictEqual(edit({ file_path: '/r/.env', content: 'A=1' }).permissionDecision, 'ask');
  assert.strictEqual(edit({ file_path: '/r/.env.example', content: 'A=' }), null);
  assert.strictEqual(edit({ file_path: '/r/eslint.config.js', content: 'x' }).permissionDecision, 'ask');
  assert.strictEqual(edit({ file_path: '/r/src/app.ts', content: 'export const a = 1;' }), null);
});

test('hooks fail open on garbage input', () => {
  assert.strictEqual(run('guard-bash.js', 'not json'), null);
  assert.strictEqual(run('guard-edit.js', ''), null);
});

test('session-start injects rules', () => {
  const out = run('session-start.js', {});
  assert.strictEqual(out.hookEventName, 'SessionStart');
  assert.match(out.additionalContext, /gandalf:workflow/);
});
