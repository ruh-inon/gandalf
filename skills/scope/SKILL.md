---
name: scope
description: Write a one-page spec that defines scope - problem, users, acceptance criteria, non-goals, non-functional requirements, risks - and offer a flow preview (clickable HTML or Mermaid) for a multi-step flow. Saves to memory-bank/specs/. Use when an ask needs a written agreement on what "done" means, or a flow walked through, before building.
phase: shape
---

# Scope a feature

Output: `memory-bank/specs/YYYY-MM-DD-<slug>.md` from `spec-template.md` next to this file, plus a to-do item that links it (`gandalf:memory`'s `new todo`).

## Steps

1. **One spec per feature.** Look for one first: `memory-bank/specs/`, and a design `superpowers:brainstorming` wrote (`docs/superpowers/specs/`). If one exists, fill in that file in place, adding the sections below that it lacks, and link it from the to-do; move it into `memory-bank/specs/` only if the user agrees. Never start a second.
2. **Gather.** Use what the conversation, ticket and code already say. If the problem, the user or "done" is still unclear, run `gandalf:grill` first instead of guessing.
3. **Write the spec.** Keep it to about one page:
   - Problem, from the user's side, and why now.
   - Users and the stories that matter, numbered.
   - **Acceptance criteria**, numbered `AC-1, AC-2...`, each testable by QA without reading code (Given / When / Then where it helps).
   - **Non-goals.** What this explicitly won't do.
   - **Non-functional requirements:** performance targets, security and privacy, availability, data retention, accessibility. Only the ones that apply, each with a number or a clear test. A user-facing service gets a service level objective: what good looks like, the target and the window ("99.9% of checkouts succeed over 28 days").
   - Dependencies, risks and open questions, each with an owner.
4. **Check it.** Every AC is observable and testable. No AC hides two behaviours. No implementation detail unless it is a real constraint.
5. **Show it** and ask the user to confirm or edit. Status stays `Draft` until they do.
6. **Offer a flow preview** in that same round when the feature has two or more screens, three or more steps across two or more components, or something with its own states. Never for a hotfix, tweak or patch. Build it only on a yes, following `flow-preview.md` next to this file. On a no, set `preview: declined` in the spec and don't offer again.

## Rules

- AC IDs are stable: never renumber; mark removed ones `~~AC-3~~ (dropped: reason)`.
- Link the spec from any ticket, plan, ADR or PR built from it.

Next: `gandalf:design` only if the change is costly to reverse (architecture, data, contracts), else `superpowers:writing-plans`. For QA, `gandalf:qa-test-plan`.
