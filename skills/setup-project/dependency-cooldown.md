# Dependency cooldown

A new release of a dependency waits 7 days before installs and update pull requests pick it up. Most malicious releases are found and pulled within days, so the wait keeps them out of the repo without anyone watching. Offer it on its own yes, and write only what the user agrees to.

## Before you write anything

- Write it only for the package managers this repo really uses: a lockfile or config file is the evidence.
- Check the version the team and CI run. An older version ignores the line without a word, which looks safe and isn't. If CI runs an older one, say so and offer the line anyway, marked `(inferred - confirm)`.
- Merge into the existing file. Never lower a stricter value already there.
- An urgent security fix can't wait 7 days: a person overrides the setting for that one install and says so in the pull request.

## Package managers (checked December 2026)

| Manager | File | Line | Works from |
|---|---|---|---|
| npm | `.npmrc` | `min-release-age=7` (days) | npm 11.10 |
| pnpm | `pnpm-workspace.yaml` | `minimumReleaseAge: 10080` (minutes) | pnpm 10.16; pnpm 11 waits one day by default |
| Yarn | `.yarnrc.yml` | `npmMinimalAgeGate: 10080` (minutes, as a number: Yarn ignores a string like `"7d"`) | Yarn 4.10 |
| Bun | `bunfig.toml` | `minimumReleaseAge = 604800` (seconds) under `[install]` | Bun 1.3 |
| uv | `pyproject.toml` under `[tool.uv]`, or at the top of `uv.toml` if the repo has one (uv then ignores `[tool.uv]`) | `exclude-newer = "7 days"` | uv 0.9.17 |

Go modules, Maven, Gradle and NuGet have no client setting for this; there the update bot below is the only wait. Gandalf doesn't write a line for pip (`--uploaded-prior-to`, relative from pip 26.1) or Poetry (`solver.min-release-age`, from 2.4): add one by hand after checking the team's version and the tool's docs.

## Update bots

If the repo has Dependabot (`.github/dependabot.yml`), add a `cooldown` next to `schedule` in each `updates` entry. Security updates skip it, as they should.

```yaml
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    cooldown:
      default-days: 7
```

If it has Renovate, add these to its config, so a pull request waits until the release is 7 days old:

```json
{
  "minimumReleaseAge": "7 days",
  "internalChecksFilter": "strict"
}
```

Don't add a bot the repo doesn't have; that is the team's call.
