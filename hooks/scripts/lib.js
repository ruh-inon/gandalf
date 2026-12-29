'use strict';
// Shared hook engine for Claude Code, Cursor and Codex.
// Every hook fails open: an internal error exits 0 with no output.
// Each tool's hook file passes --harness <claude|cursor|codex>; env detection is only a fallback.

const fs = require('fs');
const os = require('os');
const path = require('path');

const HARNESSES = ['claude', 'cursor', 'codex'];
const NO_ASK =
  " This tool can't pause for a yes, so Gandalf blocked it. Show the user exactly what you want to run or change and let them do it.";
// Every block ends by closing the detour: a blocked agent tends to retry the same thing in another spelling.
const SAFER = ' If a safer way named here reaches the goal, use it; otherwise ask the user.';
const NO_DETOUR = " Don't reword, wrap or split it to get past this check.";

// The session the input belongs to, kept only as a short hash for the usage log.
let session = '';

function readInput() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    const parsed = raw ? JSON.parse(raw) : {};
    const input = parsed && typeof parsed === 'object' ? parsed : {};
    const id = input.session_id || input.conversation_id;
    if (typeof id === 'string') session = id;
    return input;
  } catch {
    return {};
  }
}

// The opt-in usage log (GANDALF_LOG=1): one JSON line per check in ~/.gandalf/log.jsonl, so a pilot can count what
// the guards stop and which skills load. It holds rule ids, decisions and times only: never a command, a path, file
// content or a prompt. It never throws and never uses the network.
const LOG_LIMIT = 5 * 1024 * 1024;
const logging = () => /^(?:1|on|true|yes)$/i.test(process.env.GANDALF_LOG || '');
const logFile = () => path.join(os.homedir(), '.gandalf', 'log.jsonl');
function record(entry) {
  try {
    if (!logging()) return;
    const file = logFile();
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
      if (fs.statSync(file).size > LOG_LIMIT) fs.renameSync(file, `${file}.1`);
    } catch {
      // no log yet
    }
    const s = session ? require('crypto').createHash('sha256').update(session).digest('hex').slice(0, 12) : '';
    fs.appendFileSync(file, `${JSON.stringify({ t: new Date().toISOString(), ...(s && { session: s }), ...entry })}\n`, { mode: 0o600 });
  } catch {
    // logging never gets in the way
  }
}

function harness(input) {
  const i = process.argv.indexOf('--harness');
  const flag = i > -1 ? process.argv[i + 1] : '';
  if (HARNESSES.includes(flag)) return flag;
  if (process.env.CURSOR_PLUGIN_ROOT || process.env.CURSOR_VERSION) return 'cursor';
  if (input && input.turn_id) return 'codex';
  return 'claude';
}

// The shell command, from Cursor's beforeShellExecution (`command`) or a PreToolUse `tool_input.command`.
function shellCommand(input) {
  if (typeof input.command === 'string') return input.command;
  const cmd = (input.tool_input || {}).command;
  if (typeof cmd === 'string') return cmd;
  if (Array.isArray(cmd)) return cmd.filter((c) => typeof c === 'string').join(' ');
  return '';
}

const PATH_KEYS = ['file_path', 'path', 'target_file', 'notebook_path', 'filePath'];
const TEXT_KEYS = ['content', 'contents', 'new_string', 'new_str', 'new_source', 'code_edit', 'text'];

function newText(ti) {
  const parts = [];
  for (const k of TEXT_KEYS) if (typeof ti[k] === 'string') parts.push(ti[k]);
  for (const e of Array.isArray(ti.edits) ? ti.edits : []) {
    if (e && typeof e.new_string === 'string') parts.push(e.new_string);
    else if (e && typeof e.new_str === 'string') parts.push(e.new_str);
  }
  if (parts.length) return parts.join('\n');
  // Unknown edit tool: scan every string except paths and the text being replaced.
  for (const [k, v] of Object.entries(ti)) {
    if (typeof v === 'string' && !/path|file|old/i.test(k)) parts.push(v);
  }
  return parts.join('\n');
}

// The text being replaced, when the edit says (Edit, MultiEdit). null for a full write.
function oldText(ti) {
  const parts = [];
  if (typeof ti.old_string === 'string') parts.push(ti.old_string);
  if (typeof ti.old_str === 'string') parts.push(ti.old_str);
  for (const e of Array.isArray(ti.edits) ? ti.edits : []) {
    if (e && typeof (e.old_string ?? e.old_str) === 'string') parts.push(e.old_string ?? e.old_str);
  }
  return parts.length ? parts.join('\n') : null;
}

