---
name: adr
description: Record an architecture decision as an append-only ADR in memory-bank/adr/ (context, options, decision, consequences). Supersede, never edit an accepted ADR. Use only when a decision is hard to reverse, would surprise a future reader, and came from a real trade-off.
phase: design
---

# Architecture Decision Record

Output: `memory-bank/adr/NNNN-<slug>.md` from `adr-template.md` next to this file, plus a decision item that links it (`gandalf:memory`'s `new decision`). If the repo keeps ADRs elsewhere in its own format, write there and link that file from the decision item.

## Steps

1. **Number it.** Next free four-digit number in the ADR folder.
2. **Write it short:** one screen, plain language.
   - Context: the forces and constraints, linking the spec and design note.
   - Options considered, with one line on why each lost.
   - Decision: one or two sentences, in active voice ("We will...").
   - Consequences: what gets easier, what gets harder, what we now must do (migrations, runbooks, monitoring).
   - Status: `Proposed`, until the user accepts it.
3. **Link both ways.** The ADR links its spec and design; add the ADR link to them.
4. **Superseding:** never edit an accepted ADR's decision. Write a new ADR, set the old one's status to `Superseded by NNNN`, and link both ways. Set the old decision item's `status:` to `superseded` and link the new one in its Why.

## Rules

- **Write one only when all three hold:** hard to reverse (changing it later costs real work), surprising without context (a future reader would ask "why this way?"), and a real trade-off (there were genuine alternatives). Miss one and a line in the design note is enough. This test is from mattpocock/skills `domain-modeling` (MIT).
- One decision per ADR.
- An ADR records a decision made, not a wish. If it isn't decided, it belongs in the design note.

Next: `superpowers:writing-plans` or `gandalf:tickets`.
