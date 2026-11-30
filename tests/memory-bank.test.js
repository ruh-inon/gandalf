'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, '..', 'skills', 'memory', 'memory-bank.js');
const { parseTable, renderTable } = require(SCRIPT);
const HEAD = '| ID | Item | Why | Status | Opened | Closed | Link |\n|---|---|---|---|---|---|---|\n';

function tmp(withGit = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gandalf-bank-'));
  if (withGit) {
    const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
    git('init', '-q');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'test');
    git('config', 'commit.gpgsign', 'false');
  }
  return dir;
}
function run(dir, ...args) {
  const r = spawnSync('node', [SCRIPT, ...args, '--dir', dir], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout + r.stderr };
}
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const exists = (dir, f) => fs.existsSync(path.join(dir, f));
function write(dir, files) {
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
}
const table = (title, rows) => `# ${title}\n\n${HEAD}${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}${rows.length ? '\n' : ''}`;
const git = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });

test('memory-bank: nothing is created until the user has chosen', () => {
  const dir = tmp();
  const r = run(dir, 'init');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /ask the user first/);
  assert.match(r.out, /Commit it with the code, or keep it out of git/);
  assert.ok(!exists(dir, 'memory-bank'), 'no bank without --git');
  assert.ok(!exists(dir, '.gitignore'));
  assert.strictEqual(run(dir, 'init', '--git', 'maybe').status, 2);
  assert.strictEqual(run(dir, 'next', 'D').status, 2, 'next refuses without a bank');
  assert.ok(!exists(dir, 'memory-bank'));
});

test('memory-bank: init --git commit lays out the bank once and records the choice', () => {
  const dir = tmp();
  const r = run(dir, 'init', '--git', 'commit', '--today', '2026-11-29');
  assert.strictEqual(r.status, 0, r.out);
  for (const f of ['README.md', 'now.md', 'decisions.md', 'todo.md', 'patches.md', 'done.md']) assert.ok(exists(dir, `memory-bank/${f}`), f);
  for (const d of ['specs', 'design', 'adr', 'plans', 'tickets', 'qa', 'runbooks', 'archive']) assert.ok(exists(dir, `memory-bank/${d}/.gitkeep`), d);
  assert.match(read(dir, 'memory-bank/decisions.md'), /\| D-001 \| Memory bank is committed with the code \| .* \| accepted \| 2026-11-29 \|/);
  assert.ok(!exists(dir, '.gitignore'), 'commit leaves .gitignore alone');
  fs.appendFileSync(path.join(dir, 'memory-bank/now.md'), 'Focus: importer\n');
  const again = run(dir, 'init');
  assert.strictEqual(again.status, 0, again.out);
  assert.match(again.out, /nothing created/);
  assert.match(read(dir, 'memory-bank/now.md'), /Focus: importer/, 'never overwrites');
  assert.strictEqual(run(dir, 'check').status, 0);
});

test('memory-bank: init --git ignore adds one .gitignore line and keeps the rest', () => {
  const dir = tmp();
  write(dir, { '.gitignore': 'node_modules/' });
  assert.strictEqual(run(dir, 'init', '--git', 'ignore').status, 0);
  assert.strictEqual(read(dir, '.gitignore'), 'node_modules/\n/memory-bank/\n');
  assert.match(read(dir, 'memory-bank/decisions.md'), /D-001 \| Memory bank stays out of git/);
  assert.strictEqual(git(dir, 'status', '--porcelain', '--untracked-files=all').trim(), '?? .gitignore', 'the bank itself is ignored');
  assert.strictEqual(run(dir, 'init', '--git', 'ignore').status, 0);
  assert.strictEqual(read(dir, '.gitignore'), 'node_modules/\n/memory-bank/\n', 'added once');
});

test('memory-bank: commit is refused when git already ignores the bank', () => {
  const dir = tmp();
  write(dir, { '.gitignore': 'memory-bank/\n' });
  const r = run(dir, 'init', '--git', 'commit');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /ignored by git here.*Nothing was created/s);
  assert.ok(!exists(dir, 'memory-bank'));
  assert.strictEqual(read(dir, '.gitignore'), 'memory-bank/\n', '.gitignore untouched');
});

test('memory-bank: next counts every table and the archive', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit');
  write(dir, {
    'memory-bank/todo.md': table('To do', [['T-002', 'Importer', '', 'open', '2026-11-01', '', '']]),
    'memory-bank/archive/2026-10.md': table('Archive 2026-10', [['T-007', 'Old', '', 'done', '2026-09-01', '2026-10-02', '']]),
  });
  const next = (p) => run(dir, 'next', p).out.trim();
  assert.strictEqual(next('D'), 'D-002');
  assert.strictEqual(next('T'), 'T-008');
  assert.strictEqual(next('P'), 'P-001');
  assert.strictEqual(run(dir, 'next', 'X').status, 2);
});

