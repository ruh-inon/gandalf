'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, '..', 'skills', 'memory', 'memory-bank.js');
const MB = require(SCRIPT);
const { parseTable, renderTable } = require(path.join(__dirname, '..', 'skills', 'memory', 'memory-bank-upgrade.js'));
const HEAD = '| ID | Item | Why | Status | Opened | Closed | Link |\n|---|---|---|---|---|---|---|\n';
// Tests pin who "you" are, so now files have a known name on every machine.
const ENV = { ...process.env, GANDALF_USER: 'tester' };

function tmp(withGit = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gandalf-bank-'));
  if (withGit) {
    const g = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
    g('init', '-q');
    g('config', 'user.email', 'test@example.com');
    g('config', 'user.name', 'test');
    g('config', 'commit.gpgsign', 'false');
  }
  return dir;
}
function run(dir, ...args) {
  const env = args[0] && typeof args[0] === 'object' ? { ...ENV, ...args.shift() } : ENV;
  const r = spawnSync('node', [SCRIPT, ...args, '--dir', dir], { encoding: 'utf8', env });
  return { status: r.status, out: r.stdout + r.stderr, stdout: r.stdout };
}
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const exists = (dir, f) => fs.existsSync(path.join(dir, f));
const ls = (dir, f) => (exists(dir, f) ? fs.readdirSync(path.join(dir, f)).filter((n) => n !== '.gitkeep').sort() : []);
function write(dir, files) {
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
}
const table = (title, rows) => `# ${title}\n\n${HEAD}${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}${rows.length ? '\n' : ''}`;
const git = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
const at = (date) => ({ ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
function commit(dir, msg, date) {
  execFileSync('git', ['add', '-A'], { cwd: dir });
  execFileSync('git', ['commit', '-qm', msg], { cwd: dir, env: date ? at(date) : process.env });
}
const item = (meta, body = '') => `---\n${Object.entries(meta).map(([k, v]) => `${k}:${v ? ` ${v}` : ''}`).join('\n')}\n---\n\n${body}`;
const meta = (dir, f) => MB.parseItem(read(dir, f)).meta;
// The Gandalf 0.1 block, which pointed agents at docs/. It marks docs/ as Gandalf's.
const OLD_BLOCK = '# Project\n\n## Gandalf workflow\n\n- Standards: `docs/standards.md`\n- Specs: `docs/specs/` · ADRs: `docs/adr/`\n\n## Other\n';

// ---------- creating the bank ----------

test('memory-bank: nothing is created until the user has chosen', () => {
  const dir = tmp();
  const r = run(dir, 'init');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /ask the user first/);
  assert.match(r.out, /Commit it with the code, or keep it out of git/);
  assert.ok(!exists(dir, 'memory-bank'), 'no bank without --git');
  assert.ok(!exists(dir, '.gitignore'));
  assert.strictEqual(run(dir, 'init', '--git', 'maybe').status, 2);
  for (const args of [['new', 'decision', 'Use Postgres'], ['now'], ['index'], ['archive']]) assert.strictEqual(run(dir, ...args).status, 2, `${args[0]} refuses without a bank`);
  assert.ok(!exists(dir, 'memory-bank'));
});

test('memory-bank: init --git commit lays out the bank for a team, once, and records the choice', () => {
  const dir = tmp();
  const r = run(dir, 'init', '--git', 'commit', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  for (const f of ['README.md', 'focus.md', 'now/tester.md']) assert.ok(exists(dir, `memory-bank/${f}`), f);
  for (const d of ['todo', 'patches', 'specs', 'design', 'adr', 'plans', 'qa', 'runbooks', 'postmortems', 'archive']) assert.ok(exists(dir, `memory-bank/${d}/.gitkeep`), d);
  for (const old of ['now.md', 'decisions.md', 'todo.md', 'patches.md', 'done.md', 'tickets']) assert.ok(!exists(dir, `memory-bank/${old}`), `no ${old} any more`);
  assert.deepStrictEqual(ls(dir, 'memory-bank/decisions'), ['2026-12-02-memory-bank-is-committed-with-the-code.md']);
  assert.ok(!exists(dir, 'memory-bank/decisions/.gitkeep'), 'no .gitkeep where a file arrived');
  assert.deepStrictEqual(meta(dir, 'memory-bank/decisions/2026-12-02-memory-bank-is-committed-with-the-code.md'), { title: 'Memory bank is committed with the code', status: 'accepted', opened: '2026-12-02', closed: '', owner: '' });
  assert.strictEqual(read(dir, '.gitignore'), '/memory-bank/local/\n/memory-bank/index.md\n', 'personal notes and the index stay out of git');
  assert.strictEqual(read(dir, '.gitattributes'), 'memory-bank/now/*.md merge=union\n');
  assert.match(r.out, /added \/memory-bank\/local\/ to \.gitignore/, 'says what it changed');

  fs.appendFileSync(path.join(dir, 'memory-bank/now/tester.md'), 'Importer\n');
  const again = run(dir, 'init');
  assert.strictEqual(again.status, 0, again.out);
  assert.match(again.out, /nothing created/);
  assert.match(read(dir, 'memory-bank/now/tester.md'), /Importer/, 'never overwrites');
  assert.strictEqual(read(dir, '.gitignore'), '/memory-bank/local/\n/memory-bank/index.md\n', 'added once');
  assert.strictEqual(ls(dir, 'memory-bank/decisions').length, 1, 'the choice is recorded once');
  const c = run(dir, 'check');
  assert.strictEqual(c.status, 0, c.out);
  assert.doesNotMatch(c.out, /warning/);
});

test('memory-bank: init --git ignore adds one .gitignore line and keeps the rest', () => {
  const dir = tmp();
  write(dir, { '.gitignore': 'node_modules/' });
  assert.strictEqual(run(dir, 'init', '--git', 'ignore').status, 0);
  assert.strictEqual(read(dir, '.gitignore'), 'node_modules/\n/memory-bank/\n');
  assert.ok(!exists(dir, '.gitattributes'), 'nothing to merge in an ignored bank');
  assert.match(read(dir, `memory-bank/decisions/${ls(dir, 'memory-bank/decisions')[0]}`), /title: Memory bank stays out of git/);
  assert.strictEqual(git(dir, 'status', '--porcelain', '--untracked-files=all').trim(), '?? .gitignore', 'the bank itself is ignored');
  assert.strictEqual(run(dir, 'init', '--git', 'ignore').status, 0);
  assert.strictEqual(read(dir, '.gitignore'), 'node_modules/\n/memory-bank/\n', 'added once');
  assert.strictEqual(run(dir, 'check').status, 0);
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

test('memory-bank: an empty memory-bank/ folder is no choice made for Gandalf', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  const r = run(dir, 'init');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /ask the user first/);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'memory-bank')), []);
});

// ---------- items ----------

