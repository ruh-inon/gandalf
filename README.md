# Gandalf

A lean engineering workflow that any project can plug in, in **Claude Code, Cursor and Codex**. It covers the whole path from a fuzzy ask to a safe deploy: scoping, grilling, design and ADRs, tickets, building, security, code review, implementation-gap and standards checks, QA, deploy readiness, retros and stakeholder updates. Each project keeps one memory bank (`memory-bank/`) with its decisions, to-dos, patches and done work, so the next session picks up where the last one stopped.

Gandalf is built **on top of [obra/superpowers](https://github.com/obra/superpowers)**, which handles the core build loop (brainstorming, plans, TDD, subagent-driven development, debugging, verification). Gandalf adds what a principal engineer and their team need around it, and nothing that superpowers already does well. It borrows practices, not packs, from addyosmani/agent-skills, mattpocock/skills and cursor/plugins pstack; see [ADR 0001](docs/adr/0001-borrow-practices-not-packs.md).

| | |
|---|---|
| Skills | 18 Gandalf + 12 superpowers used by the workflow |
| Agents | 5 read-only reviewers and advisors |
| Hooks | 3 Node scripts, no dependencies, fail-open, one engine for all three tools |
| Floor guard | `skills/code-review/floor-guard.js`: flags changes that quietly lower the quality bar |
| Index | [`SKILLS.md`](SKILLS.md): every skill, when to use it, in workflow order |

**New here?** Read the [user guide](GUIDE.md): where to start, how to use it day to day, and what the guards do.

## Install

### Claude Code

```bash
# once per machine
claude plugin marketplace add git@github.com:ruh-inon/gandalf.git
claude plugin install superpowers@gandalf
claude plugin install gandalf@gandalf
```

### Cursor

- **Team (recommended):** an admin opens Dashboard → Plugins & MCPs → Team Marketplaces → Add Marketplace → Import from Repo, and adds `https://github.com/ruh-inon/gandalf`. Set Gandalf to **Default On** or **Required**, and turn on Auto Refresh. The Teams plan allows one team marketplace.
- **Just you:** `git clone git@github.com:ruh-inon/gandalf.git ~/.cursor/plugins/local/gandalf`, then run **Developer: Reload Window**.
- **superpowers:** in Agent chat, `/add-plugin superpowers`.

### Codex

```bash
codex plugin marketplace add git@github.com:ruh-inon/gandalf.git
codex plugin add gandalf@gandalf
```

Then install superpowers from the official Codex marketplace (`/plugins`, search "superpowers"), and trust Gandalf's hooks with `/hooks`. Codex asks again after every update that changes a hook script, and skips the hooks until you do.

### Then, inside a project repo

Run the `setup-project` skill (`/gandalf:setup-project` in Claude Code, `/setup-project` in Cursor, `$gandalf:setup-project` in Codex). It asks before it creates the project's memory bank, `memory-bank/` (now.md, decision, to-do, patch and done tables, and the specs, ADRs, plans, tickets, QA notes and runbooks behind them), and asks whether to commit it or keep it out of git. It moves an older Gandalf `docs/` layout in, again only with a yes. It drafts `memory-bank/standards.md` from the real code, writes a short Gandalf block to `AGENTS.md` (and an `@AGENTS.md` line in `CLAUDE.md` if the repo has one, since Claude Code skips `AGENTS.md` then), and can add `.claude/settings.json` so Claude Code teammates get Gandalf automatically. Teammates need read access to this repo.

## What works where

| | Claude Code | Cursor | Codex |
|---|---|---|---|
| Skills | `/gandalf:<skill>` | `/<skill>` | `$gandalf:<skill>` |
| Reviewer agents | plugin agents | plugin agents (`readonly`) | the skill briefs a subagent from `agents/<name>.md` |
| Session rules | SessionStart hook | always-on plugin rule (`rules/gandalf.mdc`) | SessionStart hook (trust with `/hooks`) |
| Shell guard | deny and ask | deny and ask | deny only: asks become a deny with a reason |
| Edit guard | deny and ask | deny (`.env` edits too); other asks go through with a note, since Cursor doesn't enforce ask on edits yet | deny (`.env` edits too); other asks become a warning you and the agent see |
| Team auto-enable | `.claude/settings.json` | team marketplace setting | each dev runs the two commands |

## The workflow

| Phase | Skill |
|---|---|
| Not sure where to start | `gandalf:workflow` |
| Shape a fuzzy ask | `superpowers:brainstorming` -> `gandalf:grill` |
| Define scope and "done" | `gandalf:scope` |
| Architecture | `gandalf:design` -> `gandalf:adr` |
| Threat model | `gandalf:security-review` |
| Plan | `superpowers:writing-plans`, or `gandalf:tickets` for people |
| Build | `superpowers:subagent-driven-development` + `superpowers:test-driven-development` |
| Cut model cost | `gandalf:delegate` (strong model decides, a cheaper one types, you check the diff) |
| Debug | `superpowers:systematic-debugging` |
| Review | `gandalf:code-review` (light pass for small diffs; standards, spec gaps, security, tests in parallel otherwise; judged against the base branch's standards) |
| Implementation gaps | `gandalf:gap-check` |
| Standards and patterns | `gandalf:standards-check` |
| QA | `gandalf:qa-test-plan`, `gandalf:qa-fix` |
| Ship | `gandalf:deploy-check` -> `superpowers:finishing-a-development-branch` |
| Tell people | `gandalf:update <exec|pm|po|qa|devops|ux|eng>` |
| Learn from mistakes | `gandalf:retro` (you start it) |
| Keep project memory current | `gandalf:memory` (at checkpoints, or say "update memory") |

You can also just describe the task. Skills load from their descriptions.

## Repo layout

```
.claude-plugin/   Claude Code manifest + marketplace (lists gandalf + superpowers)
.cursor-plugin/   Cursor manifest
.codex-plugin/    Codex manifest
.agents/plugins/  Codex marketplace
skills/           one folder per skill: SKILL.md, plus its template or script
agents/           architect, security-, standards-, spec-, test-reviewer
hooks/            rules.md, one hook file per tool, scripts/ (shared engine)
rules/            gandalf.mdc: Cursor's always-on rule, generated from hooks/rules.md
docs/adr/         decisions about Gandalf itself
scripts/          build-skills-index.js (SKILLS.md, rules/gandalf.mdc), sync-vault.sh (copy index into Obsidian)
tests/            structure, hook, floor-guard and memory-bank tests (node --test)
```

## Hooks

| Hook | Blocks | Asks |
|---|---|---|
| `session-start` | - | Injects the short rules in `hooks/rules.md`, plus the project's `memory-bank/now.md` when there is one (Claude Code, Codex; Cursor loads the rules as a rule, which points at `now.md`) |
| `guard-bash` | force-push (lease is fine), `--no-verify`, `rm -rf /` or `~` | push to main/master, `reset --hard`, `clean -f`, DROP/TRUNCATE, terraform/kubectl/helm changes, reading `.env` |
| `guard-edit` | secrets or private keys in new content | editing `.env` files, lint config, adding a check silencer or test skip (`weakened-check`), creating `memory-bank/` before the user said yes (`memory-bank-create`) |

Turn everything off with `GANDALF_HOOKS=off`, or single rules with `GANDALF_DISABLED=push-main,env-read`.

## Floor guard

`node skills/code-review/floor-guard.js [--base <ref>]` diffs the working tree (untracked files included) against the merge base and flags silenced checkers, skipped or deleted tests, lost assertions, stubs and empty catches (multi-line ones too), loosened coverage thresholds, lint, type or test config that got looser, and CI steps allowed to fail. Any change to a file that sets the rules (AGENTS.md, CLAUDE.md, `memory-bank/standards.md`, CODEOWNERS, CI, agent settings) is flagged for a human reviewer. Tightening is silent. It prints the rule and file:line, never the matched text. Exit 0 clean, 1 findings, 2 couldn't run. `code-review` and `deploy-check` run it; it's one dependency-free file, so a project can copy it into CI too.

## Updating

```bash
claude plugin marketplace update gandalf && claude plugin update gandalf@gandalf   # Claude Code
git -C ~/.cursor/plugins/local/gandalf pull                                      # Cursor, local install
codex plugin marketplace upgrade gandalf && codex plugin add gandalf@gandalf     # Codex, then /hooks to re-trust
```

Team marketplaces in Cursor refresh on their own when Auto Refresh is on.

## Working on Gandalf

See [CLAUDE.md](CLAUDE.md). `npm run check` checks that `SKILLS.md` and `rules/gandalf.mdc` are current and runs the tests.

## Credits

Adapted material from obra/superpowers, mattpocock/skills, addyosmani/agent-skills and cursor/plugins pstack (all MIT). See [NOTICE](NOTICE).
