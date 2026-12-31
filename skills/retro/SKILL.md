---
name: retro
description: Turn repeated agent mistakes into checks. Reads a session, recent commits, reverts and review comments, groups the mistakes into classes, and fixes each at the highest level that works (structure, types, a check, a test, then words). Use after a rough session or when you keep correcting the same thing.
disable-model-invocation: true
phase: learn
---

# Retro

Goal: the next agent can't repeat this session's mistakes. Change the environment, not just the code.

Adapted from mattpocock/skills `retro` and cursor/plugins pstack `correct` (both MIT).

## 1. Gather evidence

Read the session the user names (default: this one), then recent commits, reverts, review comments and the user's corrections. Note each mistake and where it happened. Don't guess at sessions you can't read.

If the usage log is on (`GANDALF_LOG=1`), run `node usage-report.js --since 14` next to this file. A rule that keeps firing on harmless commands is a false alarm to fix; a skill that never loads is a candidate to cut.

## 2. Group into classes

A class is one kind of mistake: "called the database from a controller", "edited generated code", "took 20 tool calls to find the config". It counts once it has happened twice, or once if it was costly (data, security, a broken main).

## 3. Fix each class at the highest level that works

1. **Structure.** One owner per piece of state, one supported way per task. Hide internals so the wrong import fails. Delete the old way an agent would copy.
2. **Types.** Make the bad state impossible to write.
3. **A check whose error names the fix:** a lint rule, a pre-commit hook, a CI job or a Gandalf hook rule. Read the repo's existing check command first; a check that exists but isn't wired or is broken is the finding. If the pattern is already common, fail only on new cases.
4. **A test** that fails on the real past mistake.
5. **Words, last, and only for judgement calls:** a rule in `memory-bank/standards.md`, which the reviewer enforces (the implementer is under the most context pressure), or a pointer in `AGENTS.md`. Keep `AGENTS.md` to navigation pointers; every line costs context in every session.

Also look for:
- **Navigation:** the agent took long to find something. Add a pointer.
- **Missing information:** logs, a schema or a runbook the agent couldn't reach.
- **Tool economy:** expensive or repeated calls a small script would replace.
- **Dead rules:** instructions that changed nothing. Remove them. A hook or deny rule that only encodes a preference goes too.
- **Still in the loop:** each approval the user had to give and each correction they repeated. Turn it into a deny rule, a trusted domain for the tool's auto mode or sandbox, or a CI check, so the next run doesn't need them.

## 4. Report, then fix with the user's OK

Rank the classes by cost. For each: the evidence (file:line, commit or session moment), the level you picked, and why a higher level doesn't work. When the user agrees, fix the top classes one commit each and prove each new check fails on the real past mistake. An exception to a check sits on the offending line with a reason.

If the fix belongs in Gandalf itself (a skill misfired, a hook missed something), write it up as a change for the Gandalf repo instead of editing the installed plugin.

## Rules

- Blame the environment, never the person.
- No new skill or rule without an observed failure behind it.

Next: `gandalf:code-review` on the fixes.
