'use strict';
const path = require('path');
const { readInput, decide, disabled, safe } = require('./lib');

const SECRET_PATTERNS = [
  /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bsk-[A-Za-z0-9_-]{32,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
];

function content(ti) {
  if (!ti) return '';
  if (typeof ti.content === 'string') return ti.content;
  if (typeof ti.new_string === 'string') return ti.new_string;
  if (Array.isArray(ti.edits)) return ti.edits.map((e) => e.new_string || '').join('\n');
  if (typeof ti.new_source === 'string') return ti.new_source;
  return '';
}

safe(() => {
  const input = readInput();
  const ti = input.tool_input || {};
  const file = ti.file_path || ti.notebook_path || '';
  const base = path.basename(file);

  if (!disabled('env-file') && /^\.env(\.|$)/.test(base) && !/\.(example|sample|template)$/.test(base)) {
    decide('ask', `Editing ${base} - env files hold secrets. Confirm first.`);
  }
  const text = content(ti);
  if (!disabled('secret-in-content') && SECRET_PATTERNS.some((re) => re.test(text))) {
    decide('deny', 'The new content looks like it contains a secret or private key. Use an env var or secret store.');
  }
  if (!disabled('lint-config') && /^(\.eslintrc.*|eslint\.config\.\w+|\.prettierrc.*|checkstyle.*\.xml|\.golangci\.ya?ml|ruff\.toml|\.ruff\.toml)$/.test(base)) {
    decide('ask', `Changing lint config (${base}). Confirm this isn't weakening a check to get green.`);
  }
});

