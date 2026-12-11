<p align="center">
  <img src=".github/assets/hero.svg" alt="A grey-robed wizard on a white horse rides toward the sunrise, staff raised" width="100%">
</p>

<h1 align="center">Gandalf</h1>

<p align="center">
  <b>Turn your AI coding agent into a disciplined teammate.</b><br>
  One workflow plugin for Claude Code, Cursor and Codex. It takes work from a fuzzy ask to a safe deploy,
  guards the risky stuff, and remembers your project between sessions.
</p>

<p align="center">
  <a href="https://github.com/ruh-inon/gandalf/actions/workflows/ci.yml"><img src="https://github.com/ruh-inon/gandalf/actions/workflows/ci.yml/badge.svg" alt="ci"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/works%20with-Claude%20Code%20%C2%B7%20Cursor%20%C2%B7%20Codex-5a4fcf" alt="Works with Claude Code, Cursor and Codex">
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#set-up-your-repo">Set up your repo</a> ·
  <a href="#use-it">Use it</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="GUIDE.md">User guide</a>
</p>

Three steps to start: **install** once per machine, **set up** once per repo, then **just ask**.

## Install

**Claude Code** takes one command. It adds the marketplace and installs Gandalf with everything it needs:

```bash
claude plugin install gandalf --marketplace ruh-inon/gandalf@stable
```

Already in a session? Run `/plugin install gandalf --marketplace ruh-inon/gandalf@stable` instead.

