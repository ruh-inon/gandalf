---
type: postmortem
status: Draft        # Draft | Reviewed
severity:            # S1 | S2, or "rollback"
date: YYYY-MM-DD
links: []            # the patch item, QA note, PRs, the alert
---

# Postmortem: <what users saw, in a few words>

Blameless: describe what the system and the process allowed, never who slipped. People acted on what they knew at the time.

## Summary
<Two or three sentences: what broke, for whom, for how long, and how it ended.>

## Impact
- Users or customers affected:
- Duration (first bad event to recovery):
- Data lost or wrong, and whether it was repaired:
- SLO or error budget spent:

## Timeline (UTC)
| Time | What happened | How we knew |
|---|---|---|

## How it was detected
<An alert, a customer, a teammate? How long from the first bad event to someone knowing?>

## Root cause and why it escaped
<The cause, then each check that could have caught it and why it didn't: no test, a wrong assumption, a gap between environments, a missing alert.>

## What went well
-

## Action items
Each one names the check that would have caught this, so the next one is caught by a machine, not a memory. Each becomes a patch item with an owner.

| Action | The check it adds | Owner | Patch item |
|---|---|---|---|
