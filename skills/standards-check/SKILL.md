---
name: standards-check
description: Audit a module, service or whole repo (not just a diff) against the project's coding standards and its own architecture style in memory-bank/standards.md, plus a stack-agnostic baseline, and report drift with a prioritised fix list. Use for periodic health checks, onboarding a codebase, or before a refactor.
phase: review
---

# Standards check

For a single diff, use `gandalf:code-review` instead. This skill looks at code at rest.

## Steps

1. **Load the rules.** `memory-bank/standards.md` (with its `Style:` line), `AGENTS.md` or `CLAUDE.md`, ADRs that set patterns, and lint or architecture-test config. Then that style's section in `../standards-detect/architecture-styles.md` and the floor in `../standards-detect/best-practices.md`; project rules win. If `memory-bank/standards.md` is missing or has no style, offer `gandalf:standards-detect` first. Never audit against a style the code doesn't use.
2. **Set the scope** with the user: a path, a module, a service or the whole repo. For a large scope, split by module and run `gandalf:standards-reviewer` subagents in parallel (in Codex, brief each with `../../agents/standards-reviewer.md`).
3. **Check structure first,** against the recorded style (per module when mixed): module boundaries and dependency direction, layering, where business logic lives, shared-code abuse, cyclic dependencies.
4. **Then patterns:** error handling, validation location, transactions, config and secrets, logging and metrics, API conventions, testing approach, naming.
5. **Measure drift, don't nitpick.** Group findings by rule and count occurrences. Show two or three representative file:line examples each.
6. **Report:**
   - Score by area: `Follows`, `Drifting`, `Broken`.
   - Top fixes, ordered by risk then effort, each sized (S/M/L).
   - Rules that look wrong or outdated: maybe the code is right and `memory-bank/standards.md` should change.
   - Checks that could be automated so this doesn't regress: a lint rule, or the ecosystem's architecture test from the table in `architecture-styles.md`.

## Rules

- The project's documented standards win over general best practice.
- Report; don't refactor unless the user asks.

Next: `gandalf:tickets` for the fix list, or `gandalf:adr` if a standard should change.
