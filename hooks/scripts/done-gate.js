'use strict';
// done-gate: "say done only after the real gates ran", checked by the harness instead of a prompt line.
// Claude Code only for now. One script, three events:
//   UserPromptSubmit  note what the tree looks like when the turn starts
//   PostToolUse      a gate from AGENTS.md finished with exit 0: stamp it with the tree it passed on
//   Stop              the turn changed files and the gates haven't passed on what's there now: say so
// It never runs a repo command itself. Hooks run outside the sandbox, and a gate is the repo's own code.
// Fails open like every Gandalf hook: no git, no gates, no state or any error means silence.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { readInput, harness, write, disabled, safe } = require('./lib');

const AGENTS_LIMIT = 64 * 1024;
const MAX_FILES = 100000; // a bigger tree takes too long to fingerprint in a hook; stay silent there
const KEEP_DAYS = 7;
const IGNORED = /^memory-bank\//; // notes written after the gates ran don't make the code untested

// The repo root this session works in.
function rootOf(input) {
  const dir = process.env.CLAUDE_PROJECT_DIR || input.cwd;
  return typeof dir === 'string' && dir ? path.resolve(dir) : '';
}

// The gate commands and the mode, from AGENTS.md:
//   - Gates (run before claiming done): `npm run build` · `npm test` · `npm run lint`
//   - Done gate: warn | enforce | off     (optional; warn when absent)
// Placeholders like `<test>` don't count, so a half-filled block stays silent.
function config(root) {
  let text = '';
  try {
    const file = path.join(root, 'AGENTS.md');
    const stat = fs.statSync(file);
    if (!stat.isFile()) return null;
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(Math.min(stat.size, AGENTS_LIMIT));
      fs.readSync(fd, buf, 0, buf.length, 0);
      text = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
  const line = text.split(/\r?\n/).find((l) => /^\s*[-*]\s*Gates\b/i.test(l));
  if (!line) return null;
  const gates = [...line.matchAll(/`([^`]+)`/g)].map((m) => norm(m[1])).filter((g) => g && !/^<.*>$/.test(g));
  if (!gates.length) return null;
  const m = text.match(/^\s*[-*]\s*Done gate:\s*`?(warn|enforce|off)\b/im);
  return { gates, mode: m ? m[1].toLowerCase() : 'warn' };
}

const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

// A fingerprint of the working tree: every tracked or untracked, not ignored file, with its size, mtime and mode.
// Commits and staging don't change it; edits, new files, deletes and checkouts do. null when it can't tell.
function fingerprint(root) {
  const r = spawnSync('git', ['-C', root, '-c', 'core.fsmonitor=false', 'ls-files', '-z', '-c', '-o', '--exclude-standard'], {
    encoding: 'buffer', timeout: 5000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
  });
  if (r.status !== 0 || !r.stdout) return null;
  const files = [...new Set(r.stdout.toString('utf8').split('\0').filter(Boolean))].sort();
  if (files.length > MAX_FILES) return null;
  const hash = crypto.createHash('sha256');
  for (const f of files) {
    if (IGNORED.test(f)) continue;
    let mark = '-';
    try {
      const s = fs.lstatSync(path.join(root, f));
      mark = `${s.size}:${s.mtimeMs}:${s.mode}`;
    } catch { /* deleted but still in the index */ }
    hash.update(`${f}\0${mark}\0`);
  }
  return hash.digest('hex');
}

// Where turn state lives: the plugin's own data folder, or a private folder of this user's under the temp dir.
function stateDir() {
  const base = process.env.CLAUDE_PLUGIN_DATA;
  const dir = base ? path.join(base, 'done-gate') : path.join(os.tmpdir(), `gandalf-done-gate-${process.getuid ? process.getuid() : 'u'}`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const s = fs.lstatSync(dir);
  if (!s.isDirectory() || s.isSymbolicLink()) throw new Error('state dir is not a plain folder');
  if (process.getuid && s.uid !== process.getuid()) throw new Error('state dir belongs to someone else');
  if (s.mode & 0o077) fs.chmodSync(dir, 0o700);
  return dir;
}

function stateFile(root, session) {
  const id = crypto.createHash('sha256').update(`${root}\0${session}`).digest('hex').slice(0, 32);
  return path.join(stateDir(), `${id}.json`);
}

function load(file) {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    return s && typeof s === 'object' ? s : null;
  } catch {
    return null;
  }
}