test('memory-bank: check names every broken row', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit');
  write(dir, {
    'memory-bank/todo.md': table('To do', [
      ['T-1x', 'Bad id', '', 'open', '2026-11-01', '', ''],
      ['P-003', 'Wrong table', '', 'open', '2026-11-01', '', ''],
      ['T-004', 'Bad status', '', 'wip', '2026-11-01', '', ''],
      ['T-005', 'Bad date', '', 'open', '01/11/2026', '', ''],
      ['T-006', '', '', 'open', '2026-11-01', '', ''],
      ['T-007', 'Missing doc', '', 'open', '2026-11-01', '', '[spec](specs/nope.md)'],
    ]),
    'memory-bank/patches.md': table('Patches', [['P-003', 'Dup', '', 'open', '2026-11-01', '', '']]),
  });
  const r = run(dir, 'check');
  assert.strictEqual(r.status, 1, r.out);
  for (const want of [/bad ID "T-1x"/, /P-003 belongs in a P- table/, /duplicate ID P-003/, /T-004 has status "wip"/, /T-005 Opened "01\/11\/2026"/, /T-006 has no Item/, /T-007 links to a missing file memory-bank\/specs\/nope\.md/]) {
    assert.match(r.out, want);
  }
  write(dir, { 'memory-bank/todo.md': '# To do\n\n| ID | Item |\n|---|---|\n' });
  assert.match(run(dir, 'check').out, /no table with columns/);
});

test('memory-bank: archive moves finished rows and their docs, and fixes links', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit', '--today', '2026-10-01');
  write(dir, {
    'memory-bank/standards.md': '# Standards\n',
    'memory-bank/specs/old.md': '# Old\nSee [standards](../standards.md) and [new](new.md).\n',
    'memory-bank/specs/new.md': '# New\nFollows [old](old.md).\n',
    'memory-bank/specs/shared.md': '# Shared\n',
    'memory-bank/adr/0001-db.md': '# ADR 1\n',
    'memory-bank/adr/0002-db.md': '# ADR 2\nReplaces [0001](0001-db.md).\n',
    'memory-bank/now.md': '# Now\nIn flight: [new](specs/new.md). Last: [old](specs/old.md).\n',
    'memory-bank/decisions.md': table('Decisions', [
      ['D-001', 'Memory bank is committed with the code', '', 'accepted', '2026-10-01', '', ''],
      ['D-002', 'Use SQLite', 'Superseded by D-003', 'superseded', '2026-10-01', '', '[ADR](adr/0001-db.md)'],
      ['D-003', 'Use Postgres', '', 'accepted', '2026-11-01', '', '[ADR](adr/0002-db.md)'],
    ]),
    'memory-bank/todo.md': table('To do', [
      ['T-001', 'Old feature', '', 'done', '2026-10-01', '2026-10-05', '[spec](specs/old.md) [s](specs/shared.md)'],
      ['T-002', 'New feature', '', 'open', '2026-11-01', '', '[spec](specs/new.md) [s](specs/shared.md)'],
      ['T-003', 'Just finished', '', 'done', '2026-11-20', '', ''],
      ['T-004', 'Cancelled', 'Out of scope', 'dropped', '2026-11-20', '2026-11-25', ''],
    ]),
  });
  const r = run(dir, 'archive', '--today', '2026-11-29');
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /3 row\(s\) to done, 2 row\(s\) and 2 doc\(s\) to archive/);

  const todo = parseTable(read(dir, 'memory-bank/todo.md'), 'todo').rows;
  assert.deepStrictEqual(todo.map((x) => x.ID), ['T-002']);
  const done = parseTable(read(dir, 'memory-bank/done.md'), 'done').rows;
  assert.deepStrictEqual(done.map((x) => [x.ID, x.Closed]), [['T-003', '2026-11-29'], ['T-004', '2026-11-25']], 'recent rows stay in done; a missing Closed is today');
  const decisions = parseTable(read(dir, 'memory-bank/decisions.md'), 'decisions').rows;
  assert.deepStrictEqual(decisions.map((x) => x.ID), ['D-001', 'D-003']);

  const archived = parseTable(read(dir, 'memory-bank/archive/2026-10.md'), 'archive').rows;
  assert.deepStrictEqual(archived.map((x) => x.ID).sort(), ['T-001']);
  assert.strictEqual(archived[0].Link, '[spec](specs/old.md) [s](../specs/shared.md)', 'moved doc links locally; staying doc links back up');
  const nov = parseTable(read(dir, 'memory-bank/archive/2026-11.md'), 'archive').rows;
  assert.deepStrictEqual(nov.map((x) => [x.ID, x.Link]), [['D-002', '[ADR](adr/0001-db.md)']], 'superseded decision leaves at once, closed today');

  assert.ok(exists(dir, 'memory-bank/archive/specs/old.md') && !exists(dir, 'memory-bank/specs/old.md'));
  assert.ok(exists(dir, 'memory-bank/archive/adr/0001-db.md') && !exists(dir, 'memory-bank/adr/0001-db.md'));
  assert.ok(exists(dir, 'memory-bank/specs/shared.md'), 'a doc a staying row links to stays');
  assert.ok(exists(dir, 'memory-bank/adr/0002-db.md'), 'accepted ADRs stay');
  assert.strictEqual(read(dir, 'memory-bank/archive/specs/old.md'), '# Old\nSee [standards](../../standards.md) and [new](../../specs/new.md).\n');
  assert.strictEqual(read(dir, 'memory-bank/specs/new.md'), '# New\nFollows [old](../archive/specs/old.md).\n');
  assert.strictEqual(read(dir, 'memory-bank/adr/0002-db.md'), '# ADR 2\nReplaces [0001](../archive/adr/0001-db.md).\n');
  assert.match(read(dir, 'memory-bank/now.md'), /\[new\]\(specs\/new\.md\)\. Last: \[old\]\(archive\/specs\/old\.md\)/);
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);

  const again = run(dir, 'archive', '--today', '2026-11-29');
  assert.match(again.out, /0 row\(s\) to done, 0 row\(s\) and 0 doc\(s\) to archive/, 'running twice changes nothing');
});

