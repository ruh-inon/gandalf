# Forge guards

Gandalf's hooks are a seatbelt: they fail open, and an agent or a person can work around them. What holds is the forge, where the code is merged. `setup-project` drafts these three for the repo; the user reviews each and applies the settings themselves. Gandalf never changes a repo's settings, and enforcement stays with the forge, never with the agent ([ADR 0007](../../docs/adr/0007-risk-tiers-enforced-by-the-forge.md)).

`code-review`'s risk tier says how many people a change needs: CI alone for docs, one person for code, two for the high tier (auth, payments, secrets, migrations, data deletes, infrastructure, CI, rule files). These settings make that more than advice.

## 1. CODEOWNERS for the high-tier paths

Draft `.github/CODEOWNERS` from the paths this repo really has, and ask the user who owns each; never guess a person or a team. One pattern per line, then its owners. The last matching line wins, so put the broad lines first.

```
# High-tier paths need their owner's review (code-review's high tier).
/.github/                     @acme/platform
/infra/                       @acme/platform
/db/migrations/               @acme/data
/src/auth/                    @acme/security
/AGENTS.md                    @acme/leads
/memory-bank/standards.md     @acme/leads
```

An owner must have write access to the repo, or GitHub ignores the line. A CODEOWNERS file only asks for a review until the ruleset below requires one.

## 2. A branch ruleset on the default branch

On GitHub: Settings, Rules, Rulesets, New branch ruleset. Target the default branch, and `release/*` if the team has release branches. Turn on:

- **Restrict deletions** and **Block force pushes.**
- **Require a pull request before merging**, with one required approval (two where most changes are high tier), **Dismiss stale pull request approvals when new commits are pushed**, **Require review from Code Owners**, and **Require approval of the most recent reviewable push**.
- **Require status checks to pass**: the repo's own gates (the ones in `AGENTS.md`), plus `Secret scan (gitleaks)` and `Dependency scan (OSV-Scanner)` once `gandalf-checks` has run once.

Keep the bypass list empty, or admins only. On GitLab, the same comes from protected branches and, on Premium, code owner approval.

## 3. CI checks

`ci-checks.yml` next to this file, copied to `.github/workflows/gandalf-checks.yml`. Three jobs, each pinned to a full commit sha:

- **Secret scan:** gitleaks over the commits in the pull request. A finding means a secret reached git history: rotate it, then remove it.
- **Dependency scan:** OSV-Scanner over the lockfiles. It fails on any known vulnerability, old ones included, so on an older repo expect a first round of upgrades.
- **Floor guard:** the same `floor-guard.js` that `code-review` runs. Its findings need a person to judge them, and some are fine with a written reason, so leave it visible but not required.

The first pull request that adds the workflow is flagged by the floor guard itself, since it changes CI. That's expected: a person reviews it.

Before offering the file, check for newer releases of each action and of gitleaks, and pin the new sha and checksum if there are.
