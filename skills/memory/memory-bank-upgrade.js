'use strict';
// memory-bank upgrade: the one-time move from Gandalf's old shared tables (ADR 0002) to one file per item (ADR 0005).
// Run through memory-bank.js: `upgrade` alone changes nothing and prints a short card for the user; `upgrade split`,
// after their yes:
//   - turns every row of decisions.md, todo.md, patches.md and done.md into an item file (the old ID stays as legacy_id)
//   - moves the tables (and Gandalf's old README.md) byte for byte to archive/tables-before-<date>/ (git mv when tracked)
//   - makes now.md the runner's own now/<you>.md, and seeds focus.md from its Focus section
//   - fixes links inside the bank, records the split as a decision and writes the index
// Kept apart from memory-bank.js so it can go once no supported release writes tables.

const fs = require('fs');
const path = require('path');
const mb = require('./memory-bank.js');

const COLUMNS = ['ID', 'Item', 'Why', 'Status', 'Opened', 'Closed', 'Link'];
const OPEN = ['open', 'doing', 'blocked', 'done', 'dropped'];
const TABLES = {
  decisions: { prefix: 'D', kind: 'decision', statuses: ['proposed', 'accepted', 'superseded'] },
  todo: { prefix: 'T', kind: 'todo', statuses: OPEN },
  patches: { prefix: 'P', kind: 'patch', statuses: OPEN },
  done: { prefix: '', kind: null, statuses: ['done', 'dropped'] },
};
const BY_PREFIX = { D: 'decision', T: 'todo', P: 'patch' };
const ID = /^([DTP])-(\d+)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OLD_README = /Every table has the same columns: `ID \| Item \| Why \| Status \| Opened \| Closed \| Link`/;
const KEEP_BOTH = "Kept the other tool's memory bank files";

// ---------- the old tables ----------

const splitRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const joinRow = (cells) => `| ${cells.map((c) => c || '').join(' | ')} |`.replace(/ {2}\|/g, ' |');
const unescape = (t) => t.replace(/\\\|/g, '|');

// A table file: text before the table, the rows, text after. Rows are { ID, Item, ... }.
function parseTable(text, file) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => splitRow(l).join('|') === COLUMNS.join('|'));
  if (start < 0 || !/^\|?\s*-{3,}/.test((lines[start + 1] || '').trim())) throw new Error(`${file}: no table with columns ${COLUMNS.join(' | ')}`);
  let end = start + 2;
  while (end < lines.length && lines[end].trim().startsWith('|')) end++;
  const rows = lines.slice(start + 2, end).map((l, i) => {
    const cells = splitRow(l);
    if (cells.length !== COLUMNS.length) throw new Error(`${file}:${start + 3 + i}: expected ${COLUMNS.length} columns, found ${cells.length}`);
    return Object.fromEntries(COLUMNS.map((c, j) => [c, cells[j]]));
  });
  return { before: lines.slice(0, start), rows, after: lines.slice(end) };
}

function renderTable(t) {
  return [...t.before, `| ${COLUMNS.join(' | ')} |`, `|${COLUMNS.map(() => '---').join('|')}|`, ...t.rows.map((r) => joinRow(COLUMNS.map((c) => r[c]))), ...t.after].join('\n');
}

// Every row of the tables that exist: [{ table, file, row }]. Throws on a table it can't read.
function readRows(bank) {
  const out = [];
  for (const table of Object.keys(TABLES)) {
    const file = path.join(bank, `${table}.md`);
    if (mb.isFile(file)) out.push(...parseTable(fs.readFileSync(file, 'utf8'), `${table}.md`).rows.map((row) => ({ table, file, row })));
  }
  return out;
}