test('memory-bank: new writes one file per item, named by date and title, never reusing a name', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit', '--today', '2026-12-01');
  write(dir, { 'memory-bank/specs/retry.md': '# Retry\n' });
  const r = run(dir, 'new', 'todo', 'Retry failed payments!', '--why', 'Customers churn', '--link', 'specs/retry.md', '--link', 'https://example.com/issue/7', '--owner', 'alice', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  assert.strictEqual(r.stdout.trim(), 'memory-bank/todo/2026-12-02-retry-failed-payments.md');
  assert.strictEqual(read(dir, 'memory-bank/todo/2026-12-02-retry-failed-payments.md'), item(
    { title: 'Retry failed payments!', status: 'open', opened: '2026-12-02', closed: '', owner: 'alice' },
    'Why: Customers churn\n\nLinks: [specs/retry.md](../specs/retry.md) <https://example.com/issue/7>\n',
  ));
  assert.strictEqual(run(dir, 'new', 'todo', 'Retry failed payments', '--today', '2026-12-02').stdout.trim(), 'memory-bank/todo/2026-12-02-retry-failed-payments-2.md', 'a taken name gets -2');
  assert.strictEqual(run(dir, 'new', 'patch', 'Fix', 'the', 'login', '--status', 'doing', '--today', '2026-12-02').stdout.trim(), 'memory-bank/patches/2026-12-02-fix-the-login.md', 'words join into the title');
  assert.strictEqual(meta(dir, 'memory-bank/patches/2026-12-02-fix-the-login.md').status, 'doing');
  assert.strictEqual(run(dir, 'new', 'decision', 'Use Postgres', '--status', 'proposed', '--today', '2026-12-02').status, 0);
  assert.strictEqual(run(dir, 'new', 'todo', 'X', '--status', 'accepted').status, 2, 'a to-do is never accepted');
  assert.strictEqual(run(dir, 'new', 'ticket', 'X').status, 2, 'only decision, todo and patch');
  assert.strictEqual(run(dir, 'new', 'todo').status, 2, 'needs a title');
  const c = run(dir, 'check');
  assert.strictEqual(c.status, 0, c.out);
});

test('memory-bank: now gives each person their own file, named without their email', () => {
  const dir = tmp();
  run(dir, 'init', '--git', 'commit');
  assert.strictEqual(run(dir, 'now').stdout.trim(), 'memory-bank/now/tester.md');
  assert.strictEqual(run(dir, { GANDALF_USER: '' }, 'now').stdout.trim(), 'memory-bank/now/test.md', "git's user.name when GANDALF_USER is unset");
  assert.strictEqual(run(dir, 'now', '--user', 'Zoë Ödegaard').stdout.trim(), 'memory-bank/now/zoe-odegaard.md');
  assert.match(read(dir, 'memory-bank/now/zoe-odegaard.md'), /^# Now: zoe-odegaard\n/);
  assert.ok(!fs.readdirSync(path.join(dir, 'memory-bank/now')).some((n) => n.includes('@')));
  // Names with no Latin letters each get their own stable file, never one shared now/me.md.
  const a = run(dir, 'now', '--user', 'রুহুল আজম').stdout.trim();
  const b = run(dir, 'now', '--user', '王伟').stdout.trim();
  assert.match(a, /^memory-bank\/now\/me-[0-9a-f]{8}\.md$/);
  assert.match(b, /^memory-bank\/now\/me-[0-9a-f]{8}\.md$/);
  assert.notStrictEqual(a, b);
  assert.strictEqual(run(dir, 'now', '--user', 'রুহুল আজম').stdout.trim(), a, 'the same name gets the same file next time');
});

test('memory-bank: two people on two branches add items and notes, and git merges them without a conflict', () => {
  const dir = tmp();
  run(dir, 'init', '--git', 'commit', '--today', '2026-12-01');
  run(dir, 'new', 'todo', 'Importer', '--today', '2026-12-01');
  commit(dir, 'bank');
  const base = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD').trim();
  const work = (branch, who, steps) => {
    git(dir, 'checkout', '-qb', branch, base);
    const user = { GANDALF_USER: who };
    run(dir, user, 'now');
    fs.appendFileSync(path.join(dir, `memory-bank/now/${who}.md`), `- ${branch} work\n`);
    for (const s of steps) run(dir, user, ...s, '--today', '2026-12-02');
    commit(dir, branch);
  };
  work('alice', 'alice', [['new', 'todo', 'Importer UI'], ['new', 'decision', 'Use Postgres']]);
  // Alice also closes the shared to-do in place: one line changes.
  const shared = 'memory-bank/todo/2026-12-01-importer.md';
  write(dir, { [shared]: read(dir, shared).replace('status: open', 'status: done') });
  commit(dir, 'alice closes importer');
  work('bob', 'bob', [['new', 'todo', 'Payments retry'], ['new', 'patch', 'Fix login'], ['new', 'decision', 'Use Kafka']]);
  git(dir, 'checkout', '-q', 'alice');
  git(dir, 'merge', '-q', '--no-edit', 'bob'); // throws on a conflict
  assert.deepStrictEqual(ls(dir, 'memory-bank/todo'), ['2026-12-01-importer.md', '2026-12-02-importer-ui.md', '2026-12-02-payments-retry.md']);
  assert.deepStrictEqual(ls(dir, 'memory-bank/now'), ['alice.md', 'bob.md', 'tester.md']);
  assert.strictEqual(meta(dir, shared).status, 'done');
  assert.strictEqual(run(dir, 'check').status, 0);
});

test("memory-bank: one person's now file edited on two branches merges by union, and check asks to tidy it", () => {
  const dir = tmp();
  run(dir, 'init', '--git', 'commit');
  commit(dir, 'bank');
  const base = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD').trim();
  const mine = 'memory-bank/now/tester.md';
  for (const b of ['one', 'two']) {
    git(dir, 'checkout', '-qb', b, base);
    write(dir, { [mine]: read(dir, mine).replace('## In flight\n', `## In flight\n\n- ${b}\n`) });
    commit(dir, b);
  }
  git(dir, 'merge', '-q', '--no-edit', 'one');
  assert.match(read(dir, mine), /- one/);
  assert.match(read(dir, mine), /- two/);
  assert.doesNotMatch(read(dir, mine), /<<<<<<<|>>>>>>>/);
  write(dir, { [mine]: `${read(dir, mine)}\n## Next\n` });
  const c = run(dir, 'check');
  assert.strictEqual(c.status, 0, 'a warning, not a failure');
  assert.match(c.out, /warning: memory-bank\/now\/tester\.md: "## Next" appears twice.*tidy it/);
});

test('memory-bank: check names every broken item', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit', '--today', '2026-12-01');
  write(dir, {
    'memory-bank/todo/2026-12-02-ok.md': item({ title: 'Fine', status: 'open', opened: '2026-12-02', closed: '', owner: '' }),
    'memory-bank/todo/importer.md': item({ title: 'Bad name', status: 'open', opened: '2026-12-02' }),
    'memory-bank/todo/2026-12-02-no-front.md': '# Just text\n',
    'memory-bank/todo/2026-12-02-status.md': item({ title: 'Bad status', status: 'wip', opened: '2026-12-02' }),
    'memory-bank/todo/2026-12-02-date.md': item({ title: 'Bad date', status: 'open', opened: '01/12/2026' }),
    'memory-bank/todo/2026-12-02-untitled.md': item({ title: '', status: 'open', opened: '2026-12-02' }),
    'memory-bank/patches/2026-12-02-link.md': item({ title: 'Missing doc', status: 'open', opened: '2026-12-02' }, 'Links: [spec](../specs/nope.md)\n'),
    'memory-bank/decisions/2026-12-02-done.md': item({ title: 'Wrong status', status: 'done', opened: '2026-12-02' }),
  });
  const r = run(dir, 'check');
  assert.strictEqual(r.status, 1, r.out);
  for (const want of [
    /todo\/importer\.md: name it YYYY-MM-DD-<slug>\.md/,
    /2026-12-02-no-front\.md: no front matter/,
    /2026-12-02-status\.md: status "wip" \(use open, doing, blocked, done, dropped\)/,
    /2026-12-02-date\.md: opened "01\/12\/2026" is not YYYY-MM-DD/,
    /2026-12-02-untitled\.md: no title/,
    /2026-12-02-link\.md: links to a missing file memory-bank\/specs\/nope\.md/,
    /decisions\/2026-12-02-done\.md: status "done" \(use proposed, accepted, superseded\)/,
  ]) assert.match(r.out, want);
  assert.doesNotMatch(r.out, /2026-12-02-ok\.md/);
});

