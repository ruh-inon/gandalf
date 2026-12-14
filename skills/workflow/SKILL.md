---
name: workflow
description: Start here for any software task in a project that uses Gandalf. Maps the request to the right phase and skill (scope, grill, design, plan, build, review, QA, deploy, update). Use when unsure which skill applies or when starting new work.
phase: start
---

# Gandalf workflow

First be sure what the user wants and why; anything you'd have to guess, now or mid-task, ask with `gandalf:grill`. Then pick the phase that fits, run its skill and follow its "Next" line. Size the process to the change: skip phases that add nothing for a small one, never skip Review or Verify.

Names: `gandalf:<skill>` is `/gandalf:<skill>` in Claude Code, `/<skill>` in Cursor and `$gandalf:<skill>` in Codex. Same for `superpowers:<skill>`.

| Phase | When | Skill |
|---|---|---|
| Shape | An idea, ask or ticket is fuzzy | `gandalf:grill`; `superpowers:brainstorming` for an open idea. One of the two, not both |
| Scope | Need a written agreement on what "done" means, or a flow walked through first | `gandalf:scope` (one spec per feature) |
| Design | Change touches architecture, data, contracts, or is costly to reverse; or someone's design needs a review | `gandalf:design`, then `gandalf:adr` |
| Threat model | New endpoint, integration, auth path or data flow | `gandalf:security-review` (threat-model mode) |
| Plan | Spec is agreed, work must be broken down | `superpowers:writing-plans`; for work handed to people, `gandalf:tickets` |
| Build | Writing code | `superpowers:subagent-driven-development` or `superpowers:executing-plans`, always with `superpowers:test-driven-development` |
| Delegate | Design is settled and what's left is mechanical, or cost matters | `gandalf:delegate` |
| Debug | Something is broken | `superpowers:systematic-debugging` |
| Verify | Before claiming done | `superpowers:verification-before-completion` |
| Review | Any diff before merge | `gandalf:code-review` (runs standards, spec, security, tests in parallel) |
| Gap check | "Did we build everything the spec asked?" | `gandalf:gap-check` |
| Standards | Set or refresh standards from the code's real architecture | `gandalf:standards-detect` |
| Standards check | "Does this module follow our patterns?" (not just the diff) | `gandalf:standards-check` |
| Security | Deep audit of a diff, module or service | `gandalf:security-review` |
| Stack pack: Java | A Java or Spring Boot review or module audit | `gandalf:java-spring-hexagonal-review` (`gandalf:code-review` adds it on Java diffs; hexagonal rules only for hexagonal code; project standards win) |
| QA | Test plan from a spec | `gandalf:qa-test-plan` |
| QA fix | A bug report from QA or production; a postmortem after an incident | `gandalf:qa-fix` |
| Ship | Before a deploy or release; a service's runbook | `gandalf:deploy-check`, then `superpowers:finishing-a-development-branch` |
| Communicate | Someone outside engineering needs to know; a lead wants the team's week | `gandalf:update` |
| Learn | The same mistake keeps coming back | `gandalf:retro` (the user runs it) |
| Remember | A decision, work started, merged or dropped, end of session | `gandalf:memory` |

## Where things live in a project

Every skill reads and writes the project's memory bank, `memory-bank/`, laid out in `../memory/memory-bank-readme.md`. Read `focus.md` and your `now/` file first; `gandalf:memory` keeps the rest current.

If `memory-bank/` is missing, offer `gandalf:setup-project` (or `gandalf:memory`) once. Don't create it yourself: the user says yes first, and picks whether it's committed or kept out of git. Until then, hand docs over in the chat.

## Rules for every phase

- Read the project's `AGENTS.md` (or `CLAUDE.md`) and `memory-bank/standards.md` before writing code or reviewing.
- Trace work to a spec, ticket or ADR. If none exists, say so; don't invent IDs.
- One spec per feature: update the one `gandalf:scope` or `superpowers:brainstorming` wrote; never start a second. A design note only when the change is costly to reverse.
- At checkpoints, update the bank with `gandalf:memory`.
- If the build contradicts the agreed spec or its approved flow preview, say where. Small drift: fix the code, or the spec on the user's yes. Big drift: propose restarting from the spec on a new branch, keeping the old one.
- Ask before anything destructive or outward-facing (deploys, data deletes, publishing, messages).
