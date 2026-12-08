---
name: design
description: Architecture and system design for a feature or change - restate forces, compare 2-3 real options with trade-offs and numbers, check 10x/100x scale, failure modes, security and ops cost, then recommend. Saves to memory-bank/design/. Use for anything costly to reverse.
phase: design
---

# Design

Output: `memory-bank/design/YYYY-MM-DD-<slug>.md` from `design-template.md` next to this file. Once agreed, the recommendation gets a decision item that links the note (`gandalf:memory`'s `new decision`). For a big or contested decision, get a second opinion from the architect reviewer in a fresh-context subagent (the `gandalf:architect` agent; in Codex, brief a subagent with `../../agents/architect.md`) and reconcile.

## Steps

1. **Read before designing.** The spec, `memory-bank/standards.md` (its `Style:` line says the architecture in use), existing ADRs in `memory-bank/adr/`, and the real code around the change: modules, data model, contracts, deployment. The design must fit what exists; changing the style itself is an option to weigh here, never a default.
2. **Restate the forces.** Requirements (with AC IDs), constraints (budget, team skills, deadlines, compliance), and the quality attributes that matter most here: security, stability, performance, scalability, durability, operability.
3. **Offer 2-3 real options.** Include "do nothing / defer" when it's viable. For each option:
   - how it works, in a few lines or a small diagram;
   - what it costs: money, build effort, run and on-call effort;
   - behaviour at 10x and 100x load and data;
   - failure modes and blast radius, and how it degrades;
   - security impact (new trust boundaries, data exposure);
   - what it makes easy or hard later, and how reversible it is.
4. **Recommend one.** Give the one or two reasons that actually decide it, and what you give up.
5. **Specify enough to plan:** components and boundaries, interfaces and contracts (additive where possible), data model and migration path, observability (logs, metrics, alerts), rollout and rollback.
6. **Flag what needs an ADR** (hard to reverse, surprising without context, and a real trade-off; all three) and what needs `gandalf:security-review` in threat-model mode.

## Rules

- Prefer the boring option the team can operate at 2am. New infrastructure needs a reason that survives its run cost.
- Numbers beat adjectives: latency budgets, throughput, storage growth, cost per month.
- Show the trade-off honestly; don't stack the deck for the favourite.

Next: `gandalf:adr` for decisions, `gandalf:security-review` for new trust boundaries, then `superpowers:writing-plans`.
