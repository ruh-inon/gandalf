'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, fileEdits, projectDir, verdict, disabled, safe } = require('./lib');
const { hasSecret } = require('./secrets');

// fallback: what an "ask" becomes where the tool can't ask (deny, or warn and let it through).
const RULES = {
  envFile: { id: 'env-file', decision: 'ask', fallback: 'deny' },
  secret: { id: 'secret-in-content', decision: 'deny' },
  lintConfig: { id: 'lint-config', decision: 'ask', fallback: 'warn' },
  weakened: { id: 'weakened-check', decision: 'ask', fallback: 'warn' },
  newBank: { id: 'memory-bank-create', decision: 'ask', fallback: 'deny' },
  keepBoth: { id: 'memory-bank-keep-both', decision: 'ask', fallback: 'deny' },
  rewrite: { id: 'memory-bank-rewrite', decision: 'warn' },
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

// The other tool's entries the user chose to keep as they are (Keep both), or [] when there are none.
function keptEntries(dir) {
  try {
    if (!fs.existsSync(path.join(dir, 'memory-bank'))) return [];
    const s = memoryBank().survey(dir);
    return s.state === 'mixed' ? s.other : [];
  } catch {
    return []; // fail open for this rule only
  }
}

// How often a text points into the kept entries: by path (memory-bank/<name>) or by a relative link from `full`.
function keptRefs(text, full, dir, names) {
  const bank = path.join(dir, 'memory-bank');
  let n = 0;
  for (const name of names) n += text.split(`memory-bank/${name}`).length - 1;
  for (const m of text.matchAll(/\]\(([^)\s#]+)/g)) {
    if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(m[1])) continue;
    const target = path.resolve(path.dirname(full), m[1]);
    if (names.some((name) => target === path.join(bank, name) || target.startsWith(path.join(bank, name) + path.sep))) n++;
  }
  return n;
}

// Keep both means Gandalf reads the other tool's files and leaves them alone. Editing one, or an edit anywhere that
// drops links to them (the first step of moving them), needs a fresh yes from the user.
function touchesKept(dir, full, text, old, names) {
  const rel = path.relative(dir, full).split(path.sep);
  if (rel[0] === 'memory-bank' && names.includes(rel[1])) {
    return `memory-bank/${rel.slice(1).join('/')} belongs to the other tool's memory bank, which the user chose to keep as it is (Keep both). Ask the user before you edit, move or rename it.`;
  }
  const before = keptRefs(old === null ? onDisk(full) : old, full, dir, names);
  if (before && keptRefs(text, full, dir, names) < before) {
    return `This edit removes links to the other tool's memory bank files (${names.slice(0, 4).join(', ')}), which the user chose to keep as they are. Ask the user before you rewrite those links or move the files.`;
  }
  return null;
}

// An edit that replaces most of an existing bank file, or touches the generated index. Changing only the lines that
// changed keeps teammates' edits to the same file mergeable. Now files are exempt: only their owner edits them.
function rewritesBankFile(dir, full, text, old) {
  const rel = path.relative(dir, full).split(path.sep);
  if (rel[0] !== 'memory-bank' || rel.length < 2 || ['local', 'archive', 'now'].includes(rel[1]) || !full.endsWith('.md')) return null;
  const where = rel.join('/');
  if (rel.length === 2 && rel[1] === 'index.md') {
    return `${where} is generated by the memory skill's index command, and git ignores it. Change the item files and re-run index instead.`;
  }
  const lines = (t) => t.split('\n').map((l) => l.trim()).filter(Boolean);
  const disk = onDisk(full);
  const before = lines(disk);
  if (before.length < 8) return null;
  let lost;
  if (old === null) lost = before.filter((l) => !new Set(lines(text)).has(l)).length;
  else if (disk.includes(old)) {
    const after = new Set(lines(disk.replace(old, () => text)));
    lost = before.filter((l) => !after.has(l)).length;
  } else lost = lines(old).length; // a patch: the lines it removes
  if (lost * 2 <= before.length) return null;
  return `This edit rewrites most of ${where}. In a shared memory bank, change only the lines that changed (a status, a date, a sentence) so teammates' edits to the same file still merge.`;
}

safe(() => {
  const input = readInput();
  const h = harness(input);
  const dir = projectDir(input);
  const hits = [];
  // Read the bank only for an edit that could touch the kept files: one inside it, or one whose file links into it.
  let kept = null;
  const keptFor = (full, old) => {
    if (disabled('memory-bank-keep-both')) return [];
    const inBank = path.relative(dir, full).split(path.sep)[0] === 'memory-bank';
    if (!inBank && !(old === null ? onDisk(full) : old).includes('memory-bank')) return [];
    if (kept === null) kept = keptEntries(dir);
    return kept;
  };
  for (const { file, text, old } of fileEdits(input)) {
    const base = path.basename(file || '');
    if (!disabled('env-file') && /^\.env(\.|$)/.test(base) && !/\.(example|sample|template)$/.test(base)) {
      hits.push({ rule: RULES.envFile, reason: `Editing ${base}: env files hold secrets. Confirm first.` });
    }
    if (!disabled('secret-in-content') && hasSecret(text)) {
      hits.push({ rule: RULES.secret, reason: `The new content for ${base} looks like it contains a secret or private key. Use an env var or secret store.` });
    }
    if (!disabled('lint-config') && floorGuard().LINT_CONFIG.test(base)) {
      hits.push({ rule: RULES.lintConfig, reason: `Changing lint config (${base}). Confirm this isn't weakening a check to get green.` });
    }
    const full = path.resolve(dir, file || '');
    const claim = !disabled('memory-bank-create') && file && claimsBank(dir, full);
    if (claim) hits.push({ rule: RULES.newBank, reason: CLAIM_REASONS[claim] });
    const names = file ? keptFor(full, old) : [];
    const keep = names.length && touchesKept(dir, full, text, old, names);
    if (keep) hits.push({ rule: RULES.keepBoth, reason: keep });
    const rewrite = !disabled('memory-bank-rewrite') && file && rewritesBankFile(dir, full, text, old);
    if (rewrite) hits.push({ rule: RULES.rewrite, reason: rewrite });
    const marker = !disabled('weakened-check') && weakened(text, old, full);
    if (marker) {
      hits.push({ rule: RULES.weakened, reason: `This edit to ${base} adds a check silencer or test skip (${marker}). Confirm it's needed and leave the reason next to it.` });
    }
  }
  verdict(h, 'edit', hits);
});