// What would make a row turn into a broken item. The upgrade refuses until these are fixed.
function rowProblems(rows) {
  const out = [];
  const seen = new Map();
  for (const { table, row: r } of rows) {
    const where = `${table}.md`;
    const m = r.ID.match(ID);
    if (!m) out.push(`${where}: bad ID "${r.ID}" (use D-001, T-001 or P-001)`);
    else if (TABLES[table].prefix && m[1] !== TABLES[table].prefix) out.push(`${where}: ${r.ID} belongs in a ${m[1]}- table`);
    if (seen.has(r.ID)) out.push(`${where}: duplicate ID ${r.ID} (also in ${seen.get(r.ID)})`);
    seen.set(r.ID, where);
    if (!TABLES[table].statuses.includes(r.Status)) out.push(`${where}: ${r.ID} has status "${r.Status}" (use ${TABLES[table].statuses.join(', ')})`);
    for (const c of ['Opened', 'Closed']) if (r[c] && !DATE.test(r[c])) out.push(`${where}: ${r.ID} ${c} "${r[c]}" is not YYYY-MM-DD`);
    if (!r.Item) out.push(`${where}: ${r.ID} has no Item`);
  }
  return out;
}

// ---------- the card ----------

function card(count, dest, hasNow) {
  const lines = [
    "**Your memory bank keeps everything in a few shared tables.** That's fine for one person. With a team, every pull request edits the same lines, so merges clash.",
    '',
    '**Recommended: Split it into one file per item.**',
    `- Each of the ${count} rows becomes its own small file, so two people adding work never touch the same file.`,
    `- The old tables stay unchanged in \`${dest}/\`.`,
    hasNow ? '- `now.md` becomes your own now file, and its Focus part starts a short team `focus.md`.' : null,
    '- You check the result before anything is committed.',
    '',
    '**Other choice**',
    "- **Not now:** nothing changes, and Gandalf won't update the bank until it's in the new shape.",
    '',
    'Which one?',
  ];
  return lines.filter((l) => l !== null).join('\n');
}

// The lines under "## Focus" in the old now.md, to start the team's focus.md.
function focusSection(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^##\s+Focus\b/i.test(l));
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim();
}

// ---------- upgrade ----------

