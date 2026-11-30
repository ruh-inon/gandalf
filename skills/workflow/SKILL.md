---
name: workflow
description: Start here for any software task in a project that uses Gandalf. Maps the request to the right phase and skill (scope, grill, design, plan, build, review, QA, deploy, update). Use when unsure which skill applies or when starting new work.
phase: start
---

# Gandalf workflow

Pick the phase that matches the request, run its skill, then follow the "Next" line at the end of that skill. Size the process to the change: skip phases that add nothing for a small one, never skip Review or Verify.

Names: `gandalf:<skill>` is `/gandalf:<skill>` in Claude Code, `/<skill>` in Cursor and `$gandalf:<skill>` in Codex. Same for `superpowers:<skill>`.

| Phase | When | Skill |
|---|---|---|
| Shape | An idea, ask or ticket is fuzzy | `superpowers:brainstorming`, then `gandalf:grill` |
| Scope | Need a written agreement on what "done" means | `gandalf:scope` |
| Design | Change touches architecture, data, contracts, or is costly to reverse | `gandalf:design`, then `gandalf:adr` |
| Threat model | New endpoint, integration, auth path or data flow | `gandalf:security-review` (threat-model mode) |
| Plan | Spec is agreed, work must be broken down | `superpowers:writing-plans`; for work handed to people, `gandalf:tickets` |
| Build | Writing code | `superpowers:subagent-driven-development` or `superpowers:executing-plans`, always with `superpowers:test-driven-development` |
| Delegate | Design is settled and what's left is mechanical, or cost matters | `gandalf:delegate` |
| Debug | Something is broken | `superpowers:systematic-debugging` |
| Verify | Before claiming done | `superpowers:verification-before-completion` |
| Review | Any diff before merge | `gandalf:code-review` (runs standards, spec, security, tests in parallel) |
| Gap check | "Did we build everything the spec asked?" | `gandalf:gap-check` |
| Standards | "Does this module follow our patterns?" (not just the diff) | `gandalf:standards-check` |
| Security | Deep audit of a diff, module or service | `gandalf:security-review` |
| Stack pack: Java | A Java or Spring Boot review or module audit | `gandalf:java-spring-hexagonal-review` (`gandalf:code-review` adds it on Java diffs; the project's standards win) |
| QA | Test plan from a spec | `gandalf:qa-test-plan` |
| QA fix | A bug report from QA or production | `gandalf:qa-fix` |
| Ship | Before a deploy or release | `gandalf:deploy-check`, then `superpowers:finishing-a-development-branch` |
| Communicate | Someone outside engineering needs to know | `gandalf:update` |
| Learn | The same mistake keeps coming back | `gandalf:retro` (the user runs it) |
| Remember | A decision, work started, merged or dropped, end of session | `gandalf:memory` |

## Where things live in a project

Every skill reads and writes the project's memory bank. `gandalf:memory` creates it once the user says yes, keeps the tables current and archives finished work:

```
memory-bank/
  now.md            # read first: focus, in flight, blocked, next (40 lines max)
  standards.md      # coding standards, patterns, layering rules (the source for standards checks)
  decisions.md      # D-001... every decision; big ones link an ADR
  todo.md           # T-001... features, change requests, tweaks
  patches.md        # P-001... hotfixes, bugs, follow-ups, debt
  done.md           # finished in the last 14 days
  specs/ design/ adr/ plans/ tickets/ qa/   # docs for open work
  runbooks/         # deploy, rollback, operations
  archive/          # finished rows by month, and their docs
```

If `memory-bank/` is missing, offer `gandalf:setup-project` (or `gandalf:memory`) once. Don't create it yourself: the user says yes first, and picks whether it's committed or kept out of git. Until then, hand docs over in the chat.

## Rules for every phase

- Read the project's `AGENTS.md` (or `CLAUDE.md`) and `memory-bank/standards.md` before writing code or reviewing.
- Trace work to a spec, ticket or ADR. If none exists, say so; don't invent IDs.
- At checkpoints (a decision, work started, merged or dropped, end of session) update the bank with `gandalf:memory`.
- Ask before anything destructive or outward-facing (deploys, data deletes, publishing, messages).
