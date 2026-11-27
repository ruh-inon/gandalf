---
name: adr
description: Record an architecture decision as an append-only ADR in docs/adr/ (context, options, decision, consequences). Supersede, never edit an accepted ADR. Use when a decision is costly to reverse, cross-team, or sets a precedent.
phase: design
---

# Architecture Decision Record

Output: `docs/adr/NNNN-<slug>.md` from `${CLAUDE_PLUGIN_ROOT}/templates/adr.md`. Use the repo's existing ADR folder and format if it has one.

## Steps

1. **Number it.** Next free four-digit number in the ADR folder.
2. **Write it short:** one screen, plain language.
   - Context: the forces and constraints, linking the spec and design note.
   - Options considered, with one line on why each lost.
   - Decision: one or two sentences, in active voice ("We will...").
   - Consequences: what gets easier, what gets harder, what we now must do (migrations, runbooks, monitoring).
   - Status: `Proposed`, until the user accepts it.
3. **Link both ways.** The ADR links its spec and design; add the ADR link to them.
4. **Superseding:** never edit an accepted ADR's decision. Write a new ADR, set the old one's status to `Superseded by NNNN`, and link both ways.

## Rules

- One decision per ADR.
- An ADR records a decision made, not a wish. If it isn't decided, it belongs in the design note.

Next: `superpowers:writing-plans` or `gandalf:tickets`.
