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

// The Gandalf 0.1 block, which pointed agents at docs/. It marks docs/ as Gandalf's.
const OLD_BLOCK = '# Project\n\n## Gandalf workflow\n\n- Standards: `docs/standards.md`\n- Specs: `docs/specs/` · ADRs: `docs/adr/`\n\n## Other\n';

function legacyRepo() {
  const dir = tmp();
  write(dir, {
    'CLAUDE.md': OLD_BLOCK,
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

test('memory-bank: migrate leaves a docs/ Gandalf did not make where it is', () => {
  const dir = tmp();
  write(dir, {
    'docs/adr/0001-use-postgres.md': '# Use Postgres\n',
    'docs/specs/api.md': '# API\n',
    'AGENTS.md': '# Agents\n\nADRs live in `docs/adr/`.\n',
  });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'team docs');
  const r = run(dir, 'migrate', '--git', 'commit');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /doesn't look like Gandalf made it.*Nothing was moved.*--other-docs/s);
  assert.ok(exists(dir, 'docs/adr/0001-use-postgres.md') && !exists(dir, 'memory-bank'), 'nothing moved, no bank');
  assert.strictEqual(git(dir, 'status', '--porcelain'), '');

  const ok = run(dir, 'migrate', '--git', 'commit', '--other-docs');
  assert.strictEqual(ok.status, 0, ok.out);
  assert.ok(exists(dir, 'memory-bank/adr/0001-use-postgres.md'), 'moves once the user asked for it');
});

test("memory-bank: docs/standards.md from Gandalf's template marks docs/ as Gandalf's", () => {
  const dir = tmp();
  write(dir, {
    'docs/standards.md': fs.readFileSync(path.join(__dirname, '..', 'skills', 'setup-project', 'standards-template.md'), 'utf8'),
    'docs/plans/p.md': '# Plan\n',
  });
  const r = run(dir, 'migrate', '--git', 'commit');
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(exists(dir, 'memory-bank/plans/p.md') && exists(dir, 'memory-bank/standards.md'));
});

test('memory-bank: migrate with nothing of Gandalf in docs/ creates nothing', () => {
  const dir = tmp();
  write(dir, { 'docs/product/guide.md': '# Guide\n' });
  const r = run(dir, 'migrate', '--git', 'commit');
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /nothing to migrate/);
  assert.ok(!exists(dir, 'memory-bank'));
});

// ---------- adopting another tool's memory bank ----------

const CLINE = {
  'memory-bank/projectbrief.md': '# Project brief\n\nA billing service.\n',
  'memory-bank/productContext.md': '# Product context\n',
  'memory-bank/activeContext.md': '# Active context\n\nWorking on invoices.\n',
  'memory-bank/systemPatterns.md': '# System patterns\n\nHexagonal.\n',
  'memory-bank/techContext.md': '# Tech\n\nJava 25.\n',
  'memory-bank/progress.md': '# Progress\n\n- [x] login\n- [ ] invoices\n',
  'memory-bank/creative/idea.md': '# Idea\n',
};
const SURVEY = require(SCRIPT).survey;

function clineRepo(extra = {}, { commit = true } = {}) {
  const dir = tmp();
  write(dir, { ...CLINE, ...extra });
  if (commit) {
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'cline bank');
  }
  return dir;
}

// Every file under dir with its bytes, so a test can prove nothing changed or went missing.
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === '.git') continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else out[path.relative(dir, full).split(path.sep).join('/')] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(dir);
  return out;
}

test('memory-bank: survey tells Gandalf, another tool and a mix apart', () => {
  const dir = tmp(false);
  assert.strictEqual(SURVEY(dir).state, 'none');
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  write(dir, { 'memory-bank/.gitkeep': '' });
  assert.strictEqual(SURVEY(dir).state, 'empty');
  write(dir, { 'memory-bank/activeContext.md': '# A\n', 'memory-bank/notes.md': '# N\n' });
  assert.deepStrictEqual(SURVEY(dir), { state: 'foreign', other: ['activeContext.md', 'notes.md'], clashes: [], style: true });

  const ours = tmp(false);
  run(ours, 'init', '--git', 'commit');
  write(ours, { 'memory-bank/glossary.md': '# Words\n' });
  assert.strictEqual(SURVEY(ours).state, 'gandalf', "a file the user added to Gandalf's bank stays theirs");
  write(ours, { 'memory-bank/progress.md': '# P\n' });
  assert.deepStrictEqual(SURVEY(ours), { state: 'mixed', other: ['progress.md'], clashes: [], style: true });

  const clash = tmp(false);
  write(clash, { 'memory-bank/decisions.md': '# Our decisions\n\n- Postgres\n' });
  assert.deepStrictEqual(SURVEY(clash).clashes, ['decisions.md']);
  assert.strictEqual(SURVEY(clash).state, 'foreign');
});

