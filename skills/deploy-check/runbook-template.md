---
type: runbook
service: <name>
owner: <team or person>
updated: YYYY-MM-DD
---

# Runbook: <service>

What someone on call at 2am needs, in the order they need it. Keep it current: `deploy-check` updates it at every release that changes any of this.

## What it does
<One or two sentences, and who depends on it.>

## Healthy looks like
- SLO: <target and window, from the spec>
- Dashboards:
- Key metrics and their normal range:

## Alerts
| Alert | What it means | First thing to check |
|---|---|---|

## Deploy
- How it ships (pipeline, job, command):
- Rollout (canary, percentage, blue-green), who watches and for how long:
- The stop signal:

## Roll back
- Exact steps:
- Data to check after a rollback (migrations, queues, caches):

## Dependencies
| Depends on | If it's down |
|---|---|

## Known failure modes
| Symptom | Likely cause | Fix |
|---|---|---|

## Escalation
- On call:
- Owners of the dependencies above:
