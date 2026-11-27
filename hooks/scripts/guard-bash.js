'use strict';
const { readInput, decide, disabled, safe } = require('./lib');

// [rule id, decision, regex, reason]
const RULES = [
  ['force-push', 'deny', /\bgit\s+push\b[^|;&]*\s(--force(?!-with-lease)|-f\b)/, 'Force-push is blocked. Use --force-with-lease on your own branch, and only when asked.'],
  ['no-verify', 'deny', /\bgit\s+(commit|push|merge|rebase)\b[^|;&]*\s--no-verify\b/, 'Skipping git hooks (--no-verify) is blocked. Fix what the hook reports.'],
  ['reset-hard', 'ask', /\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/, 'This discards uncommitted work. Confirm first.'],
  ['push-main', 'ask', /\bgit\s+push\b[^|;&]*[\s:](main|master)(?=\s|$|[;&|])/, 'Pushing directly to main/master. Confirm this is intended.'],
  ['rm-rf-root', 'deny', /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+(\/|~|\$HOME)(\s|$)/, 'Recursive delete of a root or home path is blocked.'],
  ['sql-destructive', 'ask', /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE?)\b/i, 'Destructive SQL. Confirm the target and that a backup exists.'],
  ['infra-apply', 'ask', /\b(terraform|tofu)\s+(apply|destroy)\b|\bkubectl\s+(delete|apply)\b|\bhelm\s+(uninstall|upgrade)\b/, 'Infrastructure change. Confirm environment and plan first.'],
  ['env-read', 'ask', /(^|[\s<|;&])(cat|less|more|head|tail|bat)\s+[^|;&]*\.env(\.[\w-]+)?(\s|$)/, 'Reading a .env file may expose secrets. Confirm first.'],
];

safe(() => {
  const input = readInput();
  const cmd = (input.tool_input && input.tool_input.command) || '';
  if (!cmd) return;
  for (const [id, decision, re, reason] of RULES) {
    if (!disabled(id) && re.test(cmd)) decide(decision, reason);
  }
});

