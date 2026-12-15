'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { releaseNotes, repoUrlFrom } = require('../scripts/release-notes.js');

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'release-notes.js');
const REPO = 'https://github.com/owner/repo';

const CHANGELOG = [
  '# Changelog',
  '',
  '## [Unreleased]',
  '',
  '- not out yet',
  '',
  '## [0.3.0] - 2026-12-03',
  '',
  'Intro line.',
  '',
  '### Added',
  '',
  '- third',
  '',
  '## [0.2.0] - 2026-12-02',
  '',
  '## [0.1.0] - 2026-12-01',
  '',
  '### Added',
  '',
  '- first',
  '',
].join('\n');

test('the notes are the entry, without its heading, then a compare link to the version below', () => {
  const notes = releaseNotes(CHANGELOG, '0.3.0', REPO);
  assert.strictEqual(notes, 'Intro line.\n\n### Added\n\n- third\n\n**Full changelog**: [v0.2.0...v0.3.0](https://github.com/owner/repo/compare/v0.2.0...v0.3.0)\n');
});

test('the first release has no compare link, and the last entry runs to the end of the file', () => {
  assert.strictEqual(releaseNotes(CHANGELOG, '0.1.0', REPO), '### Added\n\n- first\n');
});

test('a missing, empty, unreleased or malformed version gives no notes', () => {
  assert.strictEqual(releaseNotes(CHANGELOG, '9.9.9', REPO), null);
  assert.strictEqual(releaseNotes(CHANGELOG, '0.2.0', REPO), null, 'an empty entry is a mistake, not a release');
  assert.strictEqual(releaseNotes(CHANGELOG, 'Unreleased', REPO), null);
  assert.strictEqual(releaseNotes(CHANGELOG, '0.3', REPO), null);
  assert.strictEqual(releaseNotes(CHANGELOG, '0.3.0.1', REPO), null);
});

test('the compare link comes from package.json', () => {
  assert.strictEqual(repoUrlFrom({ repository: { url: 'git+https://github.com/owner/repo.git' } }), REPO);
  assert.strictEqual(repoUrlFrom({ repository: 'https://github.com/owner/repo' }), REPO);
  assert.strictEqual(repoUrlFrom({}), '');
  assert.strictEqual(releaseNotes(CHANGELOG, '0.3.0', ''), 'Intro line.\n\n### Added\n\n- third\n');
});

test('the version package.json carries has release notes in CHANGELOG.md', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const out = execFileSync(process.execPath, [SCRIPT, `v${version}`], { encoding: 'utf8' });
  assert.ok(out.trim().length > 0);
  assert.doesNotMatch(out, /^## \[/m, 'the notes hold one entry and no headings of other versions');
});

test('the script exits 1 and says why when the entry is missing', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '9.9.9'], { encoding: 'utf8' });
  assert.strictEqual(r.status, 1);
  assert.strictEqual(r.stdout, '');
  assert.match(r.stderr, /no entry for "9\.9\.9"/);
});
