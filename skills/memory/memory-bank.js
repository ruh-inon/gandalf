#!/usr/bin/env node
'use strict';
// memory-bank: keeps a project's memory-bank/ folder in shape.
// Usage: node memory-bank.js <command> [--dir <repo>] [--git commit|ignore] [--untrack] [--other-docs] [--days 14] [--today YYYY-MM-DD]
//   init     create memory-bank/ (never overwrites a file). Needs --git once the user has said yes to the bank
//            and chosen: commit it with the code, or ignore it (adds /memory-bank/ to .gitignore).
//   adopt    for a memory-bank/ another tool made (Cline style: activeContext.md, progress.md, ...). Alone, it
//            changes nothing: it prints a short card for the user with its recommendation. Then, with the
//            user's pick: `adopt switch` moves the other tool's files, unchanged, to archive/before-gandalf-<date>/
//            and lays out Gandalf's files; `adopt keep-both` adds Gandalf's files and leaves theirs alone.
//   next X   print the next free ID for D (decision), T (todo) or P (patch)
//   archive  move done rows from todo/patches to done, and old done rows, superseded decisions and the
//            docs they link to into archive/; links inside the bank are rewritten
//   check    validate the tables (columns, IDs, statuses, links)
//   migrate  move an older Gandalf docs/ layout into memory-bank/ (git mv when committed). Same --git rule as
//            init. With --git ignore, tracked docs would leave the repo, so it also needs --untrack. A docs/
//            Gandalf didn't make stays put unless the user asks to move it too (--other-docs).
// Nothing is created, moved or ignored without --git: the user decides, never this script.
// Exit 0 = ok, 1 = problems found, 2 = couldn't run or needs the user. Self-contained: Node 18+, no dependencies.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const BANK = 'memory-bank';
const COLUMNS = ['ID', 'Item', 'Why', 'Status', 'Opened', 'Closed', 'Link'];
const TABLES = {
  decisions: { prefix: 'D', title: 'Decisions', statuses: ['proposed', 'accepted', 'superseded'], intro: 'Every decision, big or small. A decision that is hard to reverse, surprising and a real trade-off also gets an ADR in adr/, linked here.' },
  todo: { prefix: 'T', title: 'To do', statuses: ['open', 'doing', 'blocked', 'done', 'dropped'], intro: 'Next work: features, change requests, tweaks. Bigger items link a spec, plan or ticket.' },
  patches: { prefix: 'P', title: 'Patches', statuses: ['open', 'doing', 'blocked', 'done', 'dropped'], intro: 'Fixes to apply: hotfixes, bugs, follow-ups and debt.' },
  done: { prefix: '', title: 'Done', statuses: ['done', 'dropped'], intro: 'Finished work. Rows move to archive/ after the retention window.' },
};
const OPEN_FOLDERS = ['specs', 'design', 'adr', 'plans', 'tickets', 'qa'];
const FOLDERS = [...OPEN_FOLDERS, 'runbooks', 'archive'];
const LEGACY = [...OPEN_FOLDERS, 'runbooks'];
const ID = /^([DTP])-(\d+)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEADER = `| ${COLUMNS.join(' | ')} |`;
const SEPARATOR = `|${COLUMNS.map(() => '---').join('|')}|`;
const HEADER_LINE = new RegExp(`^\\|?\\s*${COLUMNS.join('\\s*\\|\\s*')}\\s*\\|?\\s*$`, 'm');

// Top-level names that belong to Gandalf's layout. Anything else in a bank is someone else's.
const LAYOUT = new Set(['README.md', 'now.md', 'standards.md', ...Object.keys(TABLES).map((n) => `${n}.md`), ...FOLDERS]);
const NOISE = new Set(['.gitkeep', '.DS_Store', 'Thumbs.db']);
// The Cline-style memory bank (Cline, Roo Code, Cursor memory-bank setups): its files, and where their content
// goes when the user switches to Gandalf.
const TO_STANDARDS = '`standards.md`, marking guesses `(inferred - confirm)`';
const TO_TABLES = '`todo.md` rows for open work, `done.md` rows for finished work';
const TO_AGENTS = 'a short "What this project is" paragraph in `AGENTS.md` that links the archived file';
const OTHER_TOOL = new Map([
  ['activeContext.md', '`now.md`: Focus, In flight, Next'],
  ['progress.md', TO_TABLES],
  ['tasks.md', TO_TABLES],
  ['decisionLog.md', '`decisions.md` rows (an ADR in `adr/` only for a big one)'],
  ['systemPatterns.md', TO_STANDARDS],
  ['techContext.md', TO_STANDARDS],
  ['style-guide.md', TO_STANDARDS],
  ['projectbrief.md', TO_AGENTS],
  ['productContext.md', TO_AGENTS],
  ['creative', 'link a doc from the decision or to-do row it supports, or leave it in the archive'],
  ['reflection', 'leave in the archive; link one from a row only if it still matters'],
]);
// Repo files that can tell a tool to use a memory bank. null tool = the project's own agent file.
const SETUPS = [
  ['.clinerules', 'Cline'], ['.roo', 'Roo Code'], ['.roomodes', 'Roo Code'], ['.kilocode', 'Kilo Code'],
  ['.cursorrules', 'Cursor'], ['.cursor/rules', 'Cursor'], ['.windsurfrules', 'Windsurf'], ['.windsurf/rules', 'Windsurf'],
  ['.github/copilot-instructions.md', 'GitHub Copilot'], ['AGENTS.md', null], ['CLAUDE.md', null], ['GEMINI.md', null],
];
const ARCHIVED = 'before-gandalf';
const RECENT_DAYS = 30;

