'use strict';
// Shared helpers. Every hook fails open: any internal error exits 0 with no output.

function readInput() {
  try {
    const raw = require('fs').readFileSync(0, 'utf8');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function decide(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: decision,
      permissionDecisionReason: `[gandalf] ${reason}`,
    },
  }));
  process.exit(0);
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

module.exports = { readInput, decide, disabled, safe };
