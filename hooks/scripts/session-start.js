'use strict';
const fs = require('fs');
const path = require('path');
const { readInput, harness, sessionContext, safe, disabled } = require('./lib');

safe(() => {
  if (disabled('session-start')) return;
  const h = harness(readInput());
  const rules = fs.readFileSync(path.join(__dirname, '..', 'rules.md'), 'utf8').trim();
  sessionContext(h, rules);
});