test("memory-bank: Gandalf never writes into another tool's bank without the user's pick", () => {
  const dir = clineRepo({ 'CLAUDE.md': OLD_BLOCK, 'docs/specs/a.md': '# A\n' });
  const before = snapshot(dir);
  for (const args of [['init', '--git', 'commit'], ['next', 'D'], ['archive'], ['migrate', '--git', 'commit'], ['adopt']]) {
    const r = run(dir, ...args, '--today', '2026-12-02');
    assert.strictEqual(r.status, 2, `${args[0]}: ${r.out}`);
    if (args[0] !== 'adopt') assert.match(r.out, /made by another tool.*run adopt/is, args[0]);
  }
  const check = run(dir, 'check');
  assert.strictEqual(check.status, 1);
  assert.match(check.out, /made by another tool.*run adopt/);
  assert.deepStrictEqual(snapshot(dir), before, 'not a byte changed');
  assert.strictEqual(git(dir, 'status', '--porcelain'), '');
});

test('memory-bank: the adopt card is short, plain and recommends switching when nothing uses the old files', () => {
  const dir = clineRepo();
  const r = run(dir, 'adopt', '--today', '2026-12-02');
  assert.strictEqual(r.status, 2, r.out);
  const card = r.out.split('\nmemory-bank:')[0];
  assert.match(card, /found a memory bank from another tool \(Cline style\): 7 files/);
  assert.match(card, /\*\*Recommended: Switch to Gandalf\.\*\* Nothing in this repo is set up to use these files/);
  assert.match(card, /move to `memory-bank\/archive\/before-gandalf-2026-12-02\/`, unchanged/);
  assert.match(card, /It stays in git, like today\./);
  assert.match(card, /- \*\*Keep both:\*\*/);
  assert.match(card, /- \*\*Not now:\*\* nothing changes\./);
  assert.match(card, /last changed today\. If a teammate still updates them/);
  assert.match(r.out, /adopt switch\n.*adopt keep-both\n.*Not now.*run nothing/s, 'the agent gets the command for each pick');
});

test('memory-bank: every adopt card stays easy to read', () => {
  const cases = [
    clineRepo(),
    clineRepo({ '.clinerules': 'Always read memory-bank/activeContext.md first.\n' }),
    clineRepo({ 'memory-bank/decisions.md': '# Decisions\n\n- Postgres\n' }),
    clineRepo({}, { commit: false }),
  ];
  const mixed = tmp();
  run(mixed, 'init', '--git', 'commit');
  write(mixed, { 'memory-bank/activeContext.md': '# A\n' });
  cases.push(mixed);
  for (const dir of cases) {
    const card = run(dir, 'adopt', '--today', '2026-12-02').out.split('\nmemory-bank:')[0];
    const words = card.split(/\s+/).filter(Boolean).length;
    const recommended = card.split('**Other choice')[0].split('\n').filter((l) => l.startsWith('- ')).length;
    assert.ok(words <= 140, `at most 140 words (has ${words}):\n${card}`);
    assert.ok(recommended >= 2 && recommended <= 5, `2 to 5 bullets for the recommendation (has ${recommended}):\n${card}`);
    assert.ok(card.split('\n').every((l) => l.length <= 140), `short lines:\n${card}`);
    assert.doesNotMatch(card, /--|untrack|gitignore|migrat|superpowers|\bD-0|survey|foreign/i, `no flags or jargon:\n${card}`);
    assert.match(card, /Which one\?\s*$/);
  }
});

