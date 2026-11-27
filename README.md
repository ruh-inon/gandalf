# Gandalf

A lean engineering workflow for Claude Code that any project can plug in. It covers the whole path from a fuzzy ask to a safe deploy: scoping, grilling, design and ADRs, tickets, building, security, code review, implementation-gap and standards checks, QA, deploy readiness, and stakeholder updates.

Gandalf is built **on top of [obra/superpowers](https://github.com/obra/superpowers)**, which handles the core build loop (brainstorming, plans, TDD, subagent-driven development, debugging, verification). Gandalf adds what a principal engineer and their team need around it, and nothing that superpowers already does well.

| | |
|---|---|
| Skills | 15 Gandalf + 12 superpowers used by the workflow |
| Agents | 5 read-only reviewers and advisors |
| Hooks | 3 Node scripts, no dependencies, fail-open |
| Index | [`SKILLS.md`](SKILLS.md): every skill, when to use it, in workflow order |

## Install

```bash
# once per machine
claude plugin marketplace add git@github.com:ruh-inon/gandalf.git
claude plugin install superpowers@gandalf
claude plugin install gandalf@gandalf
```

Then, inside a project repo:

```text
/gandalf:setup-project
```

That creates `docs/` (specs, design, adr, plans, tickets, qa, runbooks), drafts `docs/standards.md` from the real code, adds a short Gandalf block to the project's `CLAUDE.md`, and can add `.claude/settings.json` so teammates get Gandalf automatically when they open the repo. Teammates need read access to this repo.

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
| Debug | `superpowers:systematic-debugging` |
| Review | `gandalf:code-review` (standards, spec gaps, security, tests in parallel) |
| Implementation gaps | `gandalf:gap-check` |
| Standards and patterns | `gandalf:standards-check` |
| QA | `gandalf:qa-test-plan`, `gandalf:qa-fix` |
| Ship | `gandalf:deploy-check` -> `superpowers:finishing-a-development-branch` |
| Tell people | `gandalf:update <exec|pm|po|qa|devops|ux|eng>` |

You can also just describe the task. Skills load from their descriptions.

## Repo layout

```
.claude-plugin/   plugin.json, marketplace.json (lists gandalf + superpowers)
skills/           one folder per skill, SKILL.md inside
agents/           architect, security-, standards-, spec-, test-reviewer
hooks/            session rules + bash and edit guards
templates/        spec, design, adr, ticket, test-plan, standards, CLAUDE.md block, project settings
scripts/          build-skills-index.js (SKILLS.md), sync-vault.sh (copy index into Obsidian)
tests/            structure + hook tests (node --test)
```

## Hooks

| Hook | Blocks | Asks |
|---|---|---|
| `session-start` | - | Injects the short rules in `hooks/rules.md` |
| `guard-bash` | force-push (lease is fine), `--no-verify`, `rm -rf /` or `~` | push to main/master, `reset --hard`, `clean -f`, DROP/TRUNCATE, terraform/kubectl/helm changes, reading `.env` |
| `guard-edit` | secrets or private keys in new content | editing `.env` files, lint config |

Turn everything off with `GANDALF_HOOKS=off`, or single rules with `GANDALF_DISABLED=push-main,env-read`.

## Updating

```bash
claude plugin marketplace update gandalf
claude plugin update gandalf@gandalf
claude plugin update superpowers@gandalf
```

## Working on Gandalf

See [CLAUDE.md](CLAUDE.md). `npm run check` regenerates-checks `SKILLS.md` and runs the tests.

## Credits

Adapted material from obra/superpowers and mattpocock/skills (both MIT). See [NOTICE](NOTICE).