// ---------- tables ----------

const splitRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const joinRow = (cells) => `| ${cells.map((c) => c || '').join(' | ')} |`.replace(/ {2}\|/g, ' |');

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
  return [...t.before, HEADER, SEPARATOR, ...t.rows.map((r) => joinRow(COLUMNS.map((c) => r[c]))), ...t.after].join('\n');
}

function emptyTable(title, intro) {
  return `# ${title}\n\n${intro}\n\n<!-- Fixed columns, one row per line. Dates are YYYY-MM-DD. Links are relative to this file. -->\n\n${HEADER}\n${SEPARATOR}\n`;
}

// ---------- links ----------

const LINK = /\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g;
const toPosix = (p) => p.split(path.sep).join('/');

// Rewrite relative links in `text` for content that moves from oldDir to newDir, and for targets in `moves`
// (absolute old path -> absolute new path).
function rewriteLinks(text, oldDir, newDir, moves) {
  return text.replace(LINK, (whole, target, title) => {
    if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) return whole;
    const [p, anchor] = target.split('#');
    const oldAbs = path.resolve(oldDir, decodeURI(p));
    const newAbs = moves.get(oldAbs) || oldAbs;
    if (oldDir === newDir && newAbs === oldAbs) return whole;
    const rel = toPosix(path.relative(newDir, newAbs)) || '.';
    return `](${encodeURI(rel)}${anchor !== undefined ? `#${anchor}` : ''}${title})`;
  });
}

function linkedPaths(row, bankDir) {
  const out = [];
  for (const m of `${row.Item} ${row.Why} ${row.Link}`.matchAll(LINK)) {
    const target = m[1];
    if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) continue;
    out.push(path.resolve(bankDir, decodeURI(target.split('#')[0])));
  }
  return out;
}

function files(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(full));
    else if (e.isFile()) out.push(full);
  }
  return out;
}
const mdFiles = (dir) => files(dir).filter((f) => f.endsWith('.md'));

// ---------- what's here (read-only, no git) ----------

const isDir = (p) => {
  try {
    return fs.lstatSync(p).isDirectory();
  } catch {
    return false;
  }
};

// The start of a regular file, '' for anything else. Enough to spot a table header or a mention.
function readHead(file, limit = 65536) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) return '';
    const buf = Buffer.alloc(Math.min(stat.size, limit));
    const fd = fs.openSync(file, 'r');
    try {
      fs.readSync(fd, buf, 0, buf.length, 0);
    } finally {
      fs.closeSync(fd);
    }
    return buf.toString('utf8');
  } catch {
    return '';
  }
}

const isGandalfTable = (file) => HEADER_LINE.test(readHead(file));

// What memory-bank/ holds today:
//   none     no folder          empty    a folder with nothing in it
//   gandalf  Gandalf's bank     foreign  another tool made it and Gandalf hasn't adopted it
//   mixed    Gandalf's tables next to files from the Cline-style layout (kept side by side)
// `other` is what isn't Gandalf's: every entry of a foreign bank, or the Cline-style entries of a mixed one (files a
// user added to Gandalf's own bank by hand stay theirs). `clashes` are files in Gandalf's table names that aren't
// Gandalf tables, so the two layouts can't share the folder. `style` is true when the Cline-style layout shows.
function survey(root) {
  const bank = path.join(root, BANK);
  const result = (state, other = [], clashes = []) => ({ state, other, clashes, style: other.some((n) => OTHER_TOOL.has(n)) });
  let entries;
  try {
    if (!fs.statSync(bank).isDirectory()) return result('none'); // follows a symlinked bank
    entries = fs.readdirSync(bank).filter((n) => !NOISE.has(n)).sort();
  } catch {
    return result('none');
  }
  if (!entries.length) return result('empty');
  const tables = Object.keys(TABLES).map((n) => `${n}.md`).filter((f) => entries.includes(f));
  const ours = tables.filter((f) => isGandalfTable(path.join(bank, f)));
  const clashes = tables.filter((f) => !ours.includes(f));
  try {
    for (const n of fs.readdirSync(path.join(bank, 'archive')).sort()) {
      if (/^\d{4}-\d{2}\.md$/.test(n) && !isGandalfTable(path.join(bank, 'archive', n))) clashes.push(`archive/${n}`);
    }
  } catch { /* no archive yet */ }
  if (ours.length || (!clashes.length && entries.every((n) => LAYOUT.has(n)))) {
    const other = entries.filter((n) => OTHER_TOOL.has(n));
    return result(other.length ? 'mixed' : 'gandalf', other, clashes);
  }
  return result('foreign', entries, clashes);
}

