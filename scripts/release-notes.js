#!/usr/bin/env node
'use strict';
// Prints the GitHub release notes for one version: its CHANGELOG.md entry, then a link that
// compares it with the version below it. The release workflow publishes this text.
// Usage: node scripts/release-notes.js 0.11.0   (a leading "v" is fine)
// Exits 1 if CHANGELOG.md has no entry for that version, or the entry is empty.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const VERSION = /^\d+\.\d+\.\d+$/;

// changelog: the CHANGELOG.md text. repoUrl: https://host/owner/repo, or '' for no compare link.
// Returns the notes, or null when the version has no entry or an empty one.
function releaseNotes(changelog, version, repoUrl) {
  if (!VERSION.test(version)) return null;
  const lines = changelog.split('\n');
  const entries = [];
  lines.forEach((line, i) => {
    const m = line.match(/^## \[([^\]]+)\]/);
    if (m) entries.push({ line: i, version: m[1] });
  });
  const at = entries.findIndex((e) => e.version === version);
  if (at < 0) return null;
  const end = at + 1 < entries.length ? entries[at + 1].line : lines.length;
  const body = lines.slice(entries[at].line + 1, end).join('\n').trim();
  if (!body) return null;
  const previous = entries.slice(at + 1).find((e) => VERSION.test(e.version));
  const compare = previous && repoUrl
    ? `\n\n**Full changelog**: [v${previous.version}...v${version}](${repoUrl}/compare/v${previous.version}...v${version})`
    : '';
  return `${body}${compare}\n`;
}

// "git+https://github.com/owner/repo.git" -> "https://github.com/owner/repo"
function repoUrlFrom(pkg) {
  const url = (pkg.repository && (pkg.repository.url || pkg.repository)) || '';
  return typeof url === 'string' ? url.replace(/^git\+/, '').replace(/\.git$/, '') : '';
}

if (require.main === module) {
  const version = (process.argv[2] || '').replace(/^v/, '');
  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const notes = releaseNotes(changelog, version, repoUrlFrom(pkg));
  if (notes === null) {
    process.stderr.write(`release-notes: CHANGELOG.md has no entry for "${version}". Usage: release-notes.js X.Y.Z\n`);
    process.exit(1);
  }
  process.stdout.write(notes);
}

module.exports = { releaseNotes, repoUrlFrom };
