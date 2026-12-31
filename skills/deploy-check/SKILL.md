---
name: deploy-check
description: Pre-deployment readiness check - gates green, migrations safe and ordered, config and secrets present, feature flags, backwards compatibility, observability and SLO, rollout and rollback plan, comms. Produces a go/no-go with evidence and keeps the service's runbook current. Use before any release or production deploy.
phase: ship
---

# Deploy check

Output: a go / no-go checklist with evidence, and the service's runbook, `memory-bank/runbooks/<service>.md`, written or brought up to date from `runbook-template.md` next to this file (step 10). Save the checklist to `memory-bank/runbooks/releases/YYYY-MM-DD-<slug>.md` if the user wants a record.

## Check each, with evidence

1. **Build and gates:** CI green on the exact commit being deployed; quote the run. CI runs every gate in `AGENTS.md`, and the default branch requires those checks before a merge; a gate CI skips or a branch that doesn't require it is a finding. Run the floor guard `../code-review/floor-guard.js` (relative to this skill's folder) with node from the repo root, `--base <last-release-tag>`: every finding fixed or justified.
2. **Review and Done:** `gandalf:code-review` done on the commit being deployed (commits after it get reviewed too, in the mode `../code-review/review-modes.md` picks for them); Critical and High security findings closed. The change meets the Definition of Done in `memory-bank/standards.md` (the same list every time; acceptance criteria are `gandalf:gap-check`'s job).
3. **Database:** migrations are backwards compatible with the running version (expand, then migrate, then contract). Locking risk on large tables checked. Ordered correctly relative to code. Rollback or forward-fix path written.
4. **Contracts:** API and event changes are additive, or consumers are updated first. Versioning respected.
5. **Config and secrets:** every new setting exists in each target environment; secrets are in the secret store, never in the repo or image.
6. **Feature flags:** risky behaviour behind a flag, default off, with an owner and a removal date.
7. **Observability:** new failure paths log with context; metrics and alerts exist for the new behaviour; dashboards updated. A user-facing service has an SLO (from the spec) and an alert on it. Know what "healthy" looks like after deploy.
8. **Rollout:** strategy (canary, percentage, blue-green), who watches, for how long, and the stop signal.
9. **Rollback:** exact steps, tested or at least dry-run; data implications of rolling back.
10. **Runbook and comms:** the runbook covers this release (new alerts, settings, dependencies, rollback steps); with none yet, draft one and show it. On-call knows; QA sign-off; PM, PO and support informed of user-visible changes (`gandalf:update`).

## Output

- **Go**, **Go with conditions** (list them), or **No-go** (list blockers).
- Anything you couldn't verify, stated plainly.

## Rules

- Never run a deploy, migration or infrastructure apply yourself unless the user explicitly asks; this skill checks readiness.

Next: deploy; then `superpowers:finishing-a-development-branch`. If it goes wrong, `gandalf:qa-fix` and its postmortem.