test('memory-bank: archive refuses to move anything while a table is broken', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit');
  const broken = table('To do', [['T-001', 'Finished', '', 'done', '2026-01-01', '2026-01-02', ''], ['T-001', 'Dup', '', 'open', '2026-01-01', '', '']]);
  write(dir, { 'memory-bank/todo.md': broken });
  const r = run(dir, 'archive', '--today', '2026-11-29');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /nothing was moved/);
  assert.strictEqual(read(dir, 'memory-bank/todo.md'), broken);
});

function legacyRepo() {
  const dir = tmp();
  write(dir, {
    'docs/standards.md': '# Standards\n',
    'docs/specs/a.md': '# A\nSee [standards](../standards.md).\n',
    'docs/adr/0001-x.md': '# ADR\n',
    'docs/product/guide.md': '# Product guide\n',
    'README.md': 'Spec: docs/specs/a.md\n',
  });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'init');
  return dir;
}

test('memory-bank: migrate asks first, then git-moves only Gandalf docs', () => {
  const dir = legacyRepo();
  assert.strictEqual(run(dir, 'migrate').status, 2);
  assert.ok(exists(dir, 'docs/specs/a.md') && !exists(dir, 'memory-bank'), 'nothing moved without --git');

  const r = run(dir, 'migrate', '--git', 'commit');
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /README\.md:1:Spec: docs\/specs\/a\.md/, 'lists old paths to fix');
  const status = git(dir, 'status', '--porcelain');
  for (const f of ['specs/a.md', 'adr/0001-x.md', 'standards.md']) assert.match(status, new RegExp(`R  docs/${f.replace('.', '\\.')} -> memory-bank/${f.replace('.', '\\.')}`));
  assert.ok(exists(dir, 'docs/product/guide.md'), 'product docs stay');
  assert.strictEqual(read(dir, 'memory-bank/specs/a.md'), '# A\nSee [standards](../standards.md).\n', 'relative links still resolve');
  assert.ok(!exists(dir, 'memory-bank/specs/.gitkeep'), 'no .gitkeep where files arrived');
});

test('memory-bank: migrating tracked docs into an ignored bank needs a second yes', () => {
  const dir = legacyRepo();
  const r = run(dir, 'migrate', '--git', 'ignore');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /3 of these docs are in git.*takes them out of the repo/s);
  assert.ok(exists(dir, 'docs/specs/a.md') && !exists(dir, 'memory-bank') && !exists(dir, '.gitignore'), 'nothing changed');

  const ok = run(dir, 'migrate', '--git', 'ignore', '--untrack');
  assert.strictEqual(ok.status, 0, ok.out);
  assert.ok(exists(dir, 'memory-bank/specs/a.md'));
  assert.match(read(dir, '.gitignore'), /^\/memory-bank\/$/m);
  const status = git(dir, 'status', '--porcelain');
  assert.match(status, / D docs\/specs\/a\.md/, 'left unstaged, so the user decides the commit');
  assert.doesNotMatch(status, /memory-bank/);
});

test('memory-bank: tables round-trip, escaped pipes included', () => {
  const text = `# T\n\nintro\n\n${HEAD}| T-001 | a \\| b | why | open | 2026-11-01 | | |\n\nafter\n`;
  const t = parseTable(text, 'x');
  assert.strictEqual(t.rows[0].Item, 'a \\| b');
  assert.strictEqual(renderTable(t), text);
});
