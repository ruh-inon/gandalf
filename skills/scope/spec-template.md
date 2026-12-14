---
type: spec
status: Draft        # Draft | Agreed | Done
owner:
date: YYYY-MM-DD
links: []            # tickets, design, ADRs, PRs
preview:             # flow preview: draft | approved by <name> YYYY-MM-DD | superseded | declined
---

# <Feature name>

## Problem
<Who has the problem, what it is, why now.>

## Users and stories
1. As a <role>, I want <capability>, so that <benefit>.

## Acceptance criteria
- **AC-1** Given <context>, when <action>, then <observable result>.
- **AC-2** ...

## Non-goals
- <What this will not do.>

## Non-functional requirements
- **NFR-1** Performance: <e.g. p95 < 300 ms at 200 rps>
- **NFR-2** Security/privacy: <...>
- **NFR-3** Availability/durability: <...>
- **SLO** (user-facing services): <what good looks like> for <target, e.g. 99.9%> of <events> over <window, e.g. 28 days>. Measured by <metric or query>.

## Dependencies, risks, open questions
| Item | Type | Owner | Status |
|---|---|---|---|
