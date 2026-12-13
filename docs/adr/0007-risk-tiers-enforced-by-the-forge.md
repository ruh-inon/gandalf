# 0007. Risk tiers are advice from the review; the forge enforces them

- Status: Accepted
- Date: 2026-12-13
- Links: [ADR 0001](0001-borrow-practices-not-packs.md) (rejected list: approval stays with people), `skills/code-review/review-modes.md`, `skills/setup-project/forge-guards.md`, `skills/setup-project/ci-checks.yml`

## Context

`code-review` treated every diff the same way, apart from a light mode for tiny ones and a high-stakes paragraph. A docs fix and a payment migration got one verdict shape, and nothing said how many people should look. 0.9.0 added a review tier (CI, one person, two people) as advice in the report. Advice is easy to skip: Gandalf's hooks fail open, an agent can work around a skill's words, and the person merging may never read the report.

The December 2026 vision audit asked for risk tiers that hold. The question was where they should hold.

## Decision

1. `code-review` gives every diff a risk tier, **low**, **standard** or **high**, from the paths and kind of change. The tier picks the review mode (light, full panel, full panel plus the high-stakes round with mutation testing) and says how many people should review: CI alone, one, or two.
2. The tier is advice from the review. Gandalf never approves, merges or changes repo settings, so it can't enforce it.
3. Enforcement lives in the forge: `CODEOWNERS` for the high-tier paths and a branch ruleset that requires a pull request, code owner review and the CI checks. `setup-project` drafts them (`forge-guards.md`, `ci-checks.yml`); the user applies them.

## Consequences

- Easier: a reviewer sees at once how much a change needs; the ruleset holds whatever tool or person sends the change, including ones without Gandalf.
- Harder: someone with admin rights has to apply the ruleset, and keep CODEOWNERS current as paths move. Gandalf can only draft.
- The CI template pins every action by commit sha and gitleaks by checksum, so moving a pin is a reviewed change in each repo. Old pins go stale; `setup-project` checks for newer ones before offering the file.
- Not done: auto-approval by tier. It stays rejected (ADR 0001): approval stays with people.
