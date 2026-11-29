'use strict';
// Shared hook engine for Claude Code, Cursor and Codex.
// Every hook fails open: an internal error exits 0 with no output.
// Each tool's hook file passes --harness <claude|cursor|codex>; env detection is only a fallback.

const HARNESSES = ['claude', 'cursor', 'codex'];
const NO_ASK =
  " This tool can't pause for a yes, so Gandalf blocked it. Show the user exactly what you want to run or change and let them do it.";

function readInput() {
  try {
    const raw = require('fs').readFileSync(0, 'utf8');
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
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

// decision: 'deny' | 'ask' | 'warn'. Exits the process when it writes a decision.
function emit(h, decision, reason, fellBack) {
  const msg = `[gandalf] ${reason}${fellBack && decision === 'deny' ? NO_ASK : ''}`;
  if (h === 'cursor') {
    // Cursor doesn't enforce ask on preToolUse, so a warning goes out as ask: the edit proceeds with the note.
    write({ permission: decision === 'warn' ? 'ask' : decision, user_message: msg, agent_message: msg });
  } else if (decision === 'warn') {
    return; // Codex has no ask and no warning channel here; floor-guard catches it at review.
  } else {
    write({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: msg } });
  }
  process.exit(0);
}

// Apply one matched rule: rule = { id, decision, reason, fallback }.
function decide(h, kind, rule, reason = rule.reason) {
  const fallback = rule.fallback || 'deny';
  const d = effective(h, kind, rule.decision, fallback);
  emit(h, d, reason, d !== rule.decision);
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
  readInput, harness, shellCommand, fileEdits, parsePatch, effective, decide, sessionContext, disabled, safe,
};