`@stable` is the branch that only moves when a release is tagged. See [Updating](#updating) if you installed before 0.7.1.

Cursor and Codex can't install dependencies or install from the command line yet, so they take a couple of clicks more. Open yours:

<details>
<summary><b>Cursor</b></summary>

<br>

**Just you:** clone Gandalf into Cursor's local plugins, then run **Developer: Reload Window**.

```bash
git clone --branch stable https://github.com/ruh-inon/gandalf.git ~/.cursor/plugins/local/gandalf
```

**Your whole team (recommended):** an admin opens Dashboard → Plugins & MCPs → Team Marketplaces → Add Marketplace → Import from Repo, and adds `https://github.com/ruh-inon/gandalf`. Set Gandalf to **Default On** or **Required**, and turn on Auto Refresh. The Teams plan allows one team marketplace.

**Then add Gandalf's dependency:** in Agent chat, run `/add-plugin superpowers`. Gandalf uses it under the hood; you keep working through Gandalf.

</details>

<details>
<summary><b>Codex</b></summary>

<br>

```bash
codex plugin marketplace add ruh-inon/gandalf@stable
```

1. In Codex, open `/plugins` and install **Gandalf** and its dependency **superpowers** from the Gandalf marketplace. Codex can't install dependencies by itself yet.
2. Run `/hooks` and trust Gandalf's hooks. Codex skips them until you do, and asks again after every update that changes a hook script.

</details>

<details>
<summary>Claude Code older than 2.1.292</summary>

<br>

Two steps: `claude plugin marketplace add ruh-inon/gandalf@stable`, then `claude plugin install gandalf@gandalf`.

</details>

## Set up your repo

Once per repo. If a teammate already did it and committed the result, skip this.

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:setup-project` | `/setup-project` | `$gandalf:setup-project` |

It asks before it creates anything, then:

- creates the project's memory bank, `memory-bank/`, and asks whether to commit it or keep it out of git
- adopts a memory bank another tool made (like Cline's), if there is one: a short card recommends switching to Gandalf, with your files archived unchanged, or keeping both, and it waits for your pick
- drafts `memory-bank/standards.md` from your real code, marking anything it guessed
- writes a short Gandalf block to `AGENTS.md` with your real build, test and lint commands (plus an `@AGENTS.md` line in `CLAUDE.md` if you have one, since Claude Code skips `AGENTS.md` then)
- offers `.claude/settings.json`, so Claude Code teammates get Gandalf when they open the repo
- moves an older Gandalf `docs/` layout into the bank, again only with a yes. A `docs/` Gandalf didn't make stays put

You see every change before it's saved. Commit it so the whole team shares one setup.

## Use it

Just say what you want, in plain words. Gandalf picks the steps.

| You say | What happens |
|---|---|
| "Add CSV export to the reports page" | Scope it, plan it, build it test-first, review it |
| "I have a rough idea, help me think it through" | `grill` asks a few questions at a time, each with options and its recommended pick, until it's clear |
| "QA found this bug: ..." | `qa-fix` reproduces it, writes a failing test, fixes it, writes the retest note |
| "Review my branch" | `code-review` runs reviewers in parallel, plus the floor guard |
| "Are we ready to ship?" | `deploy-check` gives a go or no-go, with evidence |
| "Update memory" | `memory` brings your now file and the decision, to-do and patch files up to date |

Not sure where to start? Run the `workflow` skill. You can call any skill by name the same way:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:workflow` | `/workflow` | `$gandalf:workflow` |

Gandalf asks before it guesses. When it isn't sure what you want or why, or a decision is yours to make, you get a few short questions, each with options and its recommended pick, and it waits for your answer.

It also leaves merging, approving and deploying to you, and asks before anything risky. The [user guide](GUIDE.md) walks through daily use in plain English.

## How it works

<p align="center">
  <img src=".github/assets/workflow.svg" alt="Five steps: Shape (grill), Plan (scope), Build (test-first), Review (code-review) and Ship (deploy-check). Guards watch every command and edit in every step. The floor guard runs at Review and Ship. Every step reads and writes the memory bank." width="100%">
</p>

- **Five steps, sized to the risk.** A typo fix goes straight to a light review. A risky feature gets every step, plus design, a threat model and QA.
- **Guards sit under every step.** Hooks block force-pushes and secrets in code, and ask before a push to main, a destructive command, or an edit that quietly weakens a check. At review and before ship, the floor guard flags changes that lower the quality bar.
- **The memory bank outlives the chat.** Every step reads `memory-bank/` and writes back to it, so the next session, or the next teammate, picks up where you stopped.

### Match the process to the task

| Your task | What to run |
|---|---|
| Typo, small fix, config tweak | Fix it, then `code-review`. Small diffs get a light pass. |
| Normal feature | `scope`, then a step-by-step plan, build test-first, then `code-review` and `gap-check` |
| Fuzzy idea | `grill` first, then as above |
| Big or risky (architecture, data, auth, payments, migrations) | Add `design`, `adr` and `security-review`. Review adds a "prove it's unsafe" pass. |
| Bug from QA or production | `qa-fix` |
| Before a release | `deploy-check` |

Two steps are never skipped: review, and running the real checks before saying "done".

## What's inside

| | |
|---|---|
| Skills | 20 Gandalf skills, from a fuzzy idea to a safe release |
| Agents | 6 read-only reviewers and advisors |
| Hooks | 3 Node scripts, no dependencies, fail-open, one engine for all three tools |
| Any stack | Gandalf reads your code's real architecture (MVC, layered, hexagonal, MVVM, feature modules...) and holds new code to it, over a stack-agnostic baseline for clean code, errors, security, tests and observability. It never imposes a style your code doesn't use ([ADR 0006](docs/adr/0006-detect-architecture-before-standards.md)) |
| Stack packs | 1: Java and Spring Boot (`gandalf:java-spring-hexagonal-review`), with hexagonal rules only for hexagonal code. The core stays stack-agnostic; packs carry each stack's standards, and your repo's standards override them ([ADR 0003](docs/adr/0003-stack-packs.md)) |
| Floor guard | `skills/code-review/floor-guard.js`: flags changes that quietly lower the quality bar |
| Index | [`SKILLS.md`](SKILLS.md): every skill, when to use it, in workflow order |

**One core, three tools.** The same skills, reviewers and guards everywhere, through thin adapters.

## Every skill, by phase

| Phase | What to use |
|---|---|
| Not sure where to start | `gandalf:workflow` |
| Anything unclear: a fuzzy ask, the why behind it, or an open decision | `gandalf:grill` (how Gandalf asks by default: options, a recommended pick, then it waits for your answer) |
| Define scope and "done" | `gandalf:scope` |
| Architecture | `gandalf:design` -> `gandalf:adr` |
| Threat model | `gandalf:security-review` |
| Plan | Say "plan it" for a step-by-step plan the agent follows, or `gandalf:tickets` to hand the work to people |
| Build | Say "build it": task by task, test first |
| Cut model cost | `gandalf:delegate` (strong model decides, a cheaper one types, you check the diff) |
| Debug | Describe the bug: Gandalf finds the root cause before it changes code |
| Review | `gandalf:code-review` (light pass for small diffs; standards, spec gaps, security, tests in parallel otherwise; judged against the base branch's standards) |
| Implementation gaps | `gandalf:gap-check` |
| Set standards from your real code | `gandalf:standards-detect` (finds your architecture and existing rules, drafts `memory-bank/standards.md`, saves on your yes) |
| Standards and patterns | `gandalf:standards-check` |
| Java stack pack | `gandalf:java-spring-hexagonal-review` (boundaries, hexagonal where you use it, JPA, transactions, threading, migrations, API compatibility; `gandalf:code-review` adds it on Java diffs) |
| QA | `gandalf:qa-test-plan`, `gandalf:qa-fix` |
| Ship | `gandalf:deploy-check`, then finish the branch and open the PR |
| Tell people | `gandalf:update <exec\|pm\|po\|qa\|devops\|ux\|eng>` |
| Learn from mistakes | `gandalf:retro` (you start it) |
| Keep project memory current | `gandalf:memory` (at checkpoints, or say "update memory") |

You can also just describe the task. Skills load from their descriptions.

## What works where

| | Claude Code | Cursor | Codex |
|---|---|---|---|
| Skills | `/gandalf:<skill>` | `/<skill>` | `$gandalf:<skill>` |
| Reviewer agents | plugin agents | plugin agents (`readonly`) | the skill briefs a subagent from `agents/<name>.md` |
| Session rules | SessionStart hook | always-on plugin rule (`rules/gandalf.mdc`) | SessionStart hook (trust with `/hooks`) |
| Shell guard | deny and ask | deny and ask | deny only: asks become a deny with a reason |
| Edit guard | deny and ask | deny (`.env` edits too); other asks go through with a note, since Cursor doesn't enforce ask on edits yet | deny (`.env` edits too); other asks become a warning you and the agent see |
| Team auto-enable | `.claude/settings.json` | team marketplace setting | each dev runs the two commands |
| Deny list (holds when a hook fails) | `.claude/settings.json`, offered by `setup-project` | none yet | none yet; Codex's own sandbox is on by default |

## Guards

The guards are a seatbelt, not a lock: hooks fail open, so a bug in Gandalf never blocks your work. Two things hold even when a hook fails: the deny list `setup-project` offers for Claude Code (no reading secret files, no force-push, checked before any hook) and a GitHub ruleset on `main` that requires a PR and blocks force-pushes and deletion.

### Hooks

| Hook | Blocks | Asks |
|---|---|---|
| `session-start` | - | Injects the short rules in `hooks/rules.md`, plus the project's `memory-bank/focus.md`, your own `memory-bank/now/<you>.md` and the items in flight (Claude Code, Codex; Cursor loads the rules as a rule, which points at them). A bank another tool made gets a pointer instead, until the user adopts it |
| `guard-bash` | force-push, including a `+` refspec (lease is fine), `--no-verify`, `rm -rf /` or `~` | push to main/master (by name, `refs/heads/main`, `--all`, or a plain `git push` while on main), `push --mirror`, deleting remote branches or tags, `gh` merges, approvals, repo deletes, renames, settings and API writes, `reset --hard`, `clean -f`, DROP/TRUNCATE, terraform/kubectl/helm changes, reading `.env`, moving, renaming or deleting another tool's memory bank files the user chose to keep (`memory-bank-keep-both`). Git options before the subcommand (`git -C dir push`) don't hide a command. Text a command only carries (a commit message, a search pattern, a PR body, a heredoc saved to a file) isn't read as a command; text a shell runs (`bash -c`, `ssh`, a database client, any command Gandalf doesn't know) still is. `--dry-run` and `--help` pass for terraform, kubectl and helm. |
| `guard-edit` | secrets or private keys in new content. A key header with no key after it, AWS's documented `...EXAMPLE` ids and one-character fillers pass, so docs and tests about secrets can be written | editing `.env` files, lint config, adding a check silencer or test skip (`weakened-check`), creating `memory-bank/`, or adding Gandalf's files to a bank another tool made, before the user said yes (`memory-bank-create`), editing kept files from another tool's bank or dropping links to them (`memory-bank-keep-both`). Warns when an edit rewrites most of a shared bank file (`memory-bank-rewrite`) |

Turn everything off with `GANDALF_HOOKS=off`, or single rules with `GANDALF_DISABLED=push-main,env-read`.

### Floor guard

`node skills/code-review/floor-guard.js [--base <ref>]` diffs the working tree (untracked files included) against the merge base and flags silenced checkers, skipped or deleted tests, lost assertions, stubs and empty catches (multi-line ones too), loosened coverage thresholds, lint, type or test config that got looser, and CI steps allowed to fail. Any change to a file that sets the rules (AGENTS.md, CLAUDE.md, `memory-bank/standards.md`, CODEOWNERS, CI, agent settings) is flagged for a human reviewer. Tightening is silent. It prints the rule and file:line, never the matched text. Exit 0 clean, 1 findings, 2 couldn't run. `code-review` and `deploy-check` run it; it's one dependency-free file, so a project can copy it into CI too.

## Updating

Gandalf has two layers, and they update differently.

**The plugin** (skills, agents, hooks) comes from this repo.

- **Claude Code.** Turn on auto-update once: `/plugin` → **Marketplaces** → **gandalf** → **Enable auto-update**. It starts off for marketplaces outside Anthropic's own. After that, Claude Code checks in the background within ten minutes of your first message in a session. To update by hand:

  ```bash
  claude plugin marketplace update gandalf && claude plugin update gandalf@gandalf
  ```

  Then run `/reload-plugins` in any session that's already open. Gandalf's dependency updates with it.
- **Codex.** Run `codex plugin marketplace upgrade gandalf`. It refreshes the marketplace and Gandalf's files. If `/plugins` still shows the old version, reinstall it there. Then trust the hooks again with `/hooks`, because Codex skips a changed hook script until you do.
- **Cursor.** With a team marketplace and Auto Refresh on, updates arrive by themselves within about 10 minutes, or an admin clicks **Refresh**. For a local install, run `git -C ~/.cursor/plugins/local/gandalf pull`, then **Developer: Reload Window**. Cloud agents that are already running keep the version they started with.

**Which branch you follow.** The install commands above follow `stable`, which only moves when a release is tagged. `main` can hold merged work that isn't released yet. If you installed before 0.7.1 you follow `main`. To switch:

- **Claude Code.** `claude plugin marketplace remove gandalf`, then the install command above. Removing the marketplace uninstalls Gandalf and superpowers first; the install puts both back.
- **Codex.** `codex plugin marketplace remove gandalf`, then `codex plugin marketplace add ruh-inon/gandalf@stable`, then reinstall from `/plugins` and trust the hooks again.
- **Cursor, local install.** `git -C ~/.cursor/plugins/local/gandalf fetch`, then `git -C ~/.cursor/plugins/local/gandalf switch stable`, then **Developer: Reload Window**. The fetch comes first because a clone made before 0.7.1 has never heard of the branch.

Team repos get the same branch from `setup-project`, which writes `"ref": "stable"` into `.claude/settings.json`. To hold a repo on one release instead, set that `ref` to a tag such as `v0.7.1`. If you installed Gandalf yourself before 0.7.1, the repo's setting doesn't move you: your own marketplace entry stays in force until you switch as above.

**Your repo's files** don't update themselves. `setup-project` writes the Gandalf block in `AGENTS.md`, `memory-bank/standards.md` and `.claude/settings.json` once, and after that they're yours. When a release's [CHANGELOG](CHANGELOG.md) entry has a **Per-repo refresh** section, run `setup-project` again in each repo. It merges into what's there and shows you the diff before anything is saved.

**For maintainers:** Gandalf pins `version` in its manifests, and Claude Code keeps everyone on their cached copy until that string changes. In Claude Code, a push without a version bump reaches nobody. Bump all five manifests and `package.json` together (a test checks they match), write the CHANGELOG entry, tag the release `vX.Y.Z`, then move `stable` to it: `git push origin 'vX.Y.Z^{commit}:refs/heads/stable'`. That push is a fast-forward, so it never needs force.

superpowers is pinned to one release in both marketplace files (`ref` for the tag, `sha` for its commit), so a change upstream can't reach your users before you've read it. To move the pin, read the superpowers release notes, change `ref` and `sha` in both files (a test checks they agree) and ship it as a release.

## Contributing

Bug reports, Cursor and Codex testing, and doc fixes are the most useful help. New skills need an observed failure from a real session first. See [CONTRIBUTING.md](CONTRIBUTING.md), and [CLAUDE.md](CLAUDE.md) for the rules the repo holds itself to. `npm run check` checks that `SKILLS.md` and `rules/gandalf.mdc` are current and runs the tests.

Found a security issue? Please report it privately: [SECURITY.md](SECURITY.md). Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

<details>
<summary>Repo layout</summary>

```
.claude-plugin/   Claude Code manifest + marketplace (lists gandalf and its dependency)
.cursor-plugin/   Cursor manifest
.codex-plugin/    Codex manifest
.agents/plugins/  Codex marketplace (lists gandalf and its dependency)
.github/          CI, issue and PR templates, README images (assets/)
skills/           one folder per skill: SKILL.md, plus its template or script
agents/           architect, security-, standards-, spec-, test-, java-spring-hexagonal-reviewer
hooks/            rules.md, one hook file per tool, scripts/ (shared engine)
rules/            gandalf.mdc: Cursor's always-on rule, generated from hooks/rules.md
docs/adr/         decisions about Gandalf itself
scripts/          build-skills-index.js (SKILLS.md, rules/gandalf.mdc), sync-vault.sh (copy index into Obsidian)
tests/            structure, hook, floor-guard and memory-bank tests (node --test)
```

</details>

## Credits and license

Gandalf is [MIT licensed](LICENSE). It builds on [obra/superpowers](https://github.com/obra/superpowers), installed alongside as a dependency, and borrows practices from mattpocock/skills, addyosmani/agent-skills and cursor/plugins pstack, all MIT ([ADR 0001](docs/adr/0001-borrow-practices-not-packs.md)). See [NOTICE](NOTICE) for what came from where. The illustrations in `.github/assets/` are original artwork made for this repo.