function save(file, state) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ ...state, at: Date.now() }), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function prune(dir) {
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  for (const name of fs.readdirSync(dir).slice(0, 500)) {
    const file = path.join(dir, name);
    try {
      if (fs.lstatSync(file).mtimeMs < cutoff) fs.unlinkSync(file);
    } catch { /* another session got there first */ }
  }
}

// Which gates a successful shell command ran. It counts only when the command is nothing but gates joined
// with &&, optionally after `cd <root>` and with 2>&1, so every gate in it ran and passed. Anything piped,
// backgrounded or mixed in counts for nothing: its exit code doesn't say the gates passed.
function gatesRun(command, gates, root, cwd) {
  const steps = norm(command).split(' && ').map((s) => s.replace(/\s+2>&1$/, '').trim());
  let here = cwd ? path.resolve(cwd) : '';
  const cd = steps[0] && steps[0].match(/^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))$/);
  if (cd) {
    here = path.resolve(here || root, cd[1] || cd[2] || cd[3]);
    steps.shift();
  }
  if (here !== root || !steps.length) return [];
  const atoms = new Set(steps);
  const known = new Set(gates.flatMap((g) => g.split(' && ').map(norm)));
  if (![...atoms].every((s) => known.has(s))) return [];
  return gates.filter((g) => g.split(' && ').map(norm).every((a) => atoms.has(a)));
}

const list = (gates) => gates.map((g) => `\`${g}\``).join(', ');

function onPrompt(file, root) {
  try {
    prune(path.dirname(file));
  } catch { /* best effort */ }
  const now = fingerprint(root);
  if (!now) return;
  const old = load(file) || {};
  save(file, { stamps: old.stamps || {}, baseline: now, blockedAt: null });
}

function onBash(file, root, cfg, input) {
  const ti = input.tool_input || {};
  if (ti.run_in_background || typeof ti.command !== 'string') return;
  const ran = gatesRun(ti.command, cfg.gates, root, input.cwd);
  if (!ran.length) return;
  const now = fingerprint(root);
  const state = load(file);
  if (!now || !state) return;
  for (const g of ran) state.stamps[g] = now;
  save(file, state);
}

function onStop(file, root, cfg, input) {
  if (Array.isArray(input.background_tasks) && input.background_tasks.length) return; // it isn't finished yet
  const state = load(file);
  const now = state && state.baseline ? fingerprint(root) : null;
  if (!now || now === state.baseline) return;
  const stale = cfg.gates.filter((g) => state.stamps[g] !== now);
  if (!stale.length) return;
  const chain = cfg.gates.join(' && ');
  if (cfg.mode === 'enforce' && state.blockedAt !== now) {
    save(file, { ...state, blockedAt: now });
    write({
      decision: 'block',
      reason: `[gandalf] Files changed since the gates last passed (${list(stale)}). Run them from the repo root as one foreground command, \`${chain}\`, fix what fails, then finish and quote what ran. If you're stopping to ask the user something instead, say so and stop again.`,
    });
    return;
  }
  write({ systemMessage: `[gandalf] Files changed this turn and the gates haven't passed on them since: ${list(stale)}. Treat any "done" as untested until they run.` });
}

if (require.main === module) {
  safe(() => {
    if (disabled('done-gate')) return;
    const input = readInput();
    if (harness(input) !== 'claude') return;
    const root = rootOf(input);
    const session = typeof input.session_id === 'string' ? input.session_id : '';
    if (!root || !session) return;
    const cfg = config(root);
    if (!cfg || cfg.mode === 'off') return;
    const file = stateFile(root, session);
    const event = input.hook_event_name;
    if (event === 'UserPromptSubmit') onPrompt(file, root);
    else if (event === 'PostToolUse' && ['Bash', 'PowerShell'].includes(input.tool_name)) onBash(file, root, cfg, input);
    else if (event === 'Stop') onStop(file, root, cfg, input);
  });
}

module.exports = { config, gatesRun, fingerprint };
