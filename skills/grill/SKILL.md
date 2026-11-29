---
name: grill
description: Relentless, structured interview that stress-tests a plan, design, scope or idea until nothing is silently assumed. Use when the user says "grill me", wants to pressure-test a decision, or before committing to a design or spec.
phase: shape
---

# Grill

Adapted from mattpocock/skills `grilling` and `domain-modeling` (MIT).

Interview the user until you reach a shared understanding. Map the work as a **design tree**: every decision branches into the decisions that hang off it.

## How

1. **Find facts yourself.** Read the code, docs, ADRs and specs before asking. Never ask the user for something you can look up; dispatch a subagent for anything slow and keep asking the questions that don't depend on it.
   When an answer contradicts the code, an ADR or `memory-bank/standards.md`, say so with the file and ask which is right. Don't silently pick one.
2. **Ask in rounds.** The frontier is every decision whose prerequisites are settled. Ask the whole frontier at once, numbered, each with your recommended answer, worded so "yes" accepts it:

```
❓ Q1 - <title>: <question, options if any>
➡️ <recommended answer>
```

3. **Recompute after each round.** Settled answers unlock new questions. A question that depends on another open question waits for a later round.
4. **Cover the angles a principal engineer would:** users and the real problem, scope and non-goals, failure modes, data integrity, security and privacy, scale at 10x and 100x, operability (logs, metrics, on-call), migration and rollback, cost, who else is affected (QA, DevOps, UX, other teams).
5. **Stop when the frontier is empty.** Summarise the decisions as a list and mark the ones that need an ADR (see `gandalf:adr` for the test). Don't act on them until the user confirms.

Next: `gandalf:scope` to write it down, or `gandalf:design` if architecture is open.
