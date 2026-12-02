'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, fileEdits, projectDir, verdict, disabled, safe } = require('./lib');

const SECRET_PATTERNS = [
  /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bsk-[A-Za-z0-9_-]{32,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
];

// fallback: what an "ask" becomes where the tool can't ask (deny, or warn and let it through).
const RULES = {
  envFile: { id: 'env-file', decision: 'ask', fallback: 'deny' },
  secret: { id: 'secret-in-content', decision: 'deny' },
  lintConfig: { id: 'lint-config', decision: 'ask', fallback: 'warn' },
  weakened: { id: 'weakened-check', decision: 'ask', fallback: 'warn' },
  newBank: { id: 'memory-bank-create', decision: 'ask', fallback: 'deny' },
};

const memoryBank = () => require(path.join(__dirname, '..', '..', 'skills', 'memory', 'memory-bank.js'));

// 'new' when this edit would create the project's memory-bank/ folder, 'foreign' when it would add a file in
// Gandalf's layout to a bank another tool made. The user decides both, not the agent. Editing what's there is fine.
function claimsBank(dir, full) {
  const rel = path.relative(dir, full).split(path.sep);
  if (rel.length < 2 || rel[0] !== 'memory-bank') return null;
  if (!fs.existsSync(path.join(dir, 'memory-bank'))) return 'new';
  if (fs.existsSync(full)) return null;
  try {
    const mb = memoryBank();
    return mb.LAYOUT.has(rel[1]) && mb.survey(dir).state === 'foreign' ? 'foreign' : null;
  } catch {
    return null; // fail open for this rule only; the other checks on this edit still count
  }
}
const CLAIM_REASONS = {
  new: 'This edit would create memory-bank/. Ask the user first (the memory skill asks whether to create it and whether to commit it or keep it out of git).',
  foreign: "memory-bank/ here was made by another tool, and Gandalf hasn't adopted it. Ask the user first: the memory skill's adopt step shows them the options.",
};

// Shared with floor-guard so the hook and the review agree on what counts.
const floorGuard = () => require(path.join(__dirname, '..', '..', 'skills', 'code-review', 'floor-guard.js'));

// What a regular file holds now, as the baseline for a full write. '' when it's new, too big,
// unreadable, or not a regular file (never block on a FIFO or device).
function onDisk(full) {
  try {
    const stat = fs.statSync(full);
    return stat.isFile() && stat.size < 2 * 1024 * 1024 ? fs.readFileSync(full, 'utf8') : '';
  } catch {
    return '';
  }
}

// The first silencer or test skip that appears more often in the new text than in the baseline.
function weakened(text, old, full) {
  const { SILENCERS, SKIPS, count } = floorGuard();
  const markers = [...SILENCERS, ...SKIPS].filter(([, re]) => count(text, re));
  if (!markers.length) return null;
  const baseline = old === null ? onDisk(full) : old;
  const hit = markers.find(([, re]) => count(text, re) > count(baseline, re));
  return hit ? hit[0] : null;
}

safe(() => {
  const input = readInput();
  const h = harness(input);
  const dir = projectDir(input);
  const hits = [];
  for (const { file, text, old } of fileEdits(input)) {
    const base = path.basename(file || '');
    if (!disabled('env-file') && /^\.env(\.|$)/.test(base) && !/\.(example|sample|template)$/.test(base)) {
      hits.push({ rule: RULES.envFile, reason: `Editing ${base}: env files hold secrets. Confirm first.` });
    }
    if (!disabled('secret-in-content') && SECRET_PATTERNS.some((re) => re.test(text))) {
      hits.push({ rule: RULES.secret, reason: `The new content for ${base} looks like it contains a secret or private key. Use an env var or secret store.` });
    }
    if (!disabled('lint-config') && floorGuard().LINT_CONFIG.test(base)) {
      hits.push({ rule: RULES.lintConfig, reason: `Changing lint config (${base}). Confirm this isn't weakening a check to get green.` });
    }
    const full = path.resolve(dir, file || '');
    const claim = !disabled('memory-bank-create') && file && claimsBank(dir, full);
    if (claim) hits.push({ rule: RULES.newBank, reason: CLAIM_REASONS[claim] });
    const marker = !disabled('weakened-check') && weakened(text, old, full);
    if (marker) {
      hits.push({ rule: RULES.weakened, reason: `This edit to ${base} adds a check silencer or test skip (${marker}). Confirm it's needed and leave the reason next to it.` });
    }
  }
  verdict(h, 'edit', hits);
});
