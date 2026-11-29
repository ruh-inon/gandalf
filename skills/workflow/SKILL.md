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
| Debug | Something is broken | `superpowers:systematic-debugging` |
| Verify | Before claiming done | `superpowers:verification-before-completion` |
| Review | Any diff before merge | `gandalf:code-review` (runs standards, spec, security, tests in parallel) |
| Gap check | "Did we build everything the spec asked?" | `gandalf:gap-check` |
| Standards | "Does this module follow our patterns?" (not just the diff) | `gandalf:standards-check` |
| Security | Deep audit of a diff, module or service | `gandalf:security-review` |
| QA | Test plan from a spec | `gandalf:qa-test-plan` |
| QA fix | A bug report from QA or production | `gandalf:qa-fix` |
| Ship | Before a deploy or release | `gandalf:deploy-check`, then `superpowers:finishing-a-development-branch` |
| Communicate | Someone outside engineering needs to know | `gandalf:update` |
| Learn | The same mistake keeps coming back | `gandalf:retro` (the user runs it) |

## Where things live in a project

`gandalf:setup-project` creates this once per repo. Every skill reads and writes here:

```
docs/
  standards.md      # coding standards, patterns, layering rules (the source for standards checks)
  specs/            # one spec per feature: YYYY-MM-DD-<slug>.md
  design/           # design notes
  adr/              # NNNN-<slug>.md, append-only
  plans/            # implementation plans (superpowers writes here too)
  tickets/          # T-NNNN-<slug>.md
  qa/               # test plans and bug reports
  runbooks/         # deploy, rollback, operations
```

If `docs/` is missing, offer `gandalf:setup-project` once, then continue with sensible defaults.

## Rules for every phase

- Read the project's `AGENTS.md` (or `CLAUDE.md`) and `docs/standards.md` before writing code or reviewing.
- Trace work to a spec, ticket or ADR. If none exists, say so; don't invent IDs.
- Ask before anything destructive or outward-facing (deploys, data deletes, publishing, messages).