function upgrade(root, pick, today, user) {
  const s = mb.survey(root);
  if (s.state === 'foreign') {
    console.error(`memory-bank: ${mb.BANK}/ here was made by another tool. Run adopt instead; it shows the user the options first.`);
    return 2;
  }
  if (s.layout !== 'tables') {
    console.log(`memory-bank: nothing to upgrade; ${s.state === 'none' || s.state === 'empty' ? `there's no Gandalf ${mb.BANK}/ here` : 'the bank already keeps one file per item'}.`);
    return 0;
  }
  const bank = path.join(root, mb.BANK);
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  let rows;
  try {
    rows = readRows(bank);
  } catch (e) {
    console.error(`memory-bank: ${e.message}. Fix that table first; nothing was changed.`);
    return 2;
  }
  const dest = mb.archiveDir(bank, 'tables-before', today);
  const oldNow = path.join(bank, 'now.md');
  const hasNow = mb.isFile(oldNow);

  if (!pick) {
    console.log(card(rows.length, rel(dest), hasNow));
    console.error('\nmemory-bank: show the user the card above as it is, and wait for their pick. Nothing has changed.');
    console.error(`  ${'Split'.padEnd(24)}-> upgrade split`);
    console.error(`  ${'Not now'.padEnd(24)}-> run nothing, and don't ask again this session.`);
    return 2;
  }
  if (pick !== 'split') {
    console.error('memory-bank: upgrade takes split. For "not now", run nothing.');
    return 2;
  }
  const problems = rowProblems(rows);
  if (problems.length) {
    for (const p of problems) console.error(p);
    console.error('memory-bank: fix these rows first; nothing was changed.');
    return 2;
  }

  // 1. The originals go to the archive unchanged; now.md becomes the runner's own now file.
  const who = mb.me(root, user);
  const myNow = path.join(bank, 'now', `${who}.md`);
  const archived = Object.keys(TABLES).map((t) => path.join(bank, `${t}.md`)).filter(mb.isFile);
  const readme = path.join(bank, 'README.md');
  if (OLD_README.test(mb.readHead(readme))) archived.push(readme);
  const moves = new Map(archived.map((f) => [f, path.join(dest, path.basename(f))]));
  if (hasNow) moves.set(oldNow, mb.present(myNow) ? path.join(dest, 'now.md') : myNow);
  const before = new Map(archived.map((f) => [f, mb.fingerprint(f)]));
  const nowOld = hasNow ? fs.readFileSync(oldNow, 'utf8') : '';

  // Links in live files are fixed for what moves; the archived originals keep every byte.
  for (const f of mb.liveMd(bank, s.other).filter((x) => !before.has(x))) {
    const text = fs.readFileSync(f, 'utf8');
    const out = mb.rewriteLinks(text, path.dirname(f), path.dirname(moves.get(f) || f), moves);
    if (out !== text) fs.writeFileSync(f, out);
  }
  const inGit = mb.trackedFiles(root);
  for (const [from, to] of moves) mb.move(root, rel(from), rel(to), inGit.has(rel(from)));
  const lost = archived.filter((f) => mb.present(f) || !mb.present(moves.get(f)) || mb.fingerprint(moves.get(f)) !== before.get(f));
  if (lost.length) {
    console.error(`memory-bank: ${lost.map(rel).join(', ')} didn't arrive unchanged in ${rel(dest)}/. Stopped before writing items. Nothing was deleted. Tell the user.`);
    return 2;
  }

  // 2. One item per row, in the row's own month, with its links pointing from the item's folder.
  const made = [];
  for (const { table, row } of rows) {
    const prefix = row.ID.match(ID)[1];
    const kind = TABLES[table].kind || BY_PREFIX[prefix];
    const status = kind === 'decision' && table === 'done' ? 'superseded' : row.Status;
    const dir = path.join(bank, mb.KINDS[kind].dir);
    const fix = (t) => mb.rewriteLinks(unescape(t), bank, dir, moves);
    const body = `Why: ${fix(row.Why)}\n\nLinks: ${fix(row.Link)}`;
    made.push(mb.newItem(bank, kind, unescape(row.Item), { status, today: row.Opened || today, extra: { closed: row.Closed, legacy_id: row.ID }, body }));
  }

  // 3. The team focus starts from the old now.md's Focus section.
  const focus = path.join(bank, 'focus.md');
  if (!mb.present(focus)) {
    const seed = focusSection(nowOld);
    fs.writeFileSync(focus, seed ? mb.FOCUS_TEXT.replace('## Focus\n', `## Focus\n\n${seed}\n`) : mb.FOCUS_TEXT);
  }

  // 4. Gandalf's layout around the items, the git setup a team needs, and the record.
  const code = mb.init(root, undefined, today, { why: 'Kept as it was before the split', user });
  if (code) return code;
  const bankNow = mb.listItems(bank);
  if (s.state === 'mixed') {
    const keep = bankNow.find((it) => it.kind === 'decision' && it.meta.title.startsWith(KEEP_BOTH) && it.meta.status === 'accepted');
    if (keep && !keep.meta.kept) fs.writeFileSync(keep.file, mb.setField(keep.text, 'kept', s.other.join(', ')));
  }
  const record = mb.newItem(bank, 'decision', 'Split the memory bank into one file per item', {
    why: 'Shared tables made every pull request edit the same lines, so merges clashed. The old tables are kept unchanged.',
    links: [`${rel(dest).slice(mb.BANK.length + 1)}/`],
    today,
  });
  mb.writeIndex(bank);

  console.log(`\nmemory-bank: ${made.length} row(s) became item files; the old tables are unchanged in ${rel(dest)}/. Recorded in ${rel(record)}.`);
  if (hasNow) console.log(`now.md is now ${rel(moves.get(oldNow))}; its Focus section started focus.md. Trim both to what's true today.`);
  console.log('Old IDs like T-004 are kept as legacy_id in each item, so search for them when a doc still mentions one.');
  console.log('Run check, show the user the diff, and wait for their OK before committing.');
  return 0;
}

module.exports = { upgrade, parseTable, renderTable, COLUMNS };
