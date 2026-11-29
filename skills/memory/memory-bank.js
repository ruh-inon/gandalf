#!/usr/bin/env node
'use strict';
// memory-bank: keeps a project's memory-bank/ folder in shape.
// Usage: node memory-bank.js <command> [--dir <repo>] [--git commit|ignore] [--untrack] [--days 14] [--today YYYY-MM-DD]
//   init     create memory-bank/ (never overwrites a file). Needs --git once the user has said yes to the bank
//            and chosen: commit it with the code, or ignore it (adds /memory-bank/ to .gitignore).
//   next X   print the next free ID for D (decision), T (todo) or P (patch)
//   archive  move done rows from todo/patches to done, and old done rows, superseded decisions and the
//            docs they link to into archive/; links inside the bank are rewritten
//   check    validate the tables (columns, IDs, statuses, links)
//   migrate  move an older Gandalf docs/ layout into memory-bank/ (git mv when committed). Same --git rule as
//            init. With --git ignore, tracked docs would leave the repo, so it also needs --untrack.
// Nothing is created, moved or ignored without --git: the user decides, never this script.
// Exit 0 = ok, 1 = problems found, 2 = couldn't run or needs the user. Self-contained: Node 18+, no dependencies.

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

// The user's answer, or the choice already made for an existing bank. null = ask the user first.
function gitMode(root, mode) {
  if (mode === 'commit' || mode === 'ignore') return mode;
  if (mode) throw new Error(`--git must be commit or ignore, not "${mode}"`);
  if (fs.existsSync(path.join(root, BANK))) return ignored(root) ? 'ignore' : 'commit';
  return null;
}

function askFirst(cmd) {
  console.error(`memory-bank: no ${BANK}/ yet, so ask the user first and wait for a clear yes to each:`);
  console.error(`  1. Create ${BANK}/ in this repo?`);
  console.error('  2. Commit it with the code, or keep it out of git (.gitignore, this machine only)?');
  console.error(`Then run: ${cmd} --git commit   or   ${cmd} --git ignore`);
  return 2;
}

// ---------- commands ----------

function init(root, mode, today) {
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
      text += `| D-001 | ${item} | The user's choice at setup | accepted | ${today} | | |\n`;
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
  let max = 0;
  for (const r of allRows(bank)) {
    const m = r.ID.match(ID);
    if (m && m[1] === prefix) max = Math.max(max, Number(m[2]));
  }
  console.log(`${prefix}-${String(max + 1).padStart(3, '0')}`);
  return 0;
}

function problems(root) {
  const { bank } = bankPaths(root);
  const out = [];
  if (!fs.existsSync(bank)) return [`${BANK}/ does not exist; ask the user before creating it (gandalf:memory)`];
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

function migrate(root, mode, untrack, today) {
  const docs = path.join(root, 'docs');
  if (!fs.existsSync(docs)) {
    console.log('memory-bank: no docs/ folder, nothing to migrate.');
    return 0;
  }
  const choice = gitMode(root, mode);
  if (!choice) return askFirst('migrate');
  if (choice === 'commit' && ignored(root)) return init(root, choice, today); // refuses with the reason, moves nothing
  const plan = [];
  const skipped = [];
  const consider = (rel) => (fs.existsSync(path.join(root, BANK, rel)) ? skipped : plan).push(rel);
  for (const d of LEGACY) {
    const src = path.join(docs, d);
    if (!fs.existsSync(src)) continue;
    for (const f of files(src)) if (path.basename(f) !== '.gitkeep') consider(toPosix(path.relative(docs, f)));
  }
  if (fs.existsSync(path.join(docs, 'standards.md'))) consider('standards.md');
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
    if (cmd === 'migrate') return migrate(root, opt('--git'), rest.includes('--untrack'), today);
  } catch (e) {
    console.error(`memory-bank: ${e.message}`);
    return 2;
  }
  console.error('Usage: node memory-bank.js <init|next D|T|P|archive|check|migrate> [--dir <repo>] [--git commit|ignore] [--untrack] [--days 14] [--today YYYY-MM-DD]');
  return 2;
}

module.exports = { parseTable, renderTable, rewriteLinks, main, COLUMNS, TABLES };

if (require.main === module) process.exit(main(process.argv.slice(2)));
