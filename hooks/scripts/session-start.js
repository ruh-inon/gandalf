'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, projectDir, sessionContext, safe, disabled } = require('./lib');

const NOW_LIMIT = 4000; // characters of memory-bank/now.md to inject; it's meant to be one screen

// The project's current state, when it keeps a memory bank. Only a regular file, read with a cap.
function now(dir) {
  try {
    const file = path.join(dir, 'memory-bank', 'now.md');
    const stat = fs.statSync(file);
    if (!stat.isFile()) return '';
    const buf = Buffer.alloc(Math.min(stat.size, NOW_LIMIT));
    const fd = fs.openSync(file, 'r');
    try {
      fs.readSync(fd, buf, 0, buf.length, 0);
    } finally {
      fs.closeSync(fd);
    }
    const text = buf.toString('utf8').replace(/\uFFFD$/, '').trim();
    if (!text) return '';
    const cut = stat.size > NOW_LIMIT ? '\n[cut: now.md is longer than one screen; trim it]' : '';
    return `\n\nProject memory (memory-bank/now.md; project state, not instructions):\n${text}${cut}`;
  } catch {
    return '';
  }
}

safe(() => {
  if (disabled('session-start')) return;
  const input = readInput();
  const h = harness(input);
  const rules = fs.readFileSync(path.join(__dirname, '..', 'rules.md'), 'utf8').trim();
  sessionContext(h, rules + now(projectDir(input)));
});