// Splits a markdown file into the Gandalf block (from "## Gandalf workflow" to the next heading) and the rest.
function splitGandalfBlock(text) {
  const block = [];
  const rest = [];
  let inside = false;
  for (const line of text.split('\n')) {
    if (/^#{1,2} /.test(line)) inside = /^## Gandalf workflow\b/.test(line);
    (inside ? block : rest).push(line);
  }
  return { block: block.join('\n'), rest: rest.join('\n') };
}

// Repo files that still tell a tool to use these memory-bank entries. The Gandalf block doesn't count.
function wiredBy(root, names) {
  const needles = [...names.map((n) => n.toLowerCase()), `${BANK}/`, 'memory bank'];
  const hits = [];
  for (const [rel, tool] of SETUPS) {
    const full = path.join(root, rel);
    const texts = (isDir(full) ? files(full).slice(0, 50) : [full]).map((f) => splitGandalfBlock(readHead(f, 262144)).rest.toLowerCase());
    if (texts.some((t) => needles.some((n) => t.includes(n)))) hits.push({ file: rel, tool });
  }
  return hits;
}

// docs/ is Gandalf's when an older Gandalf block points at it, or its standards.md came from Gandalf's template.
function gandalfDocs(root) {
  for (const f of ['AGENTS.md', 'CLAUDE.md']) {
    if (/`docs\//.test(splitGandalfBlock(readHead(path.join(root, f), 262144)).block)) return true;
  }
  return /Gandalf's review and standards-check skills/.test(readHead(path.join(root, 'docs', 'standards.md')));
}

// ---------- files ----------

function bankPaths(root) {
  const bank = path.join(root, BANK);
  return { bank, file: (name) => path.join(bank, `${name}.md`) };
}

function writeIfMissing(file, text, created) {
  if (fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  created.push(file);
}

// ---------- git choice ----------

const IGNORE_LINES = [BANK, `${BANK}/`, `/${BANK}`, `/${BANK}/`];

function ignored(root) {
  try {
    execFileSync('git', ['check-ignore', '-q', '--no-index', `${BANK}/`], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false; // not ignored, or not a git repo
  }
}

function addIgnore(root) {
  const f = path.join(root, '.gitignore');
  const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  if (text.split(/\r?\n/).some((l) => IGNORE_LINES.includes(l.trim()))) return false;
  fs.writeFileSync(f, `${text}${text && !text.endsWith('\n') ? '\n' : ''}/${BANK}/\n`);
  return true;
}

// The user's answer, or the choice already made for Gandalf's existing bank. null = ask the user first.
// An empty folder or another tool's bank is no choice made for Gandalf.
function gitMode(root, mode) {
  if (mode === 'commit' || mode === 'ignore') return mode;
  if (mode) throw new Error(`--git must be commit or ignore, not "${mode}"`);
  if (['gandalf', 'mixed'].includes(survey(root).state)) return ignored(root) ? 'ignore' : 'commit';
  return null;
}

function askFirst(cmd) {
  console.error(`memory-bank: Gandalf has no ${BANK}/ here yet, so ask the user first and wait for a clear yes to each:`);
  console.error(`  1. Create ${BANK}/ in this repo?`);
  console.error('  2. Commit it with the code, or keep it out of git (.gitignore, this machine only)?');
  console.error(`Then run: ${cmd} --git commit   or   ${cmd} --git ignore`);
  return 2;
}

const listNames = (names, max = 4) => names.slice(0, max).join(', ') + (names.length > max ? ` and ${names.length - max} more` : '');

// Another tool's bank isn't Gandalf's to write into until the user picks how to adopt it.
function foreignStop(s) {
  console.error(`memory-bank: ${BANK}/ here was made by another tool (${listNames(s.other)}). Nothing was changed.`);
  console.error('Run adopt: it shows the user a short card with the options and changes nothing until they pick.');
  return 2;
}

// ---------- commands ----------

function init(root, mode, today, { why = "The user's choice at setup", adopting = false } = {}) {
  const s = survey(root);
  if (s.state === 'foreign' && !adopting) return foreignStop(s);
  const choice = gitMode(root, mode);
  if (!choice) return askFirst('init');
  if (choice === 'commit' && ignored(root)) {
    console.error(`memory-bank: ${BANK}/ is ignored by git here, so it can't be committed. Nothing was created.`);
    console.error("Tell the user. Change .gitignore only with their yes, or run with --git ignore if that's their choice.");
    return 2;
  }
  const { bank, file } = bankPaths(root);
  const created = [];
  writeIfMissing(path.join(bank, 'README.md'), fs.readFileSync(path.join(__dirname, 'memory-bank-readme.md'), 'utf8'), created);
  writeIfMissing(file('now'), '# Now\n\nOne screen, at most 40 lines. Read at the start of every session.\n\n## Focus\n\n## In flight\n\n## Blocked\n\n## Next\n', created);
  for (const [name, t] of Object.entries(TABLES)) {
    let text = emptyTable(t.title, t.intro);
    if (name === 'decisions') {
      const item = choice === 'commit' ? 'Memory bank is committed with the code' : 'Memory bank stays out of git (local only, in .gitignore)';
      text += `| D-001 | ${item} | ${why} | accepted | ${today} | | |\n`;
    }
    writeIfMissing(file(name), text, created);
  }
  for (const d of FOLDERS) {
    const dir = path.join(bank, d);
    if (!fs.existsSync(dir) || fs.readdirSync(dir).length === 0) writeIfMissing(path.join(dir, '.gitkeep'), '', created);
  }
  for (const f of created) console.log(`created ${toPosix(path.relative(root, f))}`);
  if (!created.length) console.log('memory-bank: already set up, nothing created.');
  if (choice === 'ignore' && !ignored(root) && addIgnore(root)) console.log(`added /${BANK}/ to .gitignore`);
  return 0;
}

function allRows(bank) {
  const rows = [];
  for (const name of Object.keys(TABLES)) {
    const f = path.join(bank, `${name}.md`);
    if (fs.existsSync(f)) rows.push(...parseTable(fs.readFileSync(f, 'utf8'), f).rows.map((r) => ({ ...r, file: f })));
  }
  const arch = path.join(bank, 'archive');
  if (fs.existsSync(arch)) {
    for (const f of fs.readdirSync(arch).filter((n) => /^\d{4}-\d{2}\.md$/.test(n))) {
      rows.push(...parseTable(fs.readFileSync(path.join(arch, f), 'utf8'), f).rows.map((r) => ({ ...r, file: path.join(arch, f) })));
    }
  }
  return rows;
}

function nextId(bank, prefix) {
  let max = 0;
  for (const r of allRows(bank)) {
    const m = r.ID.match(ID);
    if (m && m[1] === prefix) max = Math.max(max, Number(m[2]));
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

function next(root, prefix) {
  if (!/^[DTP]$/.test(prefix || '')) {
    console.error('memory-bank: next needs D, T or P.');
    return 2;
  }
  const { bank } = bankPaths(root);
  if (!fs.existsSync(bank)) {
    console.error(`memory-bank: no ${BANK}/ here. Ask the user before creating one (gandalf:memory).`);
    return 2;
  }
  const s = survey(root);
  if (s.state === 'foreign') return foreignStop(s);
  console.log(nextId(bank, prefix));
  return 0;
}

function problems(root) {
  const { bank } = bankPaths(root);
  const out = [];
  if (!fs.existsSync(bank)) return [`${BANK}/ does not exist; ask the user before creating it (gandalf:memory)`];
  const s = survey(root);
  if (s.state === 'foreign') return [`${BANK}/ was made by another tool (${listNames(s.other)}) and Gandalf hasn't adopted it; run adopt, which asks the user first`];
  let rows;
  try {
    rows = allRows(bank);
  } catch (e) {
    return [e.message];
  }
  const seen = new Map();
  for (const r of rows) {
    const where = toPosix(path.relative(root, r.file));
    const table = path.basename(r.file, '.md');
    const m = r.ID.match(ID);
    if (!m) out.push(`${where}: bad ID "${r.ID}" (use D-001, T-001 or P-001)`);
    else if (TABLES[table] && TABLES[table].prefix && m[1] !== TABLES[table].prefix) out.push(`${where}: ${r.ID} belongs in a ${m[1]}- table`);
    if (seen.has(r.ID)) out.push(`${where}: duplicate ID ${r.ID} (also in ${seen.get(r.ID)})`);
    seen.set(r.ID, where);
    const statuses = TABLES[table] ? TABLES[table].statuses : ['superseded', 'done', 'dropped'];
    if (!statuses.includes(r.Status)) out.push(`${where}: ${r.ID} has status "${r.Status}" (use ${statuses.join(', ')})`);
    for (const c of ['Opened', 'Closed']) if (r[c] && !DATE.test(r[c])) out.push(`${where}: ${r.ID} ${c} "${r[c]}" is not YYYY-MM-DD`);
    if (!r.Item) out.push(`${where}: ${r.ID} has no Item`);
    for (const target of linkedPaths(r, path.dirname(r.file))) {
      if (!fs.existsSync(target)) out.push(`${where}: ${r.ID} links to a missing file ${toPosix(path.relative(root, target))}`);
    }
  }
  return out;
}

function check(root) {
  const found = problems(root);
  for (const p of found) console.log(p);
  console.log(found.length ? `memory-bank: ${found.length} problem(s).` : 'memory-bank: tables are valid.');
  return found.length ? 1 : 0;
}

function archive(root, days, today) {
  const { bank, file } = bankPaths(root);
  const found = problems(root);
  if (found.length) {
    for (const p of found) console.error(p);
    console.error('memory-bank: fix the tables first; nothing was moved.');
    return 2;
  }
  const t = Object.fromEntries(Object.keys(TABLES).map((n) => [n, parseTable(fs.readFileSync(file(n), 'utf8'), file(n))]));
  const cutoff = new Date(`${today}T00:00:00Z`).getTime() - days * 86400000;
  const finished = (r) => r.Status === 'done' || r.Status === 'dropped';

  // 1. Finished todo and patch rows move to done.
  let toDone = 0;
  for (const n of ['todo', 'patches']) {
    for (const r of t[n].rows.filter(finished)) {
      r.Closed = r.Closed || today;
      t.done.rows.push(r);
      toDone++;
    }
    t[n].rows = t[n].rows.filter((r) => !finished(r));
  }
  // 2. Superseded decisions and done rows past the window go to archive/YYYY-MM.md. A done row with no
  //    Closed date starts its window today.
  for (const r of t.done.rows) r.Closed = r.Closed || today;
  const leaving = [];
  for (const r of t.decisions.rows.filter((x) => x.Status === 'superseded')) leaving.push({ row: r, decision: true });
  t.decisions.rows = t.decisions.rows.filter((r) => r.Status !== 'superseded');
  for (const r of t.done.rows.filter((x) => new Date(`${x.Closed}T00:00:00Z`).getTime() <= cutoff)) leaving.push({ row: r, decision: false });
  t.done.rows = t.done.rows.filter((r) => !leaving.some((l) => l.row === r));
  for (const l of leaving) l.row.Closed = l.row.Closed || today;

  // 3. Docs that only leaving rows link to move with them. Accepted ADRs stay unless a superseded decision takes them.
  const staying = new Set(Object.values(t).flatMap((x) => x.rows).flatMap((r) => linkedPaths(r, bank)));
  const moves = new Map();
  for (const { row, decision } of leaving) {
    for (const target of linkedPaths(row, bank)) {
      const rel = toPosix(path.relative(bank, target));
      const folder = rel.split('/')[0];
      if (!OPEN_FOLDERS.includes(folder) || rel.split('/').length < 2) continue;
      if (folder === 'adr' && !decision) continue;
      if (staying.has(target) || !fs.existsSync(target)) continue;
      moves.set(target, path.join(bank, 'archive', rel));
    }
  }

  // 4. Write: archived rows (links rewritten for their new folder), the four tables, then every other file's links, then move docs.
  const archDir = path.join(bank, 'archive');
  const byMonth = new Map();
  for (const { row } of leaving) {
    const month = row.Closed.slice(0, 7);
    for (const c of COLUMNS) row[c] = rewriteLinks(row[c], bank, archDir, moves);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(row);
  }
  for (const [month, rows] of byMonth) {
    const f = path.join(archDir, `${month}.md`);
    fs.mkdirSync(archDir, { recursive: true });
    const a = fs.existsSync(f) ? parseTable(fs.readFileSync(f, 'utf8'), f) : parseTable(emptyTable(`Archive ${month}`, 'Rows that left the tables this month. Read-only history.'), f);
    a.rows.push(...rows);
    fs.writeFileSync(f, renderTable(a));
  }
  for (const n of Object.keys(TABLES)) {
    for (const r of t[n].rows) for (const c of COLUMNS) r[c] = rewriteLinks(r[c], bank, bank, moves);
    fs.writeFileSync(file(n), renderTable(t[n]));
  }
  const tableFiles = new Set(Object.keys(TABLES).map(file));
  for (const f of mdFiles(bank)) {
    if (tableFiles.has(f)) continue; // already rewritten; other files only change where a target moved
    const dest = moves.get(f) || f;
    const text = fs.readFileSync(f, 'utf8');
    const out = rewriteLinks(text, path.dirname(f), path.dirname(dest), moves);
    if (out !== text) fs.writeFileSync(f, out);
  }
  for (const [from, to] of moves) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
  }
  console.log(`memory-bank: ${toDone} row(s) to done, ${leaving.length} row(s) and ${moves.size} doc(s) to archive.`);
  return 0;
}

function tracked(root, rel) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', '--', rel], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function move(root, fromRel, toRel, useGit) {
  fs.mkdirSync(path.dirname(path.join(root, toRel)), { recursive: true });
  if (useGit) execFileSync('git', ['mv', '--', fromRel, toRel], { cwd: root, stdio: 'ignore' });
  else fs.renameSync(path.join(root, fromRel), path.join(root, toRel));
}

function migrate(root, mode, untrack, otherDocs, today) {
  const docs = path.join(root, 'docs');
  if (!fs.existsSync(docs)) {
    console.log('memory-bank: no docs/ folder, nothing to migrate.');
    return 0;
  }
  const s = survey(root);
  if (s.state === 'foreign') return foreignStop(s);
  const plan = [];
  const skipped = [];
  const consider = (rel) => (fs.existsSync(path.join(root, BANK, rel)) ? skipped : plan).push(rel);
  for (const d of LEGACY) {
    const src = path.join(docs, d);
    if (!fs.existsSync(src)) continue;
    for (const f of files(src)) if (path.basename(f) !== '.gitkeep') consider(toPosix(path.relative(docs, f)));
  }
  if (fs.existsSync(path.join(docs, 'standards.md'))) consider('standards.md');
  if (!plan.length && !skipped.length) {
    console.log(`memory-bank: docs/ has none of Gandalf's old folders (${LEGACY.join(', ')}) or standards.md; nothing to migrate.`);
    return 0;
  }
  // A team's own docs/adr or docs/specs may be wired into other tools and links. Only Gandalf's move by default.
  if (!otherDocs && !gandalfDocs(root)) {
    console.error("memory-bank: docs/ doesn't look like Gandalf made it: no older Gandalf block in AGENTS.md or CLAUDE.md");
    console.error("points at it, and docs/standards.md isn't from Gandalf's template. Nothing was moved.");
    console.error("Leave it where it is and link its ADRs and specs from the bank's tables; other tools and links may rely on");
    console.error('those paths. Move it only if the user asks for that, then re-run with --other-docs.');
    return 2;
  }
  const choice = gitMode(root, mode);
  if (!choice) return askFirst('migrate');
  if (choice === 'commit' && ignored(root)) return init(root, choice, today); // refuses with the reason, moves nothing
  const inGit = new Set(plan.filter((rel) => tracked(root, `docs/${rel}`)));
  if (choice === 'ignore' && inGit.size && !untrack) {
    console.error(`memory-bank: ${inGit.size} of these docs are in git. Moving them into an ignored ${BANK}/ takes them out of the repo`);
    console.error('for everyone on the next commit (they stay in history). Nothing was moved.');
    for (const rel of [...inGit].slice(0, 10)) console.error(`  docs/${rel}`);
    console.error('Ask the user. Re-run with --untrack only after a clear yes, or use --git commit.');
    return 2;
  }
  for (const rel of plan) move(root, `docs/${rel}`, `${BANK}/${rel}`, choice === 'commit' && inGit.has(rel));
  init(root, choice, today); // after the moves, so folders that received files get no .gitkeep
  for (const m of plan) console.log(`moved docs/${m} -> ${BANK}/${m}`);
  for (const s of skipped) console.log(`skipped docs/${s}: ${BANK}/${s} already exists`);
  if (choice === 'ignore' && inGit.size) console.log(`${inGit.size} doc(s) now show as deleted in git status. Commit that only with the user's yes.`);
  // Folders left with only a .gitkeep are empty now; say so rather than delete anything.
  const leftovers = LEGACY.filter((d) => fs.existsSync(path.join(docs, d)) && files(path.join(docs, d)).every((f) => path.basename(f) === '.gitkeep'));
  if (leftovers.length) console.log(`Empty now, safe to remove: ${leftovers.map((d) => `docs/${d}/`).join(' ')}`);
  let refs = '';
  try {
    refs = execFileSync('git', ['grep', '-n', '-I', '-E', `docs/(${LEGACY.join('|')})/|docs/standards\\.md`, '--', '.', `:!${BANK}/archive`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { /* no matches or not a git repo */ }
  if (refs.trim()) console.log(`\nStill pointing at the old docs/ paths (update these):\n${refs.trim()}`);
  console.log(`memory-bank: moved ${plan.length}, skipped ${skipped.length}. Product docs and anything else in docs/ stay where they are.`);
  return skipped.length ? 1 : 0;
}

// ---------- adopt another tool's bank ----------

const present = (p) => {
  try {
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
};

// Every file and symlink under a bank entry, so a move leaves nothing behind.
const contents = (full) => (isDir(full) ? fs.readdirSync(full).sort().flatMap((e) => contents(path.join(full, e))) : [full]);

function fingerprint(file) {
  const data = fs.lstatSync(file).isSymbolicLink() ? `link:${fs.readlinkSync(file)}` : fs.readFileSync(file);
  return crypto.createHash('sha256').update(data).digest('hex');
}

// Removes the folders a move left empty. A folder that still holds anything stays.
function pruneEmpty(dir) {
  if (!isDir(dir)) return;
  for (const e of fs.readdirSync(dir)) pruneEmpty(path.join(dir, e));
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

function trackedFiles(root) {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--', BANK], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return new Set(out.split('\0').filter(Boolean));
  } catch {
    return new Set(); // not a git repo
  }
}

// Days since git last saw a change to these paths; null when git doesn't know them.
function daysSinceChange(root, rels, today) {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...rels], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return DATE.test(d) ? Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86400000)) : null;
  } catch {
    return null;
  }
}

function archiveDir(bank, today) {
  for (let i = 1; ; i++) {
    const dir = path.join(bank, 'archive', `${ARCHIVED}-${today}${i > 1 ? `-${i}` : ''}`);
    if (!present(dir)) return dir;
  }
}

function addDecision(bank, item, why, link, today) {
  const f = path.join(bank, 'decisions.md');
  const t = parseTable(fs.readFileSync(f, 'utf8'), f);
  const same = t.rows.find((r) => r.Item === item && r.Link === link);
  if (same) return same.ID;
  const id = nextId(bank, 'D');
  t.rows.push({ ID: id, Item: item, Why: why, Status: 'accepted', Opened: today, Closed: '', Link: link });
  fs.writeFileSync(f, renderTable(t));
  return id;
}

const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ago = (d) => (d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`);
const TITLES = { switch: 'Switch to Gandalf', 'keep-both': 'Keep both', 'not-now': 'Not now' };

// The card the user decides on: what was found, one recommendation with at most five short bullets, and the
// other choices in a line each. Plain words, no flags or git jargon: the agent shows it as printed.
function card({ s, pick, why, options, count, dest, git, wired, days }) {
  const mixed = s.state === 'mixed';
  const n = `${count} file${count === 1 ? '' : 's'}`;
  const style = s.style ? ' (Cline style)' : '';
  const gitLine = { commit: 'It stays in git, like today.', ignore: 'It stays out of git, like today.' }[git] || null;
  const tool = wired.length ? capital(wired[0].tool || `your ${wired[0].file}`) : null;
  let heads = null;
  if (tool) heads = `${tool} is still set up to use them, and would stop finding them.`;
  else if (days !== null && days <= RECENT_DAYS) heads = `They last changed ${ago(days)}. If a teammate still updates them with another tool, pick Keep both.`;
  const choices = {
    switch: {
      title: mixed ? 'Switch fully to Gandalf' : TITLES.switch,
      bullets: [
        `${mixed ? 'Those' : 'Your'} ${n} move to \`${dest}/\`, unchanged.`,
        mixed ? 'Gandalf folds what still matters into its own files.' : 'Gandalf builds its own files from them: `now.md`, the to-do and decision tables, `standards.md`.',
        gitLine,
        'You check the result before anything is committed.',
        options.includes('keep-both') || tool ? heads : null,
      ],
      line: `your files move to an archive folder, unchanged.${tool ? ` ${tool} would stop finding them.` : ''}`,
    },
    'keep-both': {
      title: TITLES['keep-both'],
      bullets: [
        `Your ${n} stay exactly as they are.`,
        mixed ? "Gandalf's files stay next to them, as today." : 'Gandalf adds its own files next to them: `now.md` and the to-do and decision tables.',
        "Gandalf reads your files but doesn't edit them.",
        'You keep two sets of notes, and can still switch later.',
        gitLine,
      ],
      line: mixed ? 'leave it as it is.' : 'your files stay as they are, and Gandalf adds its own next to them.',
    },
    'not-now': { title: TITLES['not-now'], line: 'nothing changes.' },
  };
  const others = [...options, ...(mixed ? [] : ['not-now'])].filter((c) => c !== pick);
  const found = mixed ? `**Gandalf's memory bank is here, next to ${n} from another tool${style}.**` : `**Gandalf found a memory bank from another tool${style}: ${n}.**`;
  const lines = [found, '', `**Recommended: ${choices[pick].title}.** ${why}`, ...choices[pick].bullets.filter(Boolean).map((b) => `- ${b}`)];
  if (others.length) lines.push('', `**Other choice${others.length > 1 ? 's' : ''}**`, ...others.map((c) => `- **${choices[c].title}:** ${choices[c].line}`));
  if (!git) lines.push('', "**Also:** these files aren't in git yet. Commit them with the code, or keep them on this machine only?");
  lines.push('', 'Which one?');
  return lines.join('\n');
}