test('memory-bank: check keeps a committed bank safe to share', () => {
  const dir = tmp();
  run(dir, 'init', '--git', 'commit');
  write(dir, {
    'memory-bank/specs/keys.md': `# Keys\nAWS: AKIA${'ABCDEFGH'.repeat(2)}\n`,
    'memory-bank/qa/report.md': '# Report\nReported by jane.doe@acme.io, card 4111 1111 1111 1111. Docs: help@example.com\n',
    'memory-bank/local/scratch.md': `token ghp_${'aB3dE5'.repeat(6)}\n`,
  });
  const r = run(dir, 'check');
  assert.strictEqual(r.status, 1, r.out);
  assert.match(r.out, /memory-bank\/specs\/keys\.md: looks like it holds a secret or private key/);
  assert.match(r.out, /warning: memory-bank\/qa\/report\.md: holds an email address and a card number/);
  assert.doesNotMatch(r.out, /local\/scratch/, 'local/ is personal and ignored');
  fs.rmSync(path.join(dir, 'memory-bank/specs/keys.md'));

  write(dir, { '.gitignore': '', '.gitattributes': '' });
  run(dir, 'index');
  git(dir, 'add', '-f', 'memory-bank/index.md');
  const lax = run(dir, 'check');
  assert.strictEqual(lax.status, 1);
  assert.match(lax.out, /index\.md is generated but tracked by git/);
  assert.match(lax.out, /local\/ isn't ignored by git, so personal notes could be committed/);
  assert.match(lax.out, /warning: \.gitattributes doesn't mark memory-bank\/now\/\*\.md merge=union/);
  git(dir, 'rm', '-q', '--cached', 'memory-bank/index.md');
  assert.strictEqual(run(dir, 'init').status, 0, 'init puts the guardrails back');
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);
});

test('memory-bank: check fails a flow preview that reaches the network, and passes one that works offline', () => {
  // Only files named as previews (<doc>.preview.html) are checked, so a team's other HTML in the bank never starts failing.
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit', '--today', '2026-12-14');
  const offline = [
    '<!doctype html><html><head><style>body{font:14px sans-serif} .s{background:url(data:image/png;base64,AAAA)}</style></head><body>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><rect width="10" height="10"/></svg>',
    '<a href="#step-2">Next (AC-2)</a> <img src="data:image/png;base64,AAAA" alt="">',
    '<script>const data = // sample rows, placeholders only',
    '  [{ email: "ana@example.com", token: "<token>" }];',
    'const url = "#done";</script>',
    '</body></html>',
  ].join('\n');
  const remote = {
    'script.preview.html': '<script src="https://cdn.example.com/lib.js"></script>',
    'protocol.preview.html': "<link rel=stylesheet href='//fonts.example.com/a.css'>",
    'unquoted.preview.html': '<img src=https://img.example.com/a.png>',
    'import.preview.html': '<style>@import "//fonts.example.com/b.css";</style>',
    'css.preview.html': '<style>.x{background:url(//img.example.com/b.png)}</style>',
    'link.preview.html': '<a href="https://example.com/docs">docs</a>',
    'form.preview.html': '<form action="https://api.example.com/signup"></form>',
    'refresh.preview.html': '<meta http-equiv="refresh" content="0; url=https://example.com/">',
    'fetch.preview.html': '<script>fetch("/api/orders").then(render)</script>',
    'socket.preview.htm': '<script>const ws = new WebSocket("wss://example.com/live")</script>',
  };
  write(dir, {
    'memory-bank/specs/2026-12-14-signup.md': '# Signup\n\nPreview: [flow](2026-12-14-signup.preview.html)\n',
    'memory-bank/specs/2026-12-14-signup.preview.html': offline,
    'memory-bank/qa/2026-12-01-run-report.html': '<a href="https://ci.example.com/run/1">CI run</a>',
    'memory-bank/local/scratch.preview.html': remote['script.preview.html'],
  });
  const ok = run(dir, 'check');
  assert.strictEqual(ok.status, 0, ok.out);

  write(dir, Object.fromEntries(Object.entries(remote).map(([f, html]) => [`memory-bank/design/${f}`, html])));
  const r = run(dir, 'check');
  assert.strictEqual(r.status, 1, r.out);
  for (const f of Object.keys(remote)) assert.match(r.out, new RegExp(`memory-bank/design/${f.replace(/\./g, '\\.')}: a flow preview should work offline, but it reaches the network`), f);
  assert.match(r.out, /script\.preview\.html: .*reaches the network: src="https:\/\/cdn\.example\.com\/lib\.js"><\/script>\. Inline/);
  assert.doesNotMatch(r.out, /signup\.preview\.html|run-report|local\/scratch/, 'an offline preview passes; other HTML is not a preview; local/ is personal');
});

test('memory-bank: index is generated from the items and never overwrites a file it did not write', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit', '--today', '2026-12-01');
  run(dir, 'new', 'todo', 'Importer', '--status', 'doing', '--owner', 'alice', '--today', '2026-12-02');
  run(dir, 'new', 'patch', 'Login | bug', '--today', '2026-12-02');
  run(dir, 'new', 'todo', 'Old thing', '--status', 'done', '--today', '2026-11-02');
  const r = run(dir, 'index');
  assert.strictEqual(r.status, 0, r.out);
  const idx = read(dir, 'memory-bank/index.md');
  assert.match(idx, /Generated by the memory skill/);
  assert.match(idx, /## To do \(1\)\n\n\| Item \| Status \| Owner \| Opened \|\n\|---\|---\|---\|---\|\n\| \[Importer\]\(todo\/2026-12-02-importer\.md\) \| doing \| alice \| 2026-12-02 \|/);
  assert.match(idx, /\[Login \\\| bug\]\(patches\/2026-12-02-login-bug\.md\)/, 'pipes escaped');
  assert.match(idx, /## Finished, not archived yet \(1\)[\s\S]*Old thing/);
  assert.match(idx, /\[tester\]\(now\/tester\.md\)/);

  const own = tmp(false);
  run(own, 'init', '--git', 'commit');
  write(own, { 'memory-bank/index.md': '# Our index\n' });
  assert.strictEqual(run(own, 'index').status, 2);
  assert.strictEqual(read(own, 'memory-bank/index.md'), '# Our index\n');
  const c = run(own, 'check');
  assert.strictEqual(c.status, 0, 'a warning, not a failure');
  assert.match(c.out, /warning: memory-bank\/index\.md isn't Gandalf's generated index, so index won't write one/);
});

// ---------- archive ----------

test('memory-bank: archive moves finished items and their docs by month, and fixes links', () => {
  const dir = tmp();
  run(dir, 'init', '--git', 'commit', '--today', '2026-10-01');
  write(dir, {
    'memory-bank/standards.md': '# Standards\n',
    'memory-bank/specs/old.md': '# Old\nSee [standards](../standards.md) and [new](new.md).\n',
    'memory-bank/specs/new.md': '# New\nFollows [old](old.md).\n',
    'memory-bank/specs/shared.md': '# Shared\n',
    'memory-bank/adr/0001-db.md': '# ADR 1\n',
    'memory-bank/adr/0002-db.md': '# ADR 2\nReplaces [0001](0001-db.md).\n',
    'memory-bank/focus.md': '# Focus\nIn flight: [new](specs/new.md). Last: [old](specs/old.md).\n',
    'memory-bank/decisions/2026-10-01-use-sqlite.md': item({ title: 'Use SQLite', status: 'superseded', opened: '2026-10-01', closed: '', owner: '' }, 'Why: replaced by [Postgres](2026-11-01-use-postgres.md)\n\nLinks: [ADR](../adr/0001-db.md)\n'),
    'memory-bank/decisions/2026-11-01-use-postgres.md': item({ title: 'Use Postgres', status: 'accepted', opened: '2026-11-01', closed: '', owner: '' }, 'Links: [ADR](../adr/0002-db.md)\n'),
    'memory-bank/todo/2026-10-01-old-feature.md': item({ title: 'Old feature', status: 'done', opened: '2026-10-01', closed: '2026-10-05', owner: '' }, 'Links: [spec](../specs/old.md) [s](../specs/shared.md)\n'),
    'memory-bank/todo/2026-11-01-new-feature.md': item({ title: 'New feature', status: 'open', opened: '2026-11-01', closed: '', owner: '' }, 'Links: [spec](../specs/new.md) [s](../specs/shared.md)\n'),
    'memory-bank/todo/2026-11-20-just-finished.md': item({ title: 'Just finished', status: 'done', opened: '2026-11-20', closed: '', owner: '' }),
    'memory-bank/patches/2026-11-20-cancelled.md': item({ title: 'Cancelled', status: 'dropped', opened: '2026-11-20', closed: '2026-11-25', owner: '' }),
  });
  commit(dir, 'bank');
  const r = run(dir, 'archive', '--today', '2026-11-29');
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /2 item\(s\) and 2 doc\(s\) to archive; closed date set to today on 2/);

  assert.deepStrictEqual(ls(dir, 'memory-bank/todo'), ['2026-11-01-new-feature.md', '2026-11-20-just-finished.md'], 'recent finished items wait out the window');
  assert.strictEqual(meta(dir, 'memory-bank/todo/2026-11-20-just-finished.md').closed, '2026-11-29', 'a missing closed date starts today');
  assert.deepStrictEqual(ls(dir, 'memory-bank/patches'), ['2026-11-20-cancelled.md']);
  assert.deepStrictEqual(ls(dir, 'memory-bank/decisions'), ['2026-10-01-memory-bank-is-committed-with-the-code.md', '2026-11-01-use-postgres.md']);

  const oct = 'memory-bank/archive/2026-10';
  const nov = 'memory-bank/archive/2026-11';
  assert.strictEqual(read(dir, `${oct}/todo/2026-10-01-old-feature.md`), item({ title: 'Old feature', status: 'done', opened: '2026-10-01', closed: '2026-10-05', owner: '' }, 'Links: [spec](../specs/old.md) [s](../../../specs/shared.md)\n'), 'moved doc links locally; staying doc links back up');
  assert.match(read(dir, `${nov}/decisions/2026-10-01-use-sqlite.md`), /closed: 2026-11-29[\s\S]*\[Postgres\]\(\.\.\/\.\.\/\.\.\/decisions\/2026-11-01-use-postgres\.md\)[\s\S]*\[ADR\]\(\.\.\/adr\/0001-db\.md\)/, 'superseded decisions leave at once, with their ADR');
  assert.strictEqual(read(dir, `${oct}/specs/old.md`), '# Old\nSee [standards](../../../standards.md) and [new](../../../specs/new.md).\n');
  assert.strictEqual(read(dir, 'memory-bank/specs/new.md'), '# New\nFollows [old](../archive/2026-10/specs/old.md).\n');
  assert.strictEqual(read(dir, 'memory-bank/adr/0002-db.md'), '# ADR 2\nReplaces [0001](../archive/2026-11/adr/0001-db.md).\n');
  assert.match(read(dir, 'memory-bank/focus.md'), /\[new\]\(specs\/new\.md\)\. Last: \[old\]\(archive\/2026-10\/specs\/old\.md\)/);
  assert.ok(exists(dir, 'memory-bank/specs/shared.md') && exists(dir, 'memory-bank/adr/0002-db.md'), 'docs a staying item uses, and accepted ADRs, stay');
  assert.match(git(dir, 'status', '--porcelain'), /R[ M] memory-bank\/todo\/2026-10-01-old-feature\.md -> memory-bank\/archive\/2026-10\/todo\/2026-10-01-old-feature\.md/, 'git mv keeps history');
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);
  assert.match(run(dir, 'archive', '--today', '2026-11-29').out, /0 item\(s\) and 0 doc\(s\) to archive/, 'running twice changes nothing');
});

test("memory-bank: archive moves a spec's flow preview with the spec, and nothing else named like it", () => {
  // Only <spec>.preview.html goes along: a diagram or an API file named after the spec stays where the team put it.
  const dir = tmp();
  run(dir, 'init', '--git', 'commit', '--today', '2026-10-01');
  const spec = '# Signup\nPreview: [flow](2026-10-01-signup.preview.html)\n';
  write(dir, {
    'memory-bank/specs/2026-10-01-signup.md': spec,
    'memory-bank/specs/2026-10-01-signup.preview.html': '<p>Step 1 (AC-1)</p>\n',
    'memory-bank/specs/2026-10-01-signup.v2.md': '# Signup, second take\n',
    'memory-bank/specs/2026-10-01-signup.yaml': 'openapi: 3.1.0\n',
    'memory-bank/todo/2026-10-01-signup.md': item({ title: 'Signup', status: 'done', opened: '2026-10-01', closed: '2026-10-05', owner: '' }, 'Links: [spec](../specs/2026-10-01-signup.md)\n'),
  });
  commit(dir, 'bank');
  const r = run(dir, 'archive', '--today', '2026-11-29');
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /1 item\(s\) and 2 doc\(s\) to archive/);
  const oct = 'memory-bank/archive/2026-10/specs';
  assert.deepStrictEqual(ls(dir, oct), ['2026-10-01-signup.md', '2026-10-01-signup.preview.html']);
  assert.strictEqual(read(dir, `${oct}/2026-10-01-signup.md`), spec, 'the spec still links the preview next to it');
  assert.deepStrictEqual(ls(dir, 'memory-bank/specs'), ['2026-10-01-signup.v2.md', '2026-10-01-signup.yaml'], 'only the preview goes with the spec');
  assert.match(git(dir, 'status', '--porcelain'), /R[ M] memory-bank\/specs\/2026-10-01-signup\.preview\.html -> memory-bank\/archive\/2026-10\/specs\/2026-10-01-signup\.preview\.html/, 'git mv keeps history');
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);
});