// Codex apply_patch: "*** Add File: p" / "*** Update File: p" / "*** Move to: p" headers,
// added lines start with "+", removed lines with "-".
function parsePatch(patch) {
  const files = [];
  let cur = null;
  for (const line of patch.split(/\r?\n/)) {
    const h = line.match(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/) || line.match(/^\*\*\* Move to: (.+)$/);
    if (h) {
      cur = { file: h[1].trim(), added: [], removed: [] };
      files.push(cur);
    } else if (cur && line.startsWith('+')) {
      cur.added.push(line.slice(1));
    } else if (cur && line.startsWith('-')) {
      cur.removed.push(line.slice(1));
    }
  }
  return files.map((f) => ({ file: f.file, text: f.added.join('\n'), old: f.removed.join('\n') }));
}

// Every file an edit touches: [{ file, text, old }]. text is the new content; old is what it
// replaces, or null for a full write (read the file on disk if you need a baseline).
function fileEdits(input) {
  const ti = input.tool_input || {};
  const patch = [ti.command, ti.patch, ti.input].find((v) => typeof v === 'string' && /\*\*\* Begin Patch/.test(v));
  if (patch) return parsePatch(patch);
  const file = PATH_KEYS.map((k) => ti[k]).find((v) => typeof v === 'string') || input.file_path || '';
  return [{ file, text: newText(ti), old: oldText(ti) }];
}

// What a rule's decision becomes in this tool. `kind` is 'shell' or 'edit'.
// Claude Code asks everywhere; Cursor asks only before shell commands; Codex never asks.
function effective(h, kind, decision, fallback) {
  if (decision !== 'ask') return decision;
  const canAsk = h === 'claude' || (h === 'cursor' && kind === 'shell');
  return canAsk ? 'ask' : fallback;
}

function write(obj) {
  process.stdout.write(JSON.stringify(obj));
}

// The project folder the tool is working in. Plugin hooks may run from the plugin's own folder
// (Cursor does), so relative paths must resolve against the input's cwd, not process.cwd().
function projectDir(input) {
  if (typeof input.cwd === 'string' && input.cwd) return input.cwd;
  const roots = Array.isArray(input.workspace_roots) ? input.workspace_roots.filter((r) => typeof r === 'string') : [];
  return roots[0] || process.cwd();
}

const RANK = { deny: 3, ask: 2, warn: 1 };

// Turn every matched rule into one answer: the strictest decision wins, and its reasons are joined.
// hits: [{ rule: { id, decision, fallback }, reason }]. kind: 'shell' | 'edit'. Exits when it writes.
function verdict(h, kind, hits) {
  if (!hits.length) {
    record({ h, kind, decision: 'pass' });
    return;
  }
  const resolved = hits.map(({ rule, reason }) => {
    const decision = effective(h, kind, rule.decision, rule.fallback || 'deny');
    return { id: rule.id, decision, reason, fellBack: decision !== rule.decision };
  });
  const top = Math.max(...resolved.map((r) => RANK[r.decision]));
  const chosen = resolved.filter((r) => RANK[r.decision] === top);
  const decision = chosen[0].decision;
  const fellBack = chosen.some((r) => r.fellBack);
  const reasons = [...new Set(chosen.map((r) => r.reason))].join(' ');
  const msg = `[gandalf] ${reasons}${decision === 'deny' ? `${fellBack ? NO_ASK : SAFER}${NO_DETOUR}` : ''}`;
  const silent = h === 'cursor' && decision === 'warn' && kind === 'shell';
  record({ h, kind, decision, rules: [...new Set(resolved.map((r) => r.id))], ...(fellBack && { fellBack }), ...(silent && { silent }) });
  if (silent) {
    // Cursor enforces ask before shell commands and has no warning that lets one through, so a shell warning
    // would stall the command. Stay silent there instead: a warning must never block.
    return;
  }
  if (h === 'cursor') {
    // Cursor doesn't enforce ask on preToolUse yet, so a warning goes out as ask: the edit proceeds.
    write({ permission: decision === 'warn' ? 'ask' : decision, user_message: msg, agent_message: msg });
  } else if (decision === 'warn') {
    // Codex: no ask, but it shows systemMessage to the user and additionalContext to the model without blocking.
    write({ systemMessage: msg, hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: msg } });
  } else {
    write({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: msg } });
  }
  process.exit(0);
}

function sessionContext(h, text) {
  if (h === 'cursor') write({ additional_context: text });
  else write({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } });
}

function disabled(rule) {
  if (process.env.GANDALF_HOOKS === 'off') return true;
  const list = (process.env.GANDALF_DISABLED || '').split(',').map((s) => s.trim());
  return list.includes(rule);
}

function safe(fn) {
  try {
    fn();
  } catch {
    // fail open
  }
  process.exit(0);
}

module.exports = {
  readInput, harness, shellCommand, fileEdits, parsePatch, projectDir, effective, verdict, sessionContext, disabled, safe, write, record, logging, logFile,
};
