---
name: scope
description: Write a one-page spec that defines scope - problem, users, acceptance criteria, non-goals, non-functional requirements, risks. Saves to memory-bank/specs/. Use when an ask needs a written agreement on what "done" means before planning or building.
phase: shape
---

# Scope a feature

Output: `memory-bank/specs/YYYY-MM-DD-<slug>.md` from `spec-template.md` next to this file, plus a to-do item that links it (`gandalf:memory`'s `new todo`).

## Steps

1. **Gather.** Use what the conversation, ticket and code already say. If the problem, the user or "done" is still unclear, run `gandalf:grill` first instead of guessing.
2. **Write the spec.** Keep it to about one page:
   - Problem, from the user's side, and why now.
   - Users and the stories that matter, numbered.
   - **Acceptance criteria**, numbered `AC-1, AC-2...`, each testable by QA without reading code (Given / When / Then where it helps).
   - **Non-goals.** What this explicitly won't do.
   - **Non-functional requirements:** performance targets, security and privacy, availability, data retention, accessibility. Only the ones that apply, each with a number or a clear test.
   - Dependencies, risks and open questions, each with an owner.
3. **Check it.** Every AC is observable and testable. No AC hides two behaviours. No implementation detail unless it is a real constraint.
4. **Show it** and ask the user to confirm or edit. Status stays `Draft` until they do.

## Rules

- AC IDs are stable: never renumber; mark removed ones `~~AC-3~~ (dropped: reason)`.
- Link the spec from any ticket, plan, ADR or PR built from it.

Next: `gandalf:design` if architecture is affected, else `superpowers:writing-plans`. For QA, `gandalf:qa-test-plan`.