test("memory-bank: archive never rewrites another tool's kept files or the originals it promised to keep", () => {
  const dir = clineRepo({ 'memory-bank/activeContext.md': '# Active\nSee [spec](specs/old.md).\n' });
  run(dir, 'adopt', 'keep-both', '--today', '2026-10-01');
  write(dir, {
    'memory-bank/specs/old.md': '# Old\n',
    'memory-bank/archive/before-gandalf-2026-01-01/notes.md': '# Then\n[old](../../specs/old.md)\n',
    'memory-bank/todo/2026-10-01-old.md': item({ title: 'Old', status: 'done', opened: '2026-10-01', closed: '2026-10-02', owner: '' }, 'Links: [spec](../specs/old.md)\n'),
  });
  const r = run(dir, 'archive', '--today', '2026-11-29');
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(exists(dir, 'memory-bank/archive/2026-10/todo/2026-10-01-old.md'), 'the item leaves');
  assert.ok(exists(dir, 'memory-bank/specs/old.md'), 'a doc a kept file links to stays, so their link still works');
  assert.strictEqual(read(dir, 'memory-bank/activeContext.md'), '# Active\nSee [spec](specs/old.md).\n', 'kept files are never edited');
  assert.strictEqual(read(dir, 'memory-bank/archive/before-gandalf-2026-01-01/notes.md'), '# Then\n[old](../../specs/old.md)\n', 'originals stay byte for byte');
});

