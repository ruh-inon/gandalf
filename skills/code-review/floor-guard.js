#!/usr/bin/env node
'use strict';
// floor-guard: flags the ways a change can quietly lower the quality bar.
// Usage: node floor-guard.js [--base <ref>]
// Diffs the working tree (untracked files included) against the merge base with the main branch.
// Exit 0 = clean, 1 = findings to fix or justify, 2 = couldn't run. Prints rule and file:line, never the matched text.
// Self-contained (Node 18+, git, no dependencies) so a project can also copy it into CI.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Markers that silence a checker, and markers that skip tests. guard-edit reuses these.
const SILENCERS = [
  ['ts-ignore', /@ts-(ignore|nocheck)\b/g],
  ['eslint-disable', /eslint-disable\b/g],
  ['noqa', /#\s*noqa\b/gi],
  ['type-ignore', /#\s*type:\s*ignore\b/g],
  ['nosonar', /\bNOSONAR\b/g],
  ['nosemgrep', /\bnosemgrep\b/g],
  ['gitleaks-allow', /gitleaks:allow\b/g],
  ['coverage-ignore', /\b(istanbul|c8)\s+ignore\b/g],
];
const SKIPS = [
  ['junit-disabled', /@(Disabled|Ignore)\b/g],
  ['js-skip', /\b(it|test|describe|context|suite)\.(skip|only)\s*\(/g],
  ['js-x', /\bx(it|test|describe)\s*\(/g],
  ['pytest-skip', /@pytest\.mark\.skip(if)?\b/g],
  ['go-skip', /\bt\.Skip(Now|f)?\s*\(/g],
];
const STUBS = [
  ['empty-catch', /\bcatch\s*(\([^)]*\))?\s*\{\s*\}/g],
  ['except-pass', /^\s*except\b[^:\n]*:\s*pass\s*$/gm],
  ['not-implemented', /\b(NotImplementedError|UnsupportedOperationException\(\s*["']not implemented|unimplemented!\(|todo!\(|panic\(\s*["']not implemented)/gi],
];
const ASSERTION = /\b(assert\w*|expect|verify|should)\s*[(.]/g;
const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.\w+$|Tests?\.(java|kt|cs)$|_test\.(go|py)$|(^|\/)test_[^/]*\.py$/;
const EXCEPTION_FILE = /(^|\/)(\.(eslint|prettier|stylelint|gitleaks|semgrep|trivy)ignore|\.snyk|[^/]*(baseline|allowlist|suppressions?)[^/]*)$/i;
const THRESHOLD_FILE = /(jest|vitest|karma|nyc|c8|coverage|codecov|sonar|jacoco|pytest|pyproject|setup\.cfg|tox\.ini|package\.json|pom\.xml|build\.gradle|eslint|golangci)/i;
const THRESHOLD = /\b(branches|functions|lines|statements|fail[_-]?under|min[_-]?coverage|coveredratio|minimum|threshold|max[_-]?warnings)\b\W{0,4}(\d+(?:\.\d+)?)/i;

const count = (text, re) => (text.match(re) || []).length;

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

function findBase(cwd, explicit) {
  const tryRef = (ref) => {
    try {
      return git(['merge-base', 'HEAD', ref], cwd).trim();
    } catch {
      return '';
    }
  };
  if (explicit) return tryRef(explicit);
  let originHead = '';
  try {
    originHead = git(['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], cwd).trim();
  } catch { /* no remote HEAD */ }
  for (const ref of [originHead, 'origin/main', 'origin/master', 'main', 'master'].filter(Boolean)) {
    const base = tryRef(ref);
    if (base) return base;
  }
  return '';
}

// Parse `git diff --unified=0` into files: { file, deleted, added: [[line, text]], removed: [[line, text]] }.
function parseDiff(diff) {
  const files = [];
  let cur = null;
  let oldLine = 0;
  let newLine = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      cur = { file: '', deleted: false, renamed: false, added: [], removed: [] };
      files.push(cur);
    } else if (!cur) {
      continue;
    } else if (line.startsWith('deleted file mode')) {
      cur.deleted = true;
    } else if (line.startsWith('rename to ')) {
      cur.renamed = true;
      cur.file = line.slice('rename to '.length);
    } else if (line.startsWith('--- ')) {
      if (line !== '--- /dev/null') cur.file = cur.file || line.replace(/^--- a\//, '');
    } else if (line.startsWith('+++ ')) {
      if (line !== '+++ /dev/null') cur.file = line.replace(/^\+\+\+ b\//, '');
    } else if (line.startsWith('@@')) {
      const m = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (m) [oldLine, newLine] = [Number(m[1]), Number(m[2])];
    } else if (line.startsWith('+')) {
      cur.added.push([newLine++, line.slice(1)]);
    } else if (line.startsWith('-')) {
      cur.removed.push([oldLine++, line.slice(1)]);
    }
  }
  return files.filter((f) => f.file);
}

function untracked(cwd) {
  const out = [];
  for (const file of git(['ls-files', '--others', '--exclude-standard', '-z'], cwd).split('\0').filter(Boolean)) {
    const full = path.join(cwd, file);
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size > 1024 * 1024) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (text.includes('\0')) continue; // binary
      out.push({ file, deleted: false, renamed: false, added: text.split('\n').map((t, i) => [i + 1, t]), removed: [] });
    } catch { /* unreadable: skip */ }
  }
  return out;
}

// Lines where a marker appears more often in the added text than in the removed text.
function netMarkers(f, table, rule, why) {
  const found = [];
  const removedText = f.removed.map(([, t]) => t).join('\n');
  for (const [label, re] of table) {
    if (count(f.added.map(([, t]) => t).join('\n'), re) <= count(removedText, re)) continue;
    for (const [line, text] of f.added) {
      if (count(text, re)) found.push({ rule, file: f.file, line, why: `${why} (${label})` });
    }
  }
  return found;
}

function check(files) {
  const findings = [];
  for (const f of files) {
    const isTest = TEST_FILE.test(f.file);
    findings.push(...netMarkers(f, SILENCERS, 'silenced-check', 'a checker is silenced'));
    findings.push(...netMarkers(f, SKIPS, 'skipped-test', 'a test is skipped or narrowed'));
    findings.push(...netMarkers(f, STUBS, 'unfinished', 'stub or swallowed error'));
    if (isTest && f.deleted) findings.push({ rule: 'deleted-test', file: f.file, line: 1, why: 'a test file was deleted' });
    if (isTest && !f.deleted) {
      const lost = f.removed.reduce((n, [, t]) => n + count(t, ASSERTION), 0) - f.added.reduce((n, [, t]) => n + count(t, ASSERTION), 0);
      if (lost > 0) {
        const first = f.removed.find(([, t]) => count(t, ASSERTION));
        findings.push({ rule: 'removed-assertion', file: f.file, line: first ? first[0] : 1, why: `${lost} fewer assertion(s) than before (line in the old version)` });
      }
    }
    if (EXCEPTION_FILE.test(f.file) && f.added.some(([, t]) => t.trim())) {
      const [line] = f.added.find(([, t]) => t.trim());
      findings.push({ rule: 'new-exception', file: f.file, line, why: 'new entries in an ignore, baseline or allowlist file' });
    }
    for (const [oldNo, oldText] of THRESHOLD_FILE.test(f.file) ? f.removed : []) {
      const a = oldText.match(THRESHOLD);
      if (!a) continue;
      const key = a[1].toLowerCase().replace(/[_-]/g, '');
      const match = f.added.find(([, t]) => {
        const b = t.match(THRESHOLD);
        return b && b[1].toLowerCase().replace(/[_-]/g, '') === key;
      });
      if (!match) continue;
      const before = Number(a[2]);
      const after = Number(match[1].match(THRESHOLD)[2]);
      const looser = key === 'maxwarnings' ? after > before : after < before;
      if (looser) findings.push({ rule: 'threshold', file: f.file, line: match[0], why: `${a[1]} loosened from ${before} to ${after} (was line ${oldNo})` });
    }
  }
  return findings;
}

function main(argv) {
  const i = argv.indexOf('--base');
  const cwd = process.cwd();
  let base;
  try {
    git(['rev-parse', '--is-inside-work-tree'], cwd);
    base = findBase(cwd, i > -1 ? argv[i + 1] : '');
  } catch {
    console.error('floor-guard: not a git repository.');
    return 2;
  }
  if (!base) {
    console.error('floor-guard: no base found. Pass --base <ref> (for example --base origin/main).');
    return 2;
  }
  let files;
  try {
    // Pin the output format so user git config (noprefix, mnemonicPrefix, quotePath) can't change it.
    const diff = git(['-c', 'core.quotePath=false', 'diff', '--unified=0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', '-M', base], cwd);
    files = [...parseDiff(diff), ...untracked(cwd)];
  } catch {
    console.error('floor-guard: git diff failed.');
    return 2;
  }
  const findings = check(files);
  for (const f of findings) console.log(`${f.rule}  ${f.file}:${f.line}  ${f.why}`);
  console.log(findings.length ? `floor-guard: ${findings.length} finding(s) against ${base.slice(0, 12)}. Fix each or justify it in the PR.` : `floor-guard: clean against ${base.slice(0, 12)}.`);
  return findings.length ? 1 : 0;
}

module.exports = { SILENCERS, SKIPS, count, parseDiff, check };

if (require.main === module) process.exit(main(process.argv.slice(2)));