test('memory-bank: adopt recommends keeping both while another tool is still set up to use the files', () => {
  const dir = clineRepo({ '.clinerules': 'Always read memory-bank/activeContext.md first.\n' });
  const card = run(dir, 'adopt', '--today', '2026-12-02').out;
  assert.match(card, /\*\*Recommended: Keep both\.\*\* Cline is still set up to use these files \(`\.clinerules`\)/);
  assert.match(card, /- \*\*Switch to Gandalf:\*\* .* Cline would stop finding them\./);

  const agents = clineRepo({ 'AGENTS.md': '# Agents\n\nRead activeContext.md before each task.\n' });
  assert.match(run(agents, 'adopt').out, /Recommended: Keep both\.\*\* Your `AGENTS\.md` still tells agents to use these files/);

  const gandalfOnly = clineRepo({ 'AGENTS.md': '# Agents\n\n## Gandalf workflow\n\n- Project memory: `memory-bank/`\n' });
  assert.match(run(gandalfOnly, 'adopt').out, /Recommended: Switch to Gandalf/, "Gandalf's own block doesn't count");
});

test('memory-bank: adopt switch archives every original unchanged, with git history, then lays out Gandalf', () => {
  const dir = clineRepo({ '.clinerules': 'Always read memory-bank/activeContext.md first.\n' });
  const before = snapshot(dir);
  const r = run(dir, 'adopt', 'switch', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  const arch = 'memory-bank/archive/before-gandalf-2026-12-02';
  const after = snapshot(dir);
  for (const [f, text] of Object.entries(before)) {
    if (!f.startsWith('memory-bank/')) continue;
    assert.strictEqual(after[f.replace('memory-bank', arch)], text, `${f} kept byte for byte`);
    assert.ok(!(f in after), `${f} left the top level`);
  }
  assert.ok(!exists(dir, 'memory-bank/creative'), 'emptied folders are tidied');
  const status = git(dir, 'status', '--porcelain');
  assert.match(status, /R {2}memory-bank\/activeContext\.md -> memory-bank\/archive\/before-gandalf-2026-12-02\/activeContext\.md/, 'git mv keeps history');
  for (const f of ['README.md', 'now.md', 'decisions.md', 'todo.md', 'patches.md', 'done.md']) assert.ok(exists(dir, `memory-bank/${f}`), f);
  const decisions = read(dir, 'memory-bank/decisions.md');
  assert.match(decisions, /\| D-001 \| Memory bank is committed with the code \| Kept as it was when Gandalf adopted the bank \|/);
  assert.match(decisions, /\| D-002 \| Switched the earlier memory bank to Gandalf's layout.*\| \[originals\]\(archive\/before-gandalf-2026-12-02\/\) \|/);
  assert.match(r.out, /activeContext\.md -> `now\.md`/, 'tells the agent where each file goes');
  assert.match(r.out, /projectbrief\.md -> .*AGENTS\.md/);
  assert.match(r.out, /\.clinerules:1:Always read memory-bank\/activeContext\.md/, 'lists old paths to fix');
  assert.strictEqual(read(dir, '.clinerules'), before['.clinerules'], 'never edits the other tool\'s setup');
  assert.strictEqual(run(dir, 'check').status, 0);
  assert.match(run(dir, 'adopt').out, /already Gandalf's/);
});

test('memory-bank: adopt switch never overwrites an earlier archive', () => {
  const dir = tmp();
  run(dir, 'init', '--git', 'commit');
  write(dir, {
    'memory-bank/archive/before-gandalf-2026-12-02/activeContext.md': '# first\n',
    'memory-bank/activeContext.md': '# second\n',
  });
  const r = run(dir, 'adopt', 'switch', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  assert.strictEqual(read(dir, 'memory-bank/archive/before-gandalf-2026-12-02/activeContext.md'), '# first\n');
  assert.strictEqual(read(dir, 'memory-bank/archive/before-gandalf-2026-12-02-2/activeContext.md'), '# second\n');
  assert.strictEqual(run(dir, 'check').status, 0);
});

test("memory-bank: adopt keep-both adds Gandalf's files and leaves the other tool's alone", () => {
  const dir = clineRepo();
  const before = snapshot(dir);
  const r = run(dir, 'adopt', 'keep-both', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  const after = snapshot(dir);
  for (const [f, text] of Object.entries(before)) assert.strictEqual(after[f], text, `${f} untouched`);
  assert.ok(exists(dir, 'memory-bank/now.md') && exists(dir, 'memory-bank/todo.md'));
  assert.match(read(dir, 'memory-bank/decisions.md'), /D-002 \| Kept the other tool's memory bank files next to Gandalf's/);
  assert.strictEqual(SURVEY(dir).state, 'mixed');
  assert.strictEqual(run(dir, 'check').status, 0);
  assert.strictEqual(run(dir, 'adopt', 'keep-both').status, 0);
  assert.strictEqual((read(dir, 'memory-bank/decisions.md').match(/Kept the other tool's/g) || []).length, 1, 'recorded once');
});

test("memory-bank: keep-both is refused when the other tool's files use Gandalf's table names", () => {
  const dir = clineRepo({ 'memory-bank/decisions.md': '# Decisions\n\n- Postgres\n' });
  const before = snapshot(dir);
  const card = run(dir, 'adopt').out;
  assert.match(card, /Recommended: Switch to Gandalf\.\*\* Your `decisions\.md` is in another format/);
  assert.doesNotMatch(card, /Keep both/);
  const r = run(dir, 'adopt', 'keep-both');
  assert.strictEqual(r.status, 2);
  assert.match(r.out, /keep-both can't work here: decisions\.md uses/);
  assert.deepStrictEqual(snapshot(dir), before);
  const ok = run(dir, 'adopt', 'switch', '--today', '2026-12-02');
  assert.strictEqual(ok.status, 0, ok.out);
  assert.strictEqual(read(dir, 'memory-bank/archive/before-gandalf-2026-12-02/decisions.md'), '# Decisions\n\n- Postgres\n');
  assert.strictEqual(run(dir, 'check').status, 0);
});

test('memory-bank: adopt keeps the git choice as it is, and asks when git has never seen the files', () => {
  const fresh = clineRepo({}, { commit: false });
  const before = snapshot(fresh);
  const card = run(fresh, 'adopt').out;
  assert.match(card, /\*\*Also:\*\* these files aren't in git yet\. Commit them with the code, or keep them on this machine only\?/);
  assert.match(card, /adopt switch --git commit\|ignore/);
  const asked = run(fresh, 'adopt', 'switch');
  assert.strictEqual(asked.status, 2);
  assert.match(asked.out, /Ask the user: commit them with the code/);
  assert.deepStrictEqual(snapshot(fresh), before, 'nothing changed while waiting');
  assert.strictEqual(run(fresh, 'adopt', 'switch', '--git', 'ignore', '--today', '2026-12-02').status, 0);
  assert.match(read(fresh, '.gitignore'), /^\/memory-bank\/$/m);
  assert.match(read(fresh, 'memory-bank/decisions.md'), /D-001 \| Memory bank stays out of git .* \| The user's choice at setup \|/);

  const committed = clineRepo();
  const r = run(committed, 'adopt', 'switch', '--git', 'ignore');
  assert.strictEqual(r.status, 2);
  assert.match(r.out, /is in git today, and adopting keeps it that way/);
  assert.ok(exists(committed, 'memory-bank/activeContext.md') && !exists(committed, '.gitignore'));

  const local = tmp();
  write(local, { ...CLINE, '.gitignore': '/memory-bank/\n' });
  assert.match(run(local, 'adopt').out, /It stays out of git, like today\./);
  assert.strictEqual(run(local, 'adopt', 'keep-both').status, 0);
  assert.strictEqual(read(local, '.gitignore'), '/memory-bank/\n', 'no second line');
});

test('memory-bank: adopt is a no-op where there is nothing to adopt', () => {
  const dir = tmp(false);
  const r = run(dir, 'adopt');
  assert.strictEqual(r.status, 0);
  assert.match(r.out, /nothing to adopt/);
  assert.ok(!exists(dir, 'memory-bank'));
  assert.strictEqual(run(dir, 'adopt', 'sideways').status, 0, 'nothing to act on, so no pick is needed');
  const ours = tmp(false);
  run(ours, 'init', '--git', 'commit');
  assert.match(run(ours, 'adopt', 'switch').out, /already Gandalf's/);
});

test('memory-bank: an empty memory-bank/ folder is no choice made for Gandalf', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  const r = run(dir, 'init');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /ask the user first/);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'memory-bank')), []);
});