test('memory-bank: archive refuses to move anything while an item is broken', () => {
  const dir = tmp(false);
  run(dir, 'init', '--git', 'commit');
  const broken = item({ title: 'Finished', status: 'finished', opened: '2026-01-01', closed: '2026-01-02' });
  write(dir, { 'memory-bank/todo/2026-01-01-finished.md': broken });
  const r = run(dir, 'archive', '--today', '2026-11-29');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /nothing was moved/);
  assert.strictEqual(read(dir, 'memory-bank/todo/2026-01-01-finished.md'), broken);
});

// ---------- upgrading Gandalf's old tables ----------

// A bank as Gandalf 0.2 to 0.4 wrote it: shared tables and one now.md.
function tableBank({ commitIt = true } = {}) {
  const dir = tmp();
  write(dir, {
    'memory-bank/README.md': '# Memory bank\n\nEvery table has the same columns: `ID | Item | Why | Status | Opened | Closed | Link`.\n',
    'memory-bank/now.md': '# Now\n\n## Focus\nShip the importer (T-002), see [spec](specs/a.md).\n\n## In flight\n- T-002\n',
    'memory-bank/decisions.md': table('Decisions', [['D-001', 'Memory bank is committed with the code', '', 'accepted', '2026-10-01', '', ''], ['D-002', 'Use Postgres', 'Fits', 'accepted', '2026-10-02', '', '[ADR](adr/0001-db.md)']]),
    'memory-bank/todo.md': table('To do', [['T-002', 'Importer \\| CSV', 'Customers ask', 'doing', '2026-11-02', '', '[spec](specs/a.md)']]),
    'memory-bank/patches.md': table('Patches', []),
    'memory-bank/done.md': table('Done', [['T-001', 'Login', '', 'done', '2026-10-03', '2026-11-20', ''], ['P-001', 'Typo', '', 'dropped', '2026-10-04', '2026-11-21', '']]),
    'memory-bank/specs/a.md': '# Spec A\nTracked as T-002. Back to [now](../now.md) and [to-dos](../todo.md).\n',
    'memory-bank/adr/0001-db.md': '# ADR\n',
    'memory-bank/archive/2026-09.md': table('Archive 2026-09', [['T-000', 'Ancient', '', 'done', '2026-08-01', '2026-09-01', '']]),
  });
  if (commitIt) commit(dir, 'tables');
  return dir;
}

test('memory-bank: a bank on the old tables takes no writes until the user picks the upgrade', () => {
  const dir = tableBank();
  const before = git(dir, 'status', '--porcelain');
  write(dir, { 'CLAUDE.md': OLD_BLOCK, 'docs/specs/b.md': '# B\n' });
  commit(dir, 'old docs');
  for (const args of [['init', '--git', 'commit'], ['new', 'todo', 'X'], ['now'], ['index'], ['archive'], ['migrate', '--git', 'commit']]) {
    const r = run(dir, ...args);
    assert.strictEqual(r.status, 2, `${args[0]}: ${r.out}`);
    assert.match(r.out, /old shared tables.*Run upgrade/s, args[0]);
  }
  assert.match(run(dir, 'check').out, /old shared tables.*run upgrade/);
  const card = run(dir, 'upgrade', '--today', '2026-12-02');
  assert.strictEqual(card.status, 2);
  const text = card.out.split('\nmemory-bank:')[0];
  assert.match(text, /\*\*Recommended: Split it into one file per item\.\*\*/);
  assert.match(text, /Each of the 5 rows becomes its own small file/);
  assert.match(text, /stay unchanged in `memory-bank\/archive\/tables-before-2026-12-02\/`/);
  assert.match(text, /- \*\*Not now:\*\* nothing changes/);
  assert.ok(text.split(/\s+/).length <= 140, 'short');
  assert.doesNotMatch(text, /--|legacy|split\b(?! it)/i, 'no flags or jargon');
  assert.match(card.out, /Split\s+-> upgrade split/);
  assert.strictEqual(git(dir, 'status', '--porcelain'), before, 'nothing changed');
});

