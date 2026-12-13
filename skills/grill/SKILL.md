---
name: grill
description: Gandalf's default way to ask the user anything - short rounds of questions, each with options and a recommended pick, until nothing is guessed. Use before any task when what the user wants or why isn't certain, whenever a decision is unclear or you need their input, and when they say "grill me" or want a plan pressure-tested.
phase: shape
---

# Grill

Adapted from mattpocock/skills `grilling` and `domain-modeling` (MIT).

Grilling is how Gandalf asks the user anything: questions with options and a recommended pick, in short rounds, until nothing is guessed. It is the default, not a special mode, and it holds inside other skills too, `superpowers:brainstorming` included.

## When

- **Before any task.** Can you say, without guessing, what the user actually wants (the result they'd call done) and why (the outcome behind the ask)? If their words, the project and the code make both certain, start. If not, or you have any other question for them, grill first.
- **During a task.** A decision that isn't clear, or an input only the user has, stops the work for a round. Don't pick for them and carry on.
- **On request.** "Grill me", or a plan, design or scope to pressure-test: a full grill (step 3).
- **Grill or brainstorm, not both.** An open idea that needs exploring goes to `superpowers:brainstorming`, asked in this format; a clear ask with gaps gets a grill. Don't run one after the other on the same idea.

## How

1. **Find facts yourself.** Read the code, docs, ADRs and specs before asking. Never ask the user for something you can look up, or reopen what they've already decided; dispatch a subagent for anything slow and keep asking the questions that don't depend on it.
   When an answer contradicts the code, an ADR or `memory-bank/standards.md`, say so with the file and ask which is right. Don't silently pick one.
2. **Ask in rounds, always with options.** The open decisions form a **design tree**: each one branches into the decisions that hang off it, and the frontier is every decision whose prerequisites are settled. Ask up to four of them a round, most important first, in plain words:

   ```
   ❓ Q1 - <title>: <one plain question>
      a) <option> (recommended): <why, in a few words>
      b) <option>
      c) <option>
   ```

   Two to four options, your pick first. For a question about what they want or why, the options are your best readings of it. When several can apply, make it a short checklist with your picks ticked. The user answers with letters (`1a 2c`), `yes` for every recommended option, or their own words, which always count. Where the tool has its own question prompt with choices, use it.
   Settled answers unlock new questions, so recompute the frontier after each round. A question that depends on another open one waits.
3. **For a full grill, cover the angles a principal engineer would:** users and the real problem, scope and non-goals, failure modes, data integrity, security and privacy, scale at 10x and 100x, operability (logs, metrics, on-call), migration and rollback, cost, who else is affected (QA, DevOps, UX, other teams).
4. **Stop when the frontier is empty, and act only on a yes.** A pick is the user's yes for that question; silence or a skipped prompt is not, so don't act on your own recommendation. If they tell you to go with your picks, do, and list the calls you made. After a full grill, summarise the decisions, mark the ones that need an ADR (see `gandalf:adr` for the test) and wait for the user to confirm the list. If nobody can answer (a headless run, a subagent), stop and report the open questions with their options.

Next: the task you were on. After a full grill, `gandalf:scope` to write it down, or `gandalf:design` if architecture is open.
