'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, fileEdits, decide, disabled, safe } = require('./lib');

const SECRET_PATTERNS = [
  /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bsk-[A-Za-z0-9_-]{32,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
];

// fallback: what an "ask" becomes where the tool can't ask (deny, or warn the agent and let it through).
const RULES = {
  envFile: { id: 'env-file', decision: 'ask', fallback: 'deny' },
  secret: { id: 'secret-in-content', decision: 'deny', reason: 'The new content looks like it contains a secret or private key. Use an env var or secret store.' },
  lintConfig: { id: 'lint-config', decision: 'ask', fallback: 'warn' },
  weakened: { id: 'weakened-check', decision: 'ask', fallback: 'warn' },
};

// What the file holds now, as the baseline for a full write. '' when it's new or unreadable.
function onDisk(file, cwd) {
  try {
    const full = path.resolve(cwd || process.cwd(), file);
    return fs.statSync(full).size < 2 * 1024 * 1024 ? fs.readFileSync(full, 'utf8') : '';
  } catch {
    return '';
  }
}

// The first silencer or test skip that appears more often in the new text than in the baseline.
function weakened(text, old, file, cwd) {
  const { SILENCERS, SKIPS, count } = require(path.join(__dirname, '..', '..', 'skills', 'code-review', 'floor-guard.js'));
  const markers = [...SILENCERS, ...SKIPS].filter(([, re]) => count(text, re));
  if (!markers.length) return null;
  const baseline = old === null ? onDisk(file, cwd) : old;
  const hit = markers.find(([, re]) => count(text, re) > count(baseline, re));
  return hit ? hit[0] : null;
}

safe(() => {
  const input = readInput();
  const h = harness(input);
  for (const { file, text, old } of fileEdits(input)) {
    const base = path.basename(file || '');
    if (!disabled('env-file') && /^\.env(\.|$)/.test(base) && !/\.(example|sample|template)$/.test(base)) {
      decide(h, 'edit', RULES.envFile, `Editing ${base} - env files hold secrets. Confirm first.`);
    }
    if (!disabled('secret-in-content') && SECRET_PATTERNS.some((re) => re.test(text))) {
      decide(h, 'edit', RULES.secret);
    }
    if (!disabled('lint-config') && /^(\.eslintrc.*|eslint\.config\.\w+|\.prettierrc.*|checkstyle.*\.xml|\.golangci\.ya?ml|ruff\.toml|\.ruff\.toml)$/.test(base)) {
      decide(h, 'edit', RULES.lintConfig, `Changing lint config (${base}). Confirm this isn't weakening a check to get green.`);
    }
    const marker = !disabled('weakened-check') && weakened(text, old, file, input.cwd);
    if (marker) {
      decide(h, 'edit', RULES.weakened, `This edit adds a check silencer or test skip (${marker}). Confirm it's needed and leave the reason next to it.`);
    }
  }
});