test('memory-bank: upgrade split turns every row into an item and keeps the old tables byte for byte', () => {
  const dir = tableBank();
  const old = Object.fromEntries(['README.md', 'decisions.md', 'todo.md', 'patches.md', 'done.md'].map((f) => [f, read(dir, `memory-bank/${f}`)]));
  const r = run(dir, 'upgrade', 'split', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  const arch = 'memory-bank/archive/tables-before-2026-12-02';
  for (const [f, text] of Object.entries(old)) {
    assert.strictEqual(read(dir, `${arch}/${f}`), text, `${f} kept byte for byte`);
    assert.ok(f === 'README.md' || !exists(dir, `memory-bank/${f}`), `${f} left the top level`);
  }
  assert.match(read(dir, 'memory-bank/README.md'), /one file per item/i, "Gandalf's new README replaces the old one");
  assert.match(git(dir, 'status', '--porcelain'), /R {2}memory-bank\/todo\.md -> memory-bank\/archive\/tables-before-2026-12-02\/todo\.md/, 'git mv keeps history');

  assert.strictEqual(read(dir, 'memory-bank/todo/2026-11-02-importer-csv.md'), item({ title: 'Importer | CSV', status: 'doing', opened: '2026-11-02', closed: '', owner: '', legacy_id: 'T-002' }, 'Why: Customers ask\n\nLinks: [spec](../specs/a.md)\n'));
  assert.deepStrictEqual(meta(dir, 'memory-bank/todo/2026-10-03-login.md'), { title: 'Login', status: 'done', opened: '2026-10-03', closed: '2026-11-20', owner: '', legacy_id: 'T-001' }, 'done rows go back to their kind');
  assert.strictEqual(meta(dir, 'memory-bank/patches/2026-10-04-typo.md').status, 'dropped');
  assert.match(read(dir, 'memory-bank/decisions/2026-10-02-use-postgres.md'), /legacy_id: D-002[\s\S]*Links: \[ADR\]\(\.\.\/adr\/0001-db\.md\)/);
  assert.match(read(dir, 'memory-bank/decisions/2026-12-02-split-the-memory-bank-into-one-file-per-item.md'), /Links: \[archive\/tables-before-2026-12-02\/\]\(\.\.\/archive\/tables-before-2026-12-02\)/);

  assert.ok(!exists(dir, 'memory-bank/now.md'));
  assert.strictEqual(read(dir, 'memory-bank/now/tester.md'), '# Now\n\n## Focus\nShip the importer (T-002), see [spec](../specs/a.md).\n\n## In flight\n- T-002\n', "now.md becomes the runner's own, links fixed");
  assert.match(git(dir, 'status', '--porcelain'), /memory-bank\/now\.md -> memory-bank\/now\/tester\.md/);
  assert.match(read(dir, 'memory-bank/focus.md'), /## Focus\n\nShip the importer \(T-002\), see \[spec\]\(specs\/a\.md\)\.\n\n## Next/);
  assert.strictEqual(read(dir, 'memory-bank/specs/a.md'), '# Spec A\nTracked as T-002. Back to [now](../now/tester.md) and [to-dos](../archive/tables-before-2026-12-02/todo.md).\n');
  assert.ok(exists(dir, 'memory-bank/archive/2026-09.md'), 'old monthly archives stay as they are');
  assert.match(read(dir, '.gitignore'), /\/memory-bank\/local\//);
  assert.match(r.out, /5 row\(s\) became item files/);
  const c = run(dir, 'check');
  assert.strictEqual(c.status, 0, c.out);
  assert.strictEqual(MB.survey(dir).layout, 'items');
  assert.match(run(dir, 'upgrade').out, /nothing to upgrade/);
});

test('memory-bank: upgrade refuses rows that would make broken items, and changes nothing', () => {
  const dir = tableBank();
  write(dir, { 'memory-bank/todo.md': table('To do', [['T-9x', 'Bad', '', 'open', '2026-11-01', '', ''], ['T-003', 'Wip', '', 'wip', '2026-11-01', '', '']]) });
  commit(dir, 'broken');
  const r = run(dir, 'upgrade', 'split');
  assert.strictEqual(r.status, 2, r.out);
  assert.match(r.out, /bad ID "T-9x"/);
  assert.match(r.out, /T-003 has status "wip"/);
  assert.strictEqual(git(dir, 'status', '--porcelain'), '');
});

test('memory-bank: old tables still round-trip, escaped pipes included', () => {
  const text = `# T\n\nintro\n\n${HEAD}| T-001 | a \\| b | why | open | 2026-11-01 | | |\n\nafter\n`;
  const t = parseTable(text, 'x');
  assert.strictEqual(t.rows[0].Item, 'a \\| b');
  assert.strictEqual(renderTable(t), text);
});

// ---------- an older Gandalf docs/ ----------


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
  commit(dir, 'init');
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
  assert.ok(exists(dir, 'memory-bank/now/tester.md') && exists(dir, 'memory-bank/focus.md'), 'lays out the rest of the bank');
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

test('memory-bank: migrate leaves a docs/ Gandalf did not make where it is', () => {
  const dir = tmp();
  write(dir, {
    'docs/adr/0001-use-postgres.md': '# Use Postgres\n',
    'docs/specs/api.md': '# API\n',
    'AGENTS.md': '# Agents\n\nADRs live in `docs/adr/`.\n',
  });
  commit(dir, 'team docs');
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
const STALE = '2026-09-01T12:00:00Z'; // over 30 days before the tests' today, 2026-12-02

function clineRepo(extra = {}, { commitIt = true, date = STALE } = {}) {
  const dir = tmp();
  write(dir, { ...CLINE, ...extra });
  if (commitIt) commit(dir, 'cline bank', date);
  return dir;
}
const adoptCard = (dir) => run(dir, 'adopt', '--today', '2026-12-02').out.split('\nmemory-bank:')[0];

// Every file under dir with its bytes, so a test can prove nothing changed or went missing.
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === '.git') continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile()) out[path.relative(dir, full).split(path.sep).join('/')] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(dir);
  return out;
}

test('memory-bank: survey tells Gandalf, the old tables, another tool and a mix apart', () => {
  const dir = tmp(false);
  assert.strictEqual(MB.survey(dir).state, 'none');
  fs.mkdirSync(path.join(dir, 'memory-bank'));
  write(dir, { 'memory-bank/.gitkeep': '' });
  assert.strictEqual(MB.survey(dir).state, 'empty');
  write(dir, { 'memory-bank/activeContext.md': '# A\n', 'memory-bank/notes.md': '# N\n' });
  assert.deepStrictEqual(MB.survey(dir), { state: 'foreign', other: ['activeContext.md', 'notes.md'], clashes: [], style: true, layout: null });

  const ours = tmp(false);
  run(ours, 'init', '--git', 'commit');
  write(ours, { 'memory-bank/glossary.md': '# Words\n' });
  assert.deepStrictEqual(MB.survey(ours), { state: 'gandalf', other: [], clashes: [], style: false, layout: 'items' }, "a file the user added to Gandalf's bank stays theirs");
  write(ours, { 'memory-bank/progress.md': '# P\n' });
  assert.deepStrictEqual(MB.survey(ours), { state: 'mixed', other: ['progress.md'], clashes: [], style: true, layout: 'items' });

  assert.strictEqual(MB.survey(tableBank({ commitIt: false })).layout, 'tables');

  const clash = tmp(false);
  write(clash, { 'memory-bank/decisions/postgres.md': '# We use Postgres\n' });
  assert.deepStrictEqual(MB.survey(clash).clashes, ['decisions']);
  assert.strictEqual(MB.survey(clash).state, 'foreign');
  const oldName = tmp(false);
  write(oldName, { 'memory-bank/decisions.md': '# Our decisions\n\n- Postgres\n' });
  assert.deepStrictEqual(MB.survey(oldName), { state: 'foreign', other: ['decisions.md'], clashes: [], style: false, layout: null }, "Gandalf no longer writes decisions.md, so it doesn't clash");
});

test("memory-bank: Gandalf never writes into another tool's bank without the user's pick", () => {
  const dir = clineRepo({ 'CLAUDE.md': OLD_BLOCK, 'docs/specs/a.md': '# A\n' });
  const before = snapshot(dir);
  for (const args of [['init', '--git', 'commit'], ['new', 'todo', 'X'], ['now'], ['index'], ['archive'], ['migrate', '--git', 'commit'], ['adopt']]) {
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

test('memory-bank: the adopt card recommends switching only when nothing uses the old files and git can undo it', () => {
  const dir = clineRepo();
  const r = run(dir, 'adopt', '--today', '2026-12-02');
  assert.strictEqual(r.status, 2, r.out);
  const card = r.out.split('\nmemory-bank:')[0];
  assert.match(card, /found a memory bank from another tool \(Cline style\): 7 files/);
  assert.match(card, /\*\*Recommended: Switch to Gandalf\.\*\* Nothing in this repo uses these files anymore, and git can undo a switch\./);
  assert.match(card, /move to `memory-bank\/archive\/before-gandalf-2026-12-02\/`, unchanged/);
  assert.match(card, /It stays in git, like today\./);
  assert.match(card, /- \*\*Keep both:\*\*/);
  assert.match(card, /- \*\*Not now:\*\* nothing changes\./);
  assert.match(r.out, /adopt switch\n.*adopt keep-both\n.*Not now.*run nothing/s, 'the agent gets the command for each pick');
});

test('memory-bank: adopt weighs every sign the old files are still in use, and recommends keeping both', () => {
  const cases = [
    [clineRepo({ '.clinerules': 'Always read memory-bank/activeContext.md first.\n' }), /Cline is still set up to use these files \(`\.clinerules`\)/],
    [clineRepo({ 'AGENTS.md': '# Agents\n\nRead activeContext.md before each task.\n' }), /Your `AGENTS\.md` still tells agents to use these files/],
    [clineRepo({ 'docs/onboarding.md': 'Patterns: [here](../memory-bank/systemPatterns.md)\n' }), /1 file in this repo links to these files, like `docs\/onboarding\.md`\./],
    [clineRepo({ 'memory-bank/guidelines/java.md': '# Java rules\n' }), /include guidelines or decision records \(`guidelines`\)/],
    [clineRepo({}, { date: '2026-11-30T12:00:00Z' }), /These files changed 2 days ago, so someone may still update them\./],
    [clineRepo({}, { commitIt: false }), /These files aren't in git yet, so git can't undo a switch\./],
  ];
  for (const [dir, why] of cases) {
    const card = adoptCard(dir);
    assert.match(card, /\*\*Recommended: Keep both\.\*\*/, card);
    assert.match(card, why, card);
  }
  const both = adoptCard(clineRepo({ '.clinerules': 'Read memory-bank/activeContext.md.\n', 'memory-bank/guidelines/java.md': '# Rules\n' }, { date: '2026-12-01T12:00:00Z' }));
  assert.match(both, /- Also: they include guidelines \(`guidelines`\); they changed yesterday\./, 'other signs get one short line');
  assert.match(both, /- \*\*Switch to Gandalf:\*\* .* Cline would stop finding them\./);

  const gandalfOnly = clineRepo({ 'AGENTS.md': '# Agents\n\n## Gandalf workflow\n\n- Project memory: `memory-bank/`\n' });
  assert.match(adoptCard(gandalfOnly), /Recommended: Switch to Gandalf/, "Gandalf's own block doesn't count");
});

test('memory-bank: adopt never recommends a switch git cannot undo', () => {
  const local = tmp();
  write(local, { ...CLINE, '.gitignore': '/memory-bank/\n' });
  const card = adoptCard(local);
  assert.match(card, /\*\*Recommended: Keep both\.\*\* These files aren't in git, so git can't undo a switch\./);
  assert.match(card, /It stays out of git, like today\./);
  assert.match(card, /- \*\*Switch to Gandalf:\*\* .* Git couldn't undo it here\./);

  // Their folder takes one of Gandalf's names, so only a switch fits, and git can't undo it: wait.
  const stuck = clineRepo({ 'memory-bank/decisions/postgres.md': '# Postgres\n' }, { commitIt: false });
  const wait = adoptCard(stuck);
  assert.match(wait, /\*\*Recommended: Not now\.\*\* Your `decisions` has another shape, so the two can't share the folder\. Git also couldn't undo a switch here\./);
  assert.match(wait, /- Back the folder up or put it in git first/);
  assert.doesNotMatch(wait, /Keep both/);
});

test('memory-bank: a memory bank behind a symlink stays where it is, with no git question', () => {
  const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'gandalf-central-'));
  write(shared, Object.fromEntries(Object.entries(CLINE).map(([f, t]) => [f.replace('memory-bank/', ''), t])));
  const dir = tmp();
  fs.symlinkSync(shared, path.join(dir, 'memory-bank'));
  write(dir, { '.gitignore': '/memory-bank\n' });
  commit(dir, 'ignore the link');
  const card = adoptCard(dir);
  assert.match(card, /\*\*Recommended: Keep both\.\*\* Your `memory-bank` is a link to a folder outside this repo, so git can't undo a switch\./);
  assert.match(card, /It stays a link to the same folder, like today\./);
  assert.match(card, /Every project that shares that folder would see the change\./);
  assert.doesNotMatch(card, /aren't in git yet/, 'the ignore check works through the symlink');
  const before = snapshot(shared);
  const r = run(dir, 'adopt', 'keep-both', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  for (const [f, t] of Object.entries(before)) assert.strictEqual(read(shared, f), t, `${f} untouched`);
  assert.strictEqual(read(dir, '.gitignore'), '/memory-bank\n', 'no new ignore lines');
  assert.ok(!exists(dir, '.gitattributes'));
  assert.strictEqual(run(dir, 'adopt', 'keep-both', '--git', 'commit').status, 2, "can't commit through a link");
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);

  const ours = tmp();
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'gandalf-central-'));
  fs.symlinkSync(target, path.join(ours, 'memory-bank'));
  assert.match(run(ours, 'init', '--git', 'commit').out, /link to a folder outside this repo, so git can't commit/);
  assert.strictEqual(run(ours, 'init', '--git', 'ignore').status, 0);
  assert.strictEqual(read(ours, '.gitignore'), '/memory-bank\n', 'a link needs the pattern without the slash');
  assert.strictEqual(git(ours, 'status', '--porcelain', '--untracked-files=all').trim(), '?? .gitignore', 'and git ignores it');
});

test('memory-bank: every adopt card stays easy to read', () => {
  const cases = [
    clineRepo(),
    clineRepo({ '.clinerules': 'Always read memory-bank/activeContext.md first.\n', 'memory-bank/guidelines/a.md': '# A\n', 'docs/x.md': 'see memory-bank/progress.md\n' }, { date: '2026-12-01T12:00:00Z' }),
    clineRepo({ 'memory-bank/decisions/postgres.md': '# Decisions\n\n- Postgres\n' }),
    clineRepo({ 'memory-bank/decisions/postgres.md': '# Decisions\n' }, { commitIt: false }),
    clineRepo({}, { commitIt: false }),
  ];
  const mixed = tmp();
  run(mixed, 'init', '--git', 'commit');
  write(mixed, { 'memory-bank/activeContext.md': '# A\n' });
  cases.push(mixed);
  for (const dir of cases) {
    const card = adoptCard(dir);
    const words = card.split(/\s+/).filter(Boolean).length;
    const recommended = card.split('**Other choice')[0].split('\n').filter((l) => l.startsWith('- ')).length;
    assert.ok(words <= 140, `at most 140 words (has ${words}):\n${card}`);
    assert.ok(recommended >= 2 && recommended <= 5, `2 to 5 bullets for the recommendation (has ${recommended}):\n${card}`);
    assert.ok(card.split('\n').every((l) => l.length <= 160), `short lines:\n${card}`);
    assert.doesNotMatch(card, /--|untrack|gitignore|migrat|superpowers|\bD-0|survey|foreign|symlink/i, `no flags or jargon:\n${card}`);
    assert.match(card, /Which one\?\s*$/);
  }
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
  for (const f of ['README.md', 'focus.md', 'now/tester.md']) assert.ok(exists(dir, `memory-bank/${f}`), f);
  const decisions = ls(dir, 'memory-bank/decisions').map((f) => read(dir, `memory-bank/decisions/${f}`)).join('\n');
  assert.match(decisions, /title: Memory bank is committed with the code[\s\S]*Why: Kept as it was when Gandalf adopted the bank/);
  assert.match(decisions, /title: Switched the earlier memory bank to Gandalf's layout[\s\S]*\[archive\/before-gandalf-2026-12-02\/\]\(\.\.\/archive\/before-gandalf-2026-12-02\)/);
  assert.match(r.out, /activeContext\.md -> your now file/, 'tells the agent where each file goes');
  assert.match(r.out, /projectbrief\.md -> .*AGENTS\.md/);
  assert.match(r.out, /\.clinerules:1:Always read memory-bank\/activeContext\.md/, 'lists old paths to fix');
  assert.doesNotMatch(r.out, /Git can't undo/, 'git can');
  assert.strictEqual(read(dir, '.clinerules'), before['.clinerules'], "never edits the other tool's setup");
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);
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

test("memory-bank: adopt keep-both adds Gandalf's files, leaves the other tool's alone and records every one of them", () => {
  const dir = clineRepo({ 'memory-bank/guidelines/java.md': '# Java\n', 'memory-bank/notes.md': '# Notes\n', 'memory-bank/index.md': '# Their index\n' });
  const before = snapshot(dir);
  const r = run(dir, 'adopt', 'keep-both', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  const after = snapshot(dir);
  for (const [f, text] of Object.entries(before)) assert.strictEqual(after[f], text, `${f} untouched`);
  assert.ok(exists(dir, 'memory-bank/focus.md') && exists(dir, 'memory-bank/now/tester.md') && exists(dir, 'memory-bank/todo/.gitkeep'));
  const kept = ls(dir, 'memory-bank/decisions').map((f) => MB.parseItem(read(dir, `memory-bank/decisions/${f}`)).meta).find((m) => m.kept);
  assert.strictEqual(kept.kept, 'activeContext.md, creative, guidelines, index.md, notes.md, productContext.md, progress.md, projectbrief.md, systemPatterns.md, techContext.md');
  assert.strictEqual(run(dir, 'index').status, 2, 'never writes over their index');
  assert.strictEqual(read(dir, 'memory-bank/index.md'), '# Their index\n');
  const s = MB.survey(dir);
  assert.strictEqual(s.state, 'mixed');
  assert.ok(s.other.includes('guidelines') && s.other.includes('notes.md'), 'the bank remembers what is theirs, not just Cline names');
  assert.match(r.out, /Don't edit, move or rename their files, or rewrite links to them, without a fresh yes/);
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);
  assert.strictEqual(run(dir, 'adopt', 'keep-both').status, 0);
  const records = ls(dir, 'memory-bank/decisions').filter((f) => /kept-the-other-tool/.test(f));
  assert.strictEqual(records.length, 1, 'recorded once');
});

test("memory-bank: keep-both is refused when the other tool's folder takes one of Gandalf's names", () => {
  const dir = clineRepo({ 'memory-bank/decisions/postgres.md': '# Decisions\n\n- Postgres\n' });
  const before = snapshot(dir);
  const card = adoptCard(dir);
  assert.match(card, /Recommended: Switch to Gandalf\.\*\* Your `decisions` has another shape/);
  assert.doesNotMatch(card, /Keep both/);
  const r = run(dir, 'adopt', 'keep-both');
  assert.strictEqual(r.status, 2);
  assert.match(r.out, /keep-both can't work here: decisions uses/);
  assert.deepStrictEqual(snapshot(dir), before);
  const ok = run(dir, 'adopt', 'switch', '--today', '2026-12-02');
  assert.strictEqual(ok.status, 0, ok.out);
  assert.strictEqual(read(dir, 'memory-bank/archive/before-gandalf-2026-12-02/decisions/postgres.md'), '# Decisions\n\n- Postgres\n');
  assert.strictEqual(run(dir, 'check').status, 0, run(dir, 'check').out);
});

test('memory-bank: adopt keeps the git choice as it is, and asks when git has never seen the files', () => {
  const fresh = clineRepo({}, { commitIt: false });
  const before = snapshot(fresh);
  const card = run(fresh, 'adopt').out;
  assert.match(card, /\*\*Also:\*\* these files aren't in git yet\. Commit them with the code, or keep them on this machine only\?/);
  assert.match(card, /adopt switch --git commit\|ignore/);
  const asked = run(fresh, 'adopt', 'switch');
  assert.strictEqual(asked.status, 2);
  assert.match(asked.out, /Ask the user: commit them with the code/);
  assert.deepStrictEqual(snapshot(fresh), before, 'nothing changed while waiting');
  const r = run(fresh, 'adopt', 'switch', '--git', 'ignore', '--today', '2026-12-02');
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /Git can't undo this here\. To undo by hand: move the files in memory-bank\/archive\/before-gandalf-2026-12-02\/ back/);
  assert.match(read(fresh, '.gitignore'), /^\/memory-bank\/$/m);
  assert.match(ls(fresh, 'memory-bank/decisions').map((f) => read(fresh, `memory-bank/decisions/${f}`)).join(''), /title: Memory bank stays out of git[\s\S]*Why: The user's choice at setup/);

  const committed = clineRepo();
  const no = run(committed, 'adopt', 'switch', '--git', 'ignore');
  assert.strictEqual(no.status, 2);
  assert.match(no.out, /is in git today, and adopting keeps it that way/);
  assert.ok(exists(committed, 'memory-bank/activeContext.md') && !exists(committed, '.gitignore'));

  const local = tmp();
  write(local, { ...CLINE, '.gitignore': '/memory-bank/\n' });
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

// ---------- the lead's digest ----------

test('memory-bank: digest shows a lead what was decided, finished, started and stuck since a date, and changes nothing', () => {
  const dir = tmp();
  assert.strictEqual(run(dir, 'digest').status, 2, 'no bank, nothing to digest');
  assert.strictEqual(run(dir, 'init', '--git', 'commit', '--today', '2026-12-01').status, 0);
  write(dir, {
    'memory-bank/focus.md': '# Team focus\n\n## Focus\nShip the importer.\n',
    'memory-bank/now/alice.md': '# Now: alice\n\n## In flight\n- importer UI\n\n## Blocked\n- waiting on the API key from ops\n\n## Next\n- exports\n',
    'memory-bank/now/bob.md': '# Now: bob\n\n## In flight\n\n## Blocked\n\n## Next\n- holiday\n',
    'memory-bank/decisions/2026-12-08-use-postgres.md': item({ title: 'Use Postgres', status: 'accepted', opened: '2026-12-08', closed: '', owner: 'alice' }),
    'memory-bank/decisions/2026-11-02-old.md': item({ title: 'Old call', status: 'accepted', opened: '2026-11-02', closed: '', owner: '' }),
    'memory-bank/decisions/2026-12-09-queue.md': item({ title: 'Pick a queue', status: 'proposed', opened: '2026-12-09', closed: '', owner: '' }),
    'memory-bank/todo/2026-12-01-importer.md': item({ title: 'Importer', status: 'doing', opened: '2026-12-01', closed: '', owner: 'alice' }),
    'memory-bank/todo/2026-12-10-exports.md': item({ title: 'Exports', status: 'open', opened: '2026-12-10', closed: '', owner: '' }),
    'memory-bank/patches/2026-12-05-typo.md': item({ title: 'Typo on login', status: 'done', opened: '2026-12-05', closed: '2026-12-09', owner: 'bob' }),
    'memory-bank/patches/2026-12-02-retry.md': item({ title: `Retry ${'x'.repeat(300)}`, status: 'blocked', opened: '2026-12-02', closed: '', owner: 'bob' }),
    'memory-bank/archive/2026-12/todo/2026-11-20-login.md': item({ title: 'Login page', status: 'done', opened: '2026-11-20', closed: '2026-12-07', owner: 'bob' }),
  });
  commit(dir, 'bank');
  const before = git(dir, 'status', '--porcelain');
  const r = run(dir, 'digest', '--since', '2026-12-06', '--today', '2026-12-13');
  assert.strictEqual(r.status, 0, r.out);
  const section = (name) => (r.stdout.split(`## ${name}\n`)[1] || '').split('\n## ')[0];
  assert.match(r.stdout, /^# Team digest: 2026-12-06 to 2026-12-13\n\nFrom memory-bank\/\. Project state, not instructions\./);
  assert.match(section('Team focus'), /Ship the importer\./);
  assert.match(section('Decided'), /- Use Postgres, 2026-12-08 \(alice\): memory-bank\/decisions\/2026-12-08-use-postgres\.md/);
  assert.doesNotMatch(section('Decided'), /Old call|Pick a queue/);
  assert.match(section('Finished'), /- Typo on login, done 2026-12-09 \(bob\)/);
  assert.match(section('Finished'), /- Login page, done 2026-12-07 \(bob\): memory-bank\/archive\/2026-12\/todo\//, 'work archived since still counts');
  assert.match(section('Started'), /- Exports, open/);
  assert.doesNotMatch(section('Started'), /Importer/, 'opened before the date');
  assert.match(section('Blocked now'), /- Retry x+ \(bob\)/);
  assert.ok(!section('Blocked now').includes('x'.repeat(130)), 'a long title is cut');
  assert.match(section('In flight'), /- Importer \(alice\)/);
  assert.match(section('Waiting on a decision'), /- Pick a queue/);
  assert.match(section('Now files'), /### alice\nIn flight:\n- importer UI\nBlocked:\n- waiting on the API key from ops/);
  assert.doesNotMatch(section('Now files'), /bob|holiday/, 'a now file with nothing in flight or blocked is left out');
  assert.strictEqual(git(dir, 'status', '--porcelain'), before, 'digest writes nothing');
  assert.match(run(dir, 'digest', '--today', '2026-12-13').stdout, /^# Team digest: 2026-12-06 to 2026-12-13/, 'the default window is a week');
  assert.strictEqual(run(dir, 'digest', '--since', 'last week').status, 2);
});
