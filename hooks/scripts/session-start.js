'use strict';
const fs = require('fs');
const path = require('path');
const { safe, disabled } = require('./lib');

safe(() => {
  if (disabled('session-start')) return;
  const rules = fs.readFileSync(path.join(__dirname, '..', 'rules.md'), 'utf8').trim();
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: rules },
  }));
});
