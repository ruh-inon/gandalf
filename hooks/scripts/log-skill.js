'use strict';
// Notes which skill loaded, for the opt-in usage log (GANDALF_LOG=1). Claude Code only: it runs after the Skill
// tool. It keeps the skill's name for Gandalf and superpowers skills and "other" for the rest, never the arguments.
// Silent always, and it changes nothing about the session.
const { readInput, harness, record, logging, disabled, safe } = require('./lib');

function skillName(input) {
  const name = input && input.tool_input && input.tool_input.skill;
  if (typeof name !== 'string') return '';
  return /^(?:gandalf|superpowers):[a-z0-9-]{1,64}$/.test(name) ? name : 'other';
}

if (require.main === module) {
  safe(() => {
    if (!logging() || disabled('log-skill')) return;
    const input = readInput();
    if (harness(input) !== 'claude' || input.tool_name !== 'Skill') return;
    const skill = skillName(input);
    if (skill) record({ h: 'claude', kind: 'skill', skill });
  });
}

module.exports = { skillName };
