'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'hooks/scripts/done-gate.js');
const { config, gatesRun } = require(SCRIPT);

const GATES = '- Gates (run before claiming done): `npm run build` · `npm test` · `npm run lint`\n';

// A real git repo with an AGENTS.md, plus a private state folder, so each test starts clean.
function repo(agents = GATES) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gandalf-gate-')));
  spawnSync('git', ['init', '-q', dir]);
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), `## Gandalf workflow\n\n${agents}`);
  fs.writeFileSync(path.join(dir, 'app.js'), 'module.exports = 1;\n');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'gandalf-gate-data-'));
  return { dir, data };
}

// Runs one hook event the way Claude Code sends it. Returns the parsed output, or null when silent.
function hook(r, event, extra = {}, { harness = 'claude', env = {} } = {}) {
  const input = { session_id: 's1', cwd: r.dir, hook_event_name: event, ...extra };
  const out = spawnSync('node', [SCRIPT, '--harness', harness], {
    input: JSON.stringify(input),
    env: { ...process.env, GANDALF_HOOKS: '', GANDALF_DISABLED: '', CLAUDE_PROJECT_DIR: r.dir, CLAUDE_PLUGIN_DATA: r.data, ...env },
    encoding: 'utf8',
  });
  assert.strictEqual(out.status, 0, 'hooks always exit 0');
  return out.stdout ? JSON.parse(out.stdout) : null;
}
const prompt = (r, opts) => hook(r, 'UserPromptSubmit', { prompt: 'fix it' }, opts);
const bash = (r, command, extra = {}) => hook(r, 'PostToolUse', { tool_name: 'Bash', tool_input: { command, ...extra }, tool_response: {} });
const stop = (r, extra = {}, opts) => hook(r, 'Stop', { stop_hook_active: false, background_tasks: [], ...extra }, opts);
// A later mtime than the last stamp, even on a coarse clock.
function change(r, file = 'app.js', text = 'module.exports = 2;\n') {
  const f = path.join(r.dir, file);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  const t = new Date(Date.now() + 5000 + Math.random() * 1000);
  fs.utimesSync(f, t, t);
}

test('done-gate reads the gates line and the mode from AGENTS.md, and ignores placeholders', () => {
  const r = repo(`${GATES}- Done gate: enforce\n`);
  assert.deepStrictEqual(config(r.dir), { gates: ['npm run build', 'npm test', 'npm run lint'], mode: 'enforce' });
  assert.strictEqual(config(repo('- Gates (run before claiming done): `<build>` · `<test>` · `<lint>`\n').dir), null);
  assert.strictEqual(config(repo('No gates here.\n').dir), null);
  assert.strictEqual(config(repo(GATES).dir).mode, 'warn');
});

test('done-gate credits a command only when it is nothing but gates, run from the root', () => {
  const gates = ['npm run build', 'npm test', 'npm run lint'];
  const root = '/r';
  assert.deepStrictEqual(gatesRun('npm test', gates, root, root), ['npm test']);
  assert.deepStrictEqual(gatesRun('npm run build && npm test && npm run lint 2>&1', gates, root, root), gates);
  assert.deepStrictEqual(gatesRun('cd /r && npm test', gates, root, '/elsewhere'), ['npm test']);
  assert.deepStrictEqual(gatesRun('cd "/r" && npm  test', gates, root, '/elsewhere'), ['npm test']);
  for (const c of ['npm test | tail -5', 'npm test; true', 'npm test || true', 'npm test -- only.test.js', 'echo npm test', 'npm test && rm -rf build']) {
    assert.deepStrictEqual(gatesRun(c, gates, root, root), [], c);
  }
  assert.deepStrictEqual(gatesRun('npm test', gates, root, '/r/packages/api'), [], 'run from a subfolder');
});

test('done-gate stays silent when the turn changed nothing', () => {
  const r = repo();
  prompt(r);
  assert.strictEqual(stop(r), null);
});

test('done-gate warns the user when files changed and the gates did not run on them', () => {
  const r = repo();
  prompt(r);
  change(r);
  const out = stop(r);
  assert.match(out.systemMessage, /^\[gandalf\] Files changed this turn/);
  assert.match(out.systemMessage, /`npm test`/);
  assert.strictEqual(out.decision, undefined, 'warn mode never sends the agent back');
});

test('done-gate passes once every gate passed on the code as it is now', () => {
  const r = repo();
  prompt(r);
  change(r);
  bash(r, 'npm run build && npm test && npm run lint');
  assert.strictEqual(stop(r), null);
});

test('done-gate warns again when the code changed after the gates passed, naming only what is stale', () => {
  const r = repo();
  prompt(r);
  change(r);
  bash(r, 'npm run build && npm test && npm run lint');
  change(r, 'app.js', 'module.exports = 3;\n');
  bash(r, 'npm test');
  const out = stop(r);
  assert.match(out.systemMessage, /`npm run build`, `npm run lint`/);
  assert.doesNotMatch(out.systemMessage, /`npm test`/);
});

