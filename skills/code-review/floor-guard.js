#!/usr/bin/env node
'use strict';
// floor-guard: flags the ways a change can quietly lower the quality bar.
// Usage: node floor-guard.js [--base <ref>]
// Diffs the working tree (untracked files included) against the merge base with the main branch.
// Exit 0 = clean, 1 = findings to fix or justify, 2 = couldn't run. Prints rule and file:line, never the matched text.
// Tightening is silent, loosening is loud: a marker that only moved, or a threshold that went up, is not reported.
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
  ['empty-catch', /\.catch\(\s*(\(\s*\w*\s*\)|\w+)\s*=>\s*\{\s*\}\s*\)/g],
  ['except-pass', /^[ \t]*except\b[^:\n]*:[ \t]*(#[^\n]*)?\n?[ \t]*pass\b/gm],
  ['not-implemented', /\b(NotImplementedError|UnsupportedOperationException\(\s*["']not implemented|unimplemented!\(|todo!\(|panic\(\s*["']not implemented|new Error\(\s*["'](not implemented|todo)\b)/gi],
];
// Assertion calls (JS, JUnit, AssertJ, Mockito, Kotlin), Python assert statements, Go t.Error/t.Fatal.
const ASSERTION = /\b(assert\w*|expect|verify|should\w*)\s*[(.]|^[ \t]*assert\s|\bt\.(Error|Errorf|Fatal|Fatalf)\s*\(/gm;
const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.\w+$|Tests?\.(java|kt|cs)$|_test\.(go|py)$|(^|\/)test_[^/]*\.py$/;
const EXCEPTION_FILE = /(^|\/)(\.(eslint|prettier|stylelint|gitleaks|semgrep|trivy)ignore|\.snyk|[^/]*(baseline|allowlist|suppressions?)[^/]*)$/i;
// Lint configs by file name. guard-edit asks before any edit to these.
const LINT_CONFIG = /^(\.eslintrc.*|eslint\.config\.\w+|\.prettierrc.*|\.stylelintrc.*|biome\.jsonc?|checkstyle.*\.xml|pmd.*\.xml|spotbugs.*\.xml|detekt.*\.ya?ml|\.golangci\.ya?ml|ruff\.toml|\.ruff\.toml|\.flake8|\.pylintrc|mypy\.ini)$/;
// Config files where a rule can be switched off, a check loosened, or a path excluded.
const CONFIG_FILE = /^(tsconfig[^/]*\.json|pyproject\.toml|setup\.cfg|tox\.ini|package\.json|(jest|vitest|karma)\.config\.\w+|\.nycrc.*|\.coveragerc|sonar-project\.properties)$/;
const LOOSENED = /["']\s*(off|warn(ing)?)\s*["']|:\s*0\s*[,}\]]?\s*$|\bdisable\w*|\b(extend-)?ignore\w*|\bexclu(de|des|sions?)\b|\bomit\b|\bper-file-ignores\b|\bignore_errors\s*=\s*true\b|\b(strict\w*|noImplicit\w*|noUnchecked\w*|noUnused\w*)["']?\s*:\s*false\b|\bdisallow_\w+\s*=\s*false\b/i;
// Files that set the rules for agents, reviews and gates (Claude Ship sends these to a person too). The team focus
// counts: the session hook reads it into every teammate's session. Now files don't: each is one person's own notes.
// Any change, even a new file, needs a human reviewer.
const RULES_FILE = /(^|\/)(AGENTS\.md|CLAUDE\.md|CODEOWNERS|\.mcp\.json|\.gitattributes)$|^(docs|memory-bank)\/standards\.md$|^memory-bank\/focus\.md$|^\.(claude|cursor|codex)\/|^\.github\/workflows\/|^\.gitlab-ci\.yml$|^\.circleci\/|^(azure|bitbucket)-pipelines\.yml$|(^|\/)Jenkinsfile$|^\.pre-commit-config\.yaml$|^\.husky\//;
const CI_FILE = /^\.github\/workflows\/|^\.gitlab-ci\.yml$|^\.circleci\/|^(azure|bitbucket)-pipelines\.yml$|(^|\/)Jenkinsfile$/;
// Ways a CI step can fail without failing the build.
const CI_SILENCERS = [
  ['continue-on-error', /\bcontinue-on-error:\s*true\b/g],
  ['allow-failure', /\ballow_failure:\s*true\b/g],
  ['or-true', /\|\|\s*(true|:)(?=\s|$|;|\))/gm],
  ['set-plus-e', /\bset\s+\+e\b/g],
  ['if-false', /^[ \t-]*if:\s*(false|\$\{\{\s*false\s*\}\})\s*$/gm],
];
const THRESHOLD_FILE = /(jest|vitest|karma|nyc|c8|coverage|codecov|sonar|jacoco|pytest|pyproject|setup\.cfg|tox\.ini|package\.json|pom\.xml|build\.gradle|eslint|golangci)/i;
const THRESHOLD = /\b(branches|functions|lines|statements|fail[_-]?under|min[_-]?coverage|coveredratio|minimum|threshold|max[_-]?warnings)\b\W{0,4}(\d+(?:\.\d+)?)/gi;

const count = (text, re) => (text.match(re) || []).length;

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

function findBase(cwd, explicit) {
  const tryRef = (ref) => {
    if (!ref || ref.startsWith('-')) return ''; // never let a ref be read as a git option
    try {
      const sha = git(['merge-base', 'HEAD', ref], cwd).trim();
      return /^[0-9a-f]{7,64}$/.test(sha) ? sha : '';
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

// Parse `git diff --unified=0` into files: { file, created, deleted, added: [[line, text]], removed: [[line, text]] }.
// Header lines only count before the first hunk, so content like a removed "-- SQL comment" stays content.
function parseDiff(diff) {
  const files = [];
  let cur = null;
  let inHunk = false;
  let oldLine = 0;
  let newLine = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      cur = { file: '', created: false, deleted: false, added: [], removed: [] };
      files.push(cur);
      inHunk = false;
    } else if (!cur) {
      continue;
    } else if (line.startsWith('@@')) {
      const m = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (m) [oldLine, newLine, inHunk] = [Number(m[1]), Number(m[2]), true];
    } else if (inHunk && line.startsWith('+')) {
      cur.added.push([newLine++, line.slice(1)]);
    } else if (inHunk && line.startsWith('-')) {
      cur.removed.push([oldLine++, line.slice(1)]);
    } else if (inHunk) {
      continue;
    } else if (line.startsWith('new file mode')) {
      cur.created = true;
    } else if (line.startsWith('deleted file mode')) {
      cur.deleted = true;
    } else if (line.startsWith('rename to ')) {
      cur.file = line.slice('rename to '.length);
    } else if (line.startsWith('--- ') && line !== '--- /dev/null') {
      cur.file = cur.file || line.replace(/^--- a\//, '');
    } else if (line.startsWith('+++ ') && line !== '+++ /dev/null') {
      cur.file = line.replace(/^\+\+\+ b\//, '');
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
      out.push({ file, created: true, deleted: false, added: text.split('\n').map((t, i) => [i + 1, t]), removed: [] });
    } catch { /* unreadable: skip */ }
  }
  return out;
}

// Line numbers where each match of `re` starts. Consecutive lines are scanned as one block,
// so a match that spans lines (an empty catch over two lines) is still found.
function matchLines(lines, re) {
  const blocks = [];
  for (const [n, t] of lines) {
    const last = blocks[blocks.length - 1];
    if (last && n === last.end + 1) {
      last.text += `\n${t}`;
      last.end = n;
    } else {
      blocks.push({ start: n, end: n, text: t });
    }
  }
  const hits = [];
  for (const b of blocks) {
    for (const m of b.text.matchAll(re)) hits.push(b.start + count(b.text.slice(0, m.index), /\n/g));
  }
  return hits;
}

// Report added occurrences of a marker only when there are more than were removed.
function netMarkers(f, table, rule, why) {
  const found = [];
  for (const [label, re] of table) {
    const added = matchLines(f.added, re);
    if (added.length <= matchLines(f.removed, re).length) continue;
    for (const line of new Set(added)) found.push({ rule, file: f.file, line, why: `${why} (${label})` });
  }
  return found;
}

// Weight of loosening lines: one per line, plus one per quoted entry, so adding an entry to an
// existing ignore list on the same line still counts.
function looseness(lines) {
  return lines.filter(([, t]) => LOOSENED.test(t)).reduce((n, [, t]) => n + 1 + count(t, /"[^"]*"|'[^']*'/g), 0);
}

function thresholds(lines) {
  const out = [];
  for (const [n, t] of lines) {
    for (const m of t.matchAll(THRESHOLD)) out.push({ line: n, key: m[1].toLowerCase().replace(/[_-]/g, ''), label: m[1], value: Number(m[2]) });
  }
  return out;
}

function check(files) {
  const findings = [];
  for (const f of files) {
    const base = path.basename(f.file);
    const isTest = TEST_FILE.test(f.file);
    findings.push(...netMarkers(f, SILENCERS, 'silenced-check', 'a checker is silenced'));
    findings.push(...netMarkers(f, SKIPS, 'skipped-test', 'a test is skipped or narrowed'));
    findings.push(...netMarkers(f, STUBS, 'unfinished', 'stub or swallowed error'));
    if (CI_FILE.test(f.file)) findings.push(...netMarkers(f, CI_SILENCERS, 'ci-silenced', 'a CI step can fail without failing the build'));
    if (RULES_FILE.test(f.file)) {
      const line = (f.added[0] || f.removed[0] || [1])[0];
      findings.push({ rule: 'rules-file', file: f.file, line, why: `${f.created ? 'new' : f.deleted ? 'deleted' : 'changed'} file that sets the rules for agents or gates; needs a human reviewer` });
    }
    if (isTest && f.deleted) findings.push({ rule: 'deleted-test', file: f.file, line: 1, why: 'a test file was deleted' });
    if (isTest && !f.deleted) {
      const removed = matchLines(f.removed, ASSERTION);
      const lost = removed.length - matchLines(f.added, ASSERTION).length;
      if (lost > 0) findings.push({ rule: 'removed-assertion', file: f.file, line: removed[0], why: `${lost} fewer assertion(s) than before (line in the old version)` });
    }
    if (EXCEPTION_FILE.test(f.file) && f.added.some(([, t]) => t.trim())) {
      const [line] = f.added.find(([, t]) => t.trim());
      findings.push({ rule: 'new-exception', file: f.file, line, why: 'new entries in an ignore, baseline or allowlist file' });
    }
    // A brand-new config has nothing to loosen; only changes to an existing one count.
    if (!f.created && (LINT_CONFIG.test(base) || CONFIG_FILE.test(base)) && looseness(f.added) > looseness(f.removed)) {
      const [line] = f.added.find(([, t]) => LOOSENED.test(t));
      findings.push({ rule: 'loosened-config', file: f.file, line, why: 'a rule switched off, a check relaxed, or a path excluded' });
    }
    if (THRESHOLD_FILE.test(f.file)) {
      const after = thresholds(f.added);
      const before = thresholds(f.removed);
      for (const key of new Set(before.map((b) => b.key))) {
        const was = before.filter((b) => b.key === key);
        const now = after.filter((a) => a.key === key);
        was.forEach((b, i) => {
          const a = now[i];
          if (!a) return;
          const looser = key === 'maxwarnings' ? a.value > b.value : a.value < b.value;
          if (looser) findings.push({ rule: 'threshold', file: f.file, line: a.line, why: `${b.label} loosened from ${b.value} to ${a.value} (was line ${b.line})` });
        });
      }
    }
  }
  return findings;
}

function main(argv) {
  const i = argv.indexOf('--base');
  const explicit = i > -1 ? argv[i + 1] || '-' : '';
  const cwd = process.cwd();
  let base;
  try {
    git(['rev-parse', '--is-inside-work-tree'], cwd);
    base = findBase(cwd, explicit);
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

module.exports = { SILENCERS, SKIPS, LINT_CONFIG, RULES_FILE, count, parseDiff, check };

if (require.main === module) process.exit(main(process.argv.slice(2)));