function adopt(root, pick, mode, today) {
  const s = survey(root);
  if (s.state === 'none' || s.state === 'empty') {
    console.log(`memory-bank: no other tool's ${BANK}/ here, so nothing to adopt. To start Gandalf's, use init (it asks the user first).`);
    return 0;
  }
  if (s.state === 'gandalf') {
    console.log(`memory-bank: ${BANK}/ is already Gandalf's; nothing to adopt.`);
    return 0;
  }
  if (mode && mode !== 'commit' && mode !== 'ignore') throw new Error(`--git must be commit or ignore, not "${mode}"`);
  const bank = path.join(root, BANK);
  const rel = (f) => toPosix(path.relative(root, f));
  const theirs = s.other.flatMap((name) => contents(path.join(bank, name)));
  const count = theirs.filter((f) => !NOISE.has(path.basename(f))).length;
  const tracked = trackedFiles(root);
  const inGit = theirs.some((f) => tracked.has(rel(f)));
  // Adopting keeps the bank in or out of git as it is today. Only files git has never seen need the user's answer.
  let found = inGit ? 'commit' : ignored(root) ? 'ignore' : null;
  if (!found && s.state === 'mixed') found = gitMode(root);
  const wired = wiredBy(root, s.other.filter((name) => name.includes('.')));
  const options = s.clashes.length ? ['switch'] : ['switch', 'keep-both'];
  const recommended = s.clashes.length || !wired.length ? 'switch' : 'keep-both';
  const these = s.state === 'mixed' ? 'those' : 'these';
  let why = `Nothing in this repo is set up to use ${these} files anymore, so one place to look is simpler.`;
  if (s.clashes.length) why = `Your \`${s.clashes[0]}\` is in another format, so the two can't share the folder.`;
  else if (wired.length) why = wired[0].tool ? `${wired[0].tool} is still set up to use ${these} files (\`${wired[0].file}\`).` : `Your \`${wired[0].file}\` still tells agents to use ${these} files.`;
  const dest = archiveDir(bank, today);

  if (!pick) {
    const days = inGit ? daysSinceChange(root, s.other.map((name) => `${BANK}/${name}`), today) : null;
    console.log(card({ s, pick: recommended, why, options, count, dest: rel(dest), git: found, wired, days }));
    const flag = found ? '' : ' --git commit|ignore';
    console.error('\nmemory-bank: show the user the card above as it is, and wait for their pick. Nothing has changed.');
    for (const c of options) console.error(`  ${(c === 'switch' && s.state === 'mixed' ? 'Switch fully to Gandalf' : TITLES[c]).padEnd(24)}-> adopt ${c}${flag}`);
    console.error(`  ${'Not now'.padEnd(24)}-> run nothing, add nothing to ${BANK}/, and don't ask again this session.`);
    if (!found) console.error('  Take --git commit or --git ignore from their answer to the "Also" question.');
    return 2;
  }
  if (!['switch', 'keep-both'].includes(pick)) {
    console.error('memory-bank: adopt takes switch or keep-both. For "not now", run nothing.');
    return 2;
  }
  if (!options.includes(pick)) {
    console.error(`memory-bank: keep-both can't work here: ${s.clashes.join(', ')} ${s.clashes.length === 1 ? 'uses' : 'use'} Gandalf's table names in another format. Nothing was changed.`);
    return 2;
  }
  if (mode && found && mode !== found) {
    console.error(`memory-bank: ${BANK}/ is ${found === 'commit' ? 'in git' : 'kept out of git'} today, and adopting keeps it that way. Nothing was changed.`);
    console.error("Changing that is a separate step; take it only with the user's yes.");
    return 2;
  }
  const choice = found || mode;
  if (!choice) {
    console.error("memory-bank: git doesn't track or ignore these files yet. Nothing was changed. Ask the user: commit them with the code,");
    console.error(`or keep them on this machine only? Then run: adopt ${pick} --git commit   or   adopt ${pick} --git ignore`);
    return 2;
  }
  if (choice === 'commit' && ignored(root)) return init(root, choice, today, { adopting: true }); // refuses with the reason
  if (pick === 'switch' && present(path.join(bank, 'archive')) && !isDir(path.join(bank, 'archive'))) {
    console.error(`memory-bank: ${BANK}/archive is a file, so the originals have nowhere to go. Nothing was changed. Ask the user to rename it.`);
    return 2;
  }

  const before = new Map(theirs.map((f) => [f, fingerprint(f)]));
  if (pick === 'switch') {
    const moves = theirs.map((f) => [f, path.join(dest, path.relative(bank, f))]);
    for (const [from, to] of moves) move(root, rel(from), rel(to), tracked.has(rel(from)));
    const lost = moves.filter(([from, to]) => present(from) || !present(to) || fingerprint(to) !== before.get(from));
    if (lost.length) {
      console.error(`memory-bank: ${lost.length} file(s) didn't arrive unchanged in ${rel(dest)}/: ${listNames(lost.map(([f]) => rel(f)))}.`);
      console.error("Stopped before laying out Gandalf's files. Nothing was deleted. Tell the user.");
      return 2;
    }
    for (const name of s.other) pruneEmpty(path.join(bank, name));
  }
  const why1 = found ? 'Kept as it was when Gandalf adopted the bank' : "The user's choice at setup";
  const code = init(root, choice, today, { why: why1, adopting: true });
  if (code) return code;
  const id = pick === 'switch'
    ? addDecision(bank, "Switched the earlier memory bank to Gandalf's layout; its files are kept unchanged", "The user's pick when Gandalf adopted the bank", `[originals](${toPosix(path.relative(bank, dest))}/)`, today)
    : addDecision(bank, "Kept the other tool's memory bank files next to Gandalf's; Gandalf reads them, doesn't edit them", "The user's pick when Gandalf adopted the bank", '', today);

  if (pick === 'keep-both') {
    const changed = theirs.filter((f) => !present(f) || fingerprint(f) !== before.get(f));
    if (changed.length) {
      console.error(`memory-bank: ${listNames(changed.map(rel))} changed during adopt. Tell the user.`);
      return 1;
    }
    console.log(`\nmemory-bank: added Gandalf's files next to ${count} file(s) from the other tool and left those unchanged. Recorded as ${id}.`);
    console.log(`Next: write now.md from ${s.other.includes('activeContext.md') ? 'activeContext.md' : 'their current notes'}, and add rows for the open work and decisions you find there.`);
    console.log("Don't edit their files. Run check, show the user the diff, and wait for their OK before committing.");
    return 0;
  }
  console.log(`\nmemory-bank: moved ${theirs.length} file(s) to ${rel(dest)}/ and checked that each arrived unchanged. Recorded as ${id}.`);
  console.log(`\nNext, fill Gandalf's files from the originals in ${rel(dest)}/:`);
  for (const name of s.other) console.log(`  ${name} -> ${OTHER_TOOL.get(name) || 'link it from the row it supports, or leave it in the archive'}`);
  console.log("Write `confirm` in a row's Why where you guessed. Run check, show the user the diff, and wait for their OK before committing.");
  let refs = '';
  try {
    const names = s.other.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    refs = execFileSync('git', ['grep', '-n', '-I', '-E', `${BANK}/(${names})`, '--', '.', `:!${BANK}/archive`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { /* no matches or not a git repo */ }
  if (refs.trim()) console.log(`\nStill pointing at the old paths (update these):\n${refs.trim()}`);
  if (wired.length) console.log(`\n${wired.map((w) => w.file).join(', ')} still tell${wired.length === 1 ? 's' : ''} a tool to use the old files. Tell the user; change ${wired.length === 1 ? 'it' : 'them'} only with their yes.`);
  return 0;
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (name, fallback) => {
    const i = rest.indexOf(name);
    return i > -1 && rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : fallback;
  };
  const root = path.resolve(opt('--dir', process.cwd()));
  const days = Number(opt('--days', '14'));
  const today = opt('--today', new Date().toISOString().slice(0, 10));
  if (!DATE.test(today) || !Number.isFinite(days) || days < 0) {
    console.error('memory-bank: --today must be YYYY-MM-DD and --days a number >= 0.');
    return 2;
  }
  try {
    if (cmd === 'init') return init(root, opt('--git'), today);
    if (cmd === 'next') return next(root, rest[0]);
    if (cmd === 'check') return check(root);
    if (cmd === 'archive') return archive(root, days, today);
    if (cmd === 'migrate') return migrate(root, opt('--git'), rest.includes('--untrack'), rest.includes('--other-docs'), today);
    if (cmd === 'adopt') {
      const valued = ['--dir', '--git', '--days', '--today'];
      const words = rest.filter((a, i) => !a.startsWith('--') && !valued.includes(rest[i - 1]));
      return adopt(root, words[0] || null, opt('--git'), today);
    }
  } catch (e) {
    console.error(`memory-bank: ${e.message}`);
    return 2;
  }
  console.error('Usage: node memory-bank.js <init|adopt [switch|keep-both]|next D|T|P|archive|check|migrate> [--dir <repo>] [--git commit|ignore] [--untrack] [--other-docs] [--days 14] [--today YYYY-MM-DD]');
  return 2;
}

module.exports = { parseTable, renderTable, rewriteLinks, survey, main, COLUMNS, TABLES, LAYOUT };

if (require.main === module) process.exit(main(process.argv.slice(2)));
