#!/usr/bin/env node
'use strict';
// Counts what Gandalf's opt-in usage log (GANDALF_LOG=1, ~/.gandalf/log.jsonl) recorded: how often each guard rule
// fired and what it decided, per tool, and which skills loaded. Read-only, no network.
//   node usage-report.js [--since 14] [--file path]     --since takes days or a date (2026-12-01)
const fs = require('fs');
const os = require('os');
const path = require('path');

function args(argv) {
  const out = { file: path.join(os.homedir(), '.gandalf', 'log.jsonl'), since: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--file') out.file = argv[(i += 1)];
    else if (argv[i] === '--since') {
      const v = argv[(i += 1)] || '';
      out.since = /^\d+$/.test(v) ? new Date(Date.now() - Number(v) * 86400000) : new Date(v);
      if (Number.isNaN(out.since.getTime())) throw new Error(`--since takes days or a date, not "${v}"`);
    }
  }
  return out;
}

function entries(file, since) {
  const lines = [];
  for (const f of [`${file}.1`, file]) {
    try {
      lines.push(...fs.readFileSync(f, 'utf8').split('\n'));
    } catch {
      // that file isn't there
    }
  }
  return lines.flatMap((line) => {
    try {
      const e = JSON.parse(line);
      return e && typeof e === 'object' && (!since || new Date(e.t) >= since) ? [e] : [];
    } catch {
      return [];
    }
  });
}

function report(list) {
  const count = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  const checks = new Map();
  const rules = new Map();
  const skills = new Map();
  const sessions = new Set();
  for (const e of list) {
    if (e.session) sessions.add(e.session);
    if (e.kind === 'skill') count(skills, e.skill);
    else {
      count(checks, `${e.h} ${e.kind} ${e.decision}`);
      for (const r of e.rules || []) count(rules, `${r} -> ${e.decision}${e.fellBack ? ' (fell back)' : ''}${e.silent ? ' (silent)' : ''} in ${e.h}`);
    }
  }
  const table = (title, map) => {
    if (!map.size) return [];
    const rows = [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [`${title}`, ...rows.map(([k, n]) => `  ${String(n).padStart(6)}  ${k}`), ''];
  };
  if (!list.length) return 'Nothing logged yet. Turn the log on with GANDALF_LOG=1 in the environment the agent starts from.';
  const first = list.reduce((a, e) => (e.t < a ? e.t : a), list[0].t);
  const last = list.reduce((a, e) => (e.t > a ? e.t : a), list[0].t);
  return [
    `${list.length} entries from ${sessions.size} sessions, ${first.slice(0, 10)} to ${last.slice(0, 10)}`,
    '',
    ...table('Checks (tool, kind, decision)', checks),
    ...table('Rules that fired', rules),
    ...table('Skills loaded (Claude Code only)', skills),
  ].join('\n');
}

if (require.main === module) {
  try {
    const { file, since } = args(process.argv.slice(2));
    console.log(report(entries(file, since)));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { entries, report };
