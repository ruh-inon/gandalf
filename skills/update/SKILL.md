---
name: update
description: Write a status or change update shaped for its audience - exec, lead, PM/PO, QA, DevOps, UI/UX or engineering - from specs, PRs, tickets and the conversation. Use when someone outside the code needs to know what changed, what's at risk, or what's needed from them.
argument-hint: "<audience> [topic]"
phase: communicate
---

# Update

Write for the reader named in the arguments. If none is given, ask once.

## Gather

Pull facts from the spec, tickets, merged PRs, ADRs, the test plan and the conversation. Never invent dates, numbers or names; mark unknowns as unknown.

For a lead's weekly view, start from the bank: run `node <this skill's folder>/../memory/memory-bank.js digest --since <date>` from the repo root. It lists what was decided, finished, started, blocked and waiting on a decision, plus each person's now file. Check it against merged PRs before you send.

## Shape by audience

| Audience | Lead with | Include | Leave out |
|---|---|---|---|
| exec | Outcome and risk in one line | Status (on track / at risk / blocked), the decision needed, impact on dates or cost | Implementation detail |
| lead | What moved and what's stuck | Decided, finished, started; blockers and who unblocks them; decisions waiting on the lead; who is on what | Per-commit detail |
| pm / po | What users get and when | Scope changes vs spec (AC IDs), trade-offs made, open product questions | Code-level detail |
| qa | What to test and where | Build or environment, changed areas, test plan link, known issues, regression areas | Rationale history |
| devops | What changes in prod | Migrations, config and secrets, flags, rollout and rollback, alerts, timing | Product rationale |
| ux | What the user will see | Screens and states changed, deviations from the design and why, items needing design input | Backend detail |
| eng | What changed and why | Design and ADR links, patterns to follow, gotchas, follow-ups | Exec framing |

## Style

- Open with the outcome or the ask. Short sentences. No jargon the reader doesn't use.
- One clear ask per update, with an owner and a date when one is needed.
- Draft only. Never send, post or email it unless the user explicitly says so.

Next: nothing; the user sends it.
