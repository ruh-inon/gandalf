# Gandalf user guide

Gandalf gives your AI coding agent a clear way to work, from a fuzzy idea to a safe release. It also stops the agent from doing risky things by accident. It works the same way in Claude Code, Cursor and Codex.

You don't need to learn all of it. Start small, and use more of it when the work needs it.

## In one minute

- Install it once on your machine.
- Run `setup-project` once in each repo.
- Then just describe your task. Not sure where to start? Call `workflow`.
- Gandalf picks the right steps, writes its notes into `docs/`, and checks the work before you merge.
- It leaves merging, approving and deploying to you, and asks before anything risky.

## 1. Install (once per machine)

Follow [Install in the README](README.md#install) for your tool. It takes a couple of minutes, and you need read access to the Gandalf repo. Install superpowers too: Gandalf builds on it for planning, TDD and debugging.

**Codex users:** after installing, and after every update, run `/hooks` and trust Gandalf's hooks. Until you do, Codex skips them.

## 2. Set up your repo (once per repo)

If a teammate already did this, skip it. Otherwise run `setup-project`:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:setup-project` | `/setup-project` | `$gandalf:setup-project` |

It will:

- create the `docs/` folders (see [Where your docs go](#6-where-your-docs-go))
- draft `docs/standards.md` from your real code. Anything it guessed is marked `(inferred - confirm)`, so check those.
- add a short Gandalf block to `AGENTS.md` with your real build, test and lint commands
- offer `.claude/settings.json`, so Claude Code teammates get Gandalf when they open the repo

It shows you the changes and waits. Nothing is committed until you say so. Then commit it like any other change, so the whole team shares the same setup.

## 3. Using it every day

### Talk to it

Just say what you want: "review my branch", "grill me on this plan", "QA found this bug". The agent picks the matching skill.

You can also call a skill by name:

| | Gandalf skill | superpowers skill |
|---|---|---|
| Claude Code | `/gandalf:code-review` | `/superpowers:brainstorming` |
| Cursor | `/code-review` | `/brainstorming` |
| Codex | `$gandalf:code-review` | `$superpowers:brainstorming` |

Two skills only run when you call them by name: `setup-project` and `retro`.

### Use the right amount of process

Not every task needs every step. Match the process to the risk.

| Your task | What to run |
|---|---|
| Small fix, typo, config tweak | Fix it, then `code-review`. Small diffs get a quick light review. |
| Normal feature | `scope`, then `writing-plans`, build test-first, then `code-review` and `gap-check` |
| Fuzzy idea | `brainstorming` and `grill` first, then as above |
| Big or risky (architecture, data, auth, payments, migrations) | Add `design`, `adr` and `security-review`. Review adds a "prove it's unsafe" pass. |
| Bug from QA or production | `qa-fix` |
| Before a release | `deploy-check` |

Two steps are never skipped: review, and running the real checks before saying "done".

### A feature, start to finish

1. **Shape.** Tell it the idea. `grill` asks numbered questions, each with a suggested answer. Reply "yes" to accept, or give your own answer. It looks facts up in the code itself, and tells you when what you said doesn't match the code.
2. **Scope.** `scope` writes a one-page spec in `docs/specs/`: the problem, acceptance criteria, and what's out of scope.
3. **Design** (big changes only). `design` compares two or three options and recommends one. `adr` records the decision when it's hard to reverse, surprising, and a real trade-off.
4. **Plan.** `writing-plans` breaks the spec into small tasks for the agent. Handing the work to people? `tickets` writes tickets in `docs/tickets/` instead.
5. **Build.** The agent works task by task, test first.
6. **Review.** `code-review` checks standards, spec gaps, security and tests in parallel, and runs the floor guard. You get a verdict (ready, fix first, or rework) and each finding comes with file:line and a fix.
7. **QA.** `qa-test-plan` turns the spec into test cases for QA. When a bug comes back, `qa-fix` reproduces it, writes a failing test, fixes it and writes the retest note.
8. **Ship.** `deploy-check` gives a go or no-go with evidence: CI, migrations, config, flags, rollout and rollback. Then finish the branch and open the PR.
9. **Tell people.** `update` writes a status update for one reader. Say who: `update pm`, or `exec`, `po`, `qa`, `devops`, `ux`, `eng`.

### Other handy skills

- `gap-check`: "Did we build everything the spec asked for?"
- `standards-check`: health check of a whole module against `docs/standards.md`.
- `security-review`: threat-model a design, or audit code.
- `code-review` on a teammate's PR: coaching mode, with teachable notes. It drafts comments and never posts them unless you ask.
- `retro`: the agent keeps making the same mistake? Run this. It turns the mistake into a check, a test or a rule.

The full list is in [SKILLS.md](SKILLS.md).

## 4. What the guards do

Gandalf runs small safety checks on every command and file edit. They're fast and need no network. If a check itself breaks, it lets the action through, so a bug in Gandalf never blocks your work.

**Always blocked**

- `git push --force` (`--force-with-lease` is fine)
- `--no-verify` on commit, push, merge or rebase
- `rm -rf` on `/` or your home folder
- secrets in new file content: private keys and AWS, GitHub, Slack, Google or `sk-` style API keys

**Asks you first**

- pushing straight to `main` or `master`
- `git reset --hard` and `git clean -f`
- `DROP` or `TRUNCATE`
- `terraform` or `tofu` apply and destroy, `kubectl` apply and delete, `helm` upgrade and uninstall
- reading or editing a `.env` file
- changing lint config
- adding a check silencer or a test skip (`@ts-ignore`, `eslint-disable`, `# noqa`, `it.skip` and friends)

**Not every tool can ask**

- **Claude Code** shows you a yes or no prompt.
- **Cursor** asks before shell commands. It can't pause on edits yet, so `.env` edits are blocked and the other edit checks go through with a note.
- **Codex** can't pause at all. Risky commands and `.env` edits are blocked with a reason. The other edit checks show a warning to you and the agent.

If something is blocked and you really need it, run it yourself.

**Floor guard (at review and before deploy)**

`code-review` and `deploy-check` run the floor guard. It flags changes that quietly lower the quality bar:

- silenced checks, skipped or deleted tests, fewer assertions
- empty catch blocks, stubs and "not implemented" errors
- lower coverage thresholds, and looser lint, TypeScript or test config
- new entries in ignore, baseline or allowlist files
- CI steps allowed to fail (`continue-on-error`, `|| true`)
- any change to a rule file (`AGENTS.md`, `CLAUDE.md`, `docs/standards.md`, CODEOWNERS, CI, agent settings). A person should review these.

For each finding, fix it or write in the PR why it's needed. Making the bar stricter is never flagged. A project can also copy `floor-guard.js` into its CI.

**Turning a guard off**

Turn off single rules with `GANDALF_DISABLED=push-main,env-read`, or all of them with `GANDALF_HOOKS=off`. Only do this for a real reason, and say so in the PR. Rule names: `force-push`, `no-verify`, `reset-hard`, `push-main`, `rm-rf-root`, `sql-destructive`, `infra-apply`, `env-read`, `env-file`, `secret-in-content`, `lint-config`, `weakened-check`.

## 5. What it leaves to you

Gandalf's rules tell the agent to leave these to you, or ask first. The guards back up the riskiest ones.

- merging or approving a PR, and deploying
- running a migration or an infrastructure change
- force-pushing, or pushing straight to `main` (guarded)
- posting review comments or sending messages
- committing its setup before you confirm
- saying "done" without running the real tests and lint, and showing you what ran

## 6. Where your docs go

Every skill reads and writes here, so the next person (or agent) can pick up where you left off:

```
docs/
  standards.md   your coding standards; reviews check against this
  specs/         one spec per feature
  design/        design notes
  adr/           architecture decisions, never edited once accepted
  plans/         implementation plans
  tickets/       tickets for people
  qa/            test plans and bug reports
  runbooks/      deploy, rollback, operations
```

These are normal files in your repo. Review them in PRs like code.

## 7. When something feels off

| Problem | Try this |
|---|---|
| A skill doesn't start by itself | Call it by name. |
| The agent doesn't know Gandalf's rules | Start a new session. In Cursor, check that the `gandalf` rule shows under Settings, Rules. |
| Codex ignores the guards | Run `/hooks` and trust Gandalf's hooks. Needed again after each update. |
| A guard blocked something you need | Run it yourself, or turn that one rule off for the session. |
| The floor guard flags something that's fine | Write why in the PR. There's no ignore marker, on purpose. |
| Gandalf is out of date | See [Updating in the README](README.md#updating). |
| Gandalf got something wrong | Run `retro`, or open an issue on the Gandalf repo. |