test('done-gate ignores memory-bank notes written after the gates ran', () => {
  const r = repo();
  prompt(r);
  change(r);
  bash(r, 'npm run build && npm test && npm run lint');
  change(r, 'memory-bank/now/me.md', '- finished the fix\n');
  assert.strictEqual(stop(r), null);
});

test('done-gate does not credit a gate run in the background or piped into another command', () => {
  const r = repo();
  prompt(r);
  change(r);
  bash(r, 'npm run build && npm test && npm run lint', { run_in_background: true });
  bash(r, 'npm run build && npm test && npm run lint | tail -20');
  assert.ok(stop(r).systemMessage);
});

test('done-gate in enforce mode sends the agent back once per state of the code, then lets it stop', () => {
  const r = repo(`${GATES}- Done gate: enforce\n`);
  prompt(r);
  change(r);
  const first = stop(r);
  assert.strictEqual(first.decision, 'block');
  assert.match(first.reason, /`npm run build && npm test && npm run lint`/);
  const second = stop(r, { stop_hook_active: true });
  assert.strictEqual(second.decision, undefined, 'never blocks twice on the same code');
  assert.ok(second.systemMessage, 'the user still hears about it');
  change(r, 'app.js', 'module.exports = 4;\n');
  assert.strictEqual(stop(r, { stop_hook_active: true }).decision, 'block', 'new code, new check');
});

test('done-gate waits while background work is still running', () => {
  const r = repo(`${GATES}- Done gate: enforce\n`);
  prompt(r);
  change(r);
  assert.strictEqual(stop(r, { background_tasks: [{ id: 't1', type: 'shell', status: 'running' }] }), null);
});

test('done-gate is silent when off, unconfigured, outside git, in other tools, or without a turn start', () => {
  const off = repo(`${GATES}- Done gate: off\n`);
  prompt(off);
  change(off);
  assert.strictEqual(stop(off), null, 'off in AGENTS.md');

  const disabledRule = repo();
  prompt(disabledRule);
  change(disabledRule);
  assert.strictEqual(stop(disabledRule, {}, { env: { GANDALF_DISABLED: 'done-gate' } }), null, 'GANDALF_DISABLED');

  const unconfigured = repo('- Gates (run before claiming done): `<build>` · `<test>` · `<lint>`\n');
  prompt(unconfigured);
  change(unconfigured);
  assert.strictEqual(stop(unconfigured), null, 'placeholders only');

  const noGit = repo();
  fs.rmSync(path.join(noGit.dir, '.git'), { recursive: true });
  prompt(noGit);
  change(noGit);
  assert.strictEqual(stop(noGit), null, 'not a git repo');

  const cursor = repo();
  prompt(cursor, { harness: 'cursor' });
  change(cursor);
  assert.strictEqual(stop(cursor, {}, { harness: 'cursor' }), null, 'Claude Code only for now');

  const late = repo();
  change(late);
  assert.strictEqual(stop(late), null, 'no turn start seen, so it cannot tell what this turn changed');
});

test('done-gate keeps its state in a private folder and never writes to the repo', () => {
  const r = repo();
  prompt(r);
  change(r);
  bash(r, 'npm test');
  stop(r);
  const dir = path.join(r.data, 'done-gate');
  assert.strictEqual(fs.statSync(dir).mode & 0o777, 0o700);
  for (const f of fs.readdirSync(dir)) assert.strictEqual(fs.statSync(path.join(dir, f)).mode & 0o777, 0o600);
  assert.deepStrictEqual(fs.readdirSync(r.dir).sort(), ['.git', 'AGENTS.md', 'app.js'], 'nothing new in the repo');
});

test('done-gate never runs the gate commands itself', () => {
  const src = fs.readFileSync(SCRIPT, 'utf8');
  const spawned = [...src.matchAll(/spawnSync\('([^']+)'/g)].map((m) => m[1]);
  assert.deepStrictEqual(spawned, ['git'], 'only git, to list files');
  assert.doesNotMatch(src, /\bexecSync|\bexec\(|shell:\s*true/);
});

test('the AGENTS.md block setup-project writes turns the done gate on once real gates are filled in', () => {
  const block = fs.readFileSync(path.join(ROOT, 'skills/setup-project/agents-md-block.md'), 'utf8');
  assert.strictEqual(config(repo(block).dir), null, 'placeholders only: silent');
  const filled = block.replace('`<build>` · `<test>` · `<lint>`', '`npm test` · `npm run lint`');
  assert.deepStrictEqual(config(repo(filled).dir), { gates: ['npm test', 'npm run lint'], mode: 'warn' });
});
