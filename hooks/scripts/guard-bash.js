'use strict';
const { readInput, harness, shellCommand, verdict, disabled, safe } = require('./lib');

// Where a tool can't ask (Codex), every "ask" here falls back to deny with a reason.
const RULES = [
  { id: 'force-push', decision: 'deny', re: /\bgit\s+push\b[^|;&]*\s(--force(?!-with-lease)|-f\b)/, reason: 'Force-push is blocked. Use --force-with-lease on your own branch, and only when asked.' },
  { id: 'no-verify', decision: 'deny', re: /\bgit\s+(commit|push|merge|rebase)\b[^|;&]*\s--no-verify\b/, reason: 'Skipping git hooks (--no-verify) is blocked. Fix what the hook reports.' },
  { id: 'reset-hard', decision: 'ask', re: /\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/, reason: 'This discards uncommitted work. Confirm first.' },
  { id: 'push-main', decision: 'ask', re: /\bgit\s+push\b[^|;&]*[\s:](main|master)(?=\s|$|[;&|])/, reason: 'Pushing directly to main/master. Confirm this is intended.' },
  { id: 'rm-rf-root', decision: 'deny', re: /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+(\/|~|\$HOME)(\s|$)/, reason: 'Recursive delete of a root or home path is blocked.' },
  { id: 'sql-destructive', decision: 'ask', re: /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE?)\b/i, reason: 'Destructive SQL. Confirm the target and that a backup exists.' },
  { id: 'infra-apply', decision: 'ask', re: /\b(terraform|tofu)\s+(apply|destroy)\b|\bkubectl\s+(delete|apply)\b|\bhelm\s+(uninstall|upgrade)\b/, reason: 'Infrastructure change. Confirm environment and plan first.' },
  { id: 'env-read', decision: 'ask', re: /(^|[\s<|;&])(cat|less|more|head|tail|bat)\s+[^|;&]*\.env(\.[\w-]+)?(\s|$)/, reason: 'Reading a .env file may expose secrets. Confirm first.' },
];

safe(() => {
  const input = readInput();
  const h = harness(input);
  const cmd = shellCommand(input);
  if (!cmd) return;
  const hits = RULES.filter((rule) => !disabled(rule.id) && rule.re.test(cmd)).map((rule) => ({ rule, reason: rule.reason }));
  verdict(h, 'shell', hits);
});
