# Gandalf user guide

Gandalf gives your AI coding agent a clear way to work, from a fuzzy idea to a safe release. It also stops the agent from doing risky things by accident. It works the same way in Claude Code, Cursor and Codex.

You don't need to learn all of it. Start small, and use more of it when the work needs it.

## In one minute

- Install it once on your machine.
- Run `setup-project` once in each repo.
- Then just describe your task. Not sure where to start? Call `workflow`.
- Gandalf picks the right steps, keeps its notes in your project's memory bank (`memory-bank/`), and checks the work before you merge.
- It leaves merging, approving and deploying to you, and asks before anything risky.

## 1. Install (once per machine)

Follow [Install in the README](README.md#install) for your tool. In Claude Code it's one command, and superpowers (which Gandalf builds on for planning, TDD and debugging) comes with it. In Cursor and Codex, install superpowers too.

**Codex users:** after installing, and after every update, run `/hooks` and trust Gandalf's hooks. Until you do, Codex skips them.

**Staying current:** in Claude Code, turn on auto-update once (`/plugin` → Marketplaces → gandalf → Enable auto-update). For Cursor, Codex and updating by hand, see [Updating in the README](README.md#updating).

## 2. Set up your repo (once per repo)

If a teammate already did this, skip it. Otherwise run `setup-project`:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:setup-project` | `/setup-project` | `$gandalf:setup-project` |

It will:

- ask you two things before it creates anything: may it create the memory bank (see [Your project's memory bank](#6-your-projects-memory-bank)), and should the bank be committed with the code or kept out of git? Nothing happens until you answer.
- adopt a memory bank another tool made, if the repo has one (like Cline's `activeContext.md` and `progress.md`). You get one short card with its recommendation and why: switch to Gandalf with your files archived unchanged, keep both side by side, or not now. Nothing changes until you pick.
- move an older Gandalf `docs/` layout into the bank, if the repo has one. It asks first here too, and leaves your product docs where they are. A `docs/` Gandalf didn't make stays put; the bank links to it.
- draft `memory-bank/standards.md` from your real code. Anything it guessed is marked `(inferred - confirm)`, so check those.
- add a short Gandalf block to `AGENTS.md` with your real build, test and lint commands
- offer `.claude/settings.json`, so Claude Code teammates get Gandalf when they open the repo

It shows you the changes and waits. Nothing is committed until you say so. Then commit it like any other change, so the whole team shares the same setup.

These files don't update with the plugin. When a release's [CHANGELOG](CHANGELOG.md) entry has a **Per-repo refresh** section, run `setup-project` again. It merges into what's there and shows you the diff first.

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

Whatever the size, the work gets a row in the memory bank. Features, change requests and tweaks go in `todo.md`. Hotfixes, bugs and follow-ups go in `patches.md`.

### A feature, start to finish

1. **Shape.** Tell it the idea. `grill` asks numbered questions, each with a suggested answer. Reply "yes" to accept, or give your own answer. It looks facts up in the code itself, and tells you when what you said doesn't match the code.
2. **Scope.** `scope` writes a one-page spec in `memory-bank/specs/` (the problem, acceptance criteria, and what's out of scope) and adds a to-do row for it.
3. **Design** (big changes only). `design` compares two or three options and recommends one. `adr` records the decision when it's hard to reverse, surprising, and a real trade-off.
4. **Plan.** `writing-plans` breaks the spec into small tasks for the agent. Handing the work to people? `tickets` writes tickets in `memory-bank/tickets/` instead, one to-do row each.
5. **Build.** The agent works task by task, test first. Once the design is settled, `delegate` hands the mechanical edits to a cheaper model and checks the result.
6. **Review.** `code-review` checks standards, spec gaps, security and tests in parallel, and runs the floor guard. It reads the standards from the base branch, so a change can't loosen the rules it's judged by, and merges findings the reviewers share. You get a verdict (ready, fix first, or rework) and each finding comes with file:line and a fix.
7. **QA.** `qa-test-plan` turns the spec into test cases for QA. When a bug comes back, `qa-fix` reproduces it, writes a failing test, fixes it and writes the retest note.
8. **Ship.** `deploy-check` gives a go or no-go with evidence: CI, migrations, config, flags, rollout and rollback. It wants a review of the exact commit you deploy. Then finish the branch and open the PR.
9. **Tell people.** `update` writes a status update for one reader. Say who: `update pm`, or `exec`, `po`, `qa`, `devops`, `ux`, `eng`.
10. **Remember.** Along the way, `memory` keeps the bank current: each decision, to-do and fix gets a row, and `now.md` says what's in flight.

### Other handy skills

- `gap-check`: "Did we build everything the spec asked for?"
- `standards-check`: health check of a whole module against `memory-bank/standards.md`.
- `memory`: "update memory". Brings the bank's tables and `now.md` up to date and archives finished work. Gandalf also runs it at checkpoints.
- `security-review`: threat-model a design, or audit code.
- `java-spring-hexagonal-review`: "review this Spring PR". Gandalf's Java stack pack. The core works for any language; a stack pack adds what good looks like in one stack, and your repo's `memory-bank/standards.md` still wins. This one is a backend lead's pass over Java and Spring Boot code: hexagonal boundaries, data integrity, JPA queries, transactions, threading and virtual threads, migrations and API compatibility. It reads your standards first, checks one file further before it flags anything, and tags each finding Certain, Likely or Possible. `code-review` adds the same reviewer by itself when a diff touches Java.
- `code-review` on a teammate's PR: coaching mode, with teachable notes. It drafts comments and never posts them unless you ask.
- `delegate`: "do the typing on a cheaper model". The strong model makes the calls and writes a tight brief, a cheaper model does the edits, and nothing counts until the checks pass and the diff is read. In Claude Code, `/model opusplan` does the same split for a whole session: it plans on Opus and builds on Sonnet. In Cursor and Codex, run the saved plan in a new session set to a cheaper model.
- `retro`: the agent keeps making the same mistake? Run this. It turns the mistake into a check, a test or a rule.

The full list is in [SKILLS.md](SKILLS.md).

## 4. What the guards do

Gandalf runs small safety checks on every command and file edit. They're fast and need no network. If a check itself breaks, it lets the action through, so a bug in Gandalf never blocks your work.

**Always blocked**

- `git push --force`, `-f` or a `+` refspec like `git push origin +main` (`--force-with-lease` is fine)
- `--no-verify` on commit, push, merge or rebase
- `rm -rf` on `/` or your home folder
- secrets in new file content: private keys and AWS, GitHub, Slack, Google or `sk-` style API keys

**Asks you first**

- pushing straight to `main` or `master`, including a plain `git push` while you're on main
- `git push --mirror`, which can overwrite or delete every branch on the remote (`push-mirror`)
- deleting a branch or tag on the remote (`push-delete`)
- `gh` commands that change the repo on GitHub: merging or approving a PR, deleting, renaming, archiving or editing the repo, deleting a release, and API writes (`gh-remote`)
- `git reset --hard` and `git clean -f`
- `DROP` or `TRUNCATE`
- `terraform` or `tofu` apply and destroy, `kubectl` apply and delete, `helm` upgrade and uninstall
- reading or editing a `.env` file
- changing lint config
- adding a check silencer or a test skip (`@ts-ignore`, `eslint-disable`, `# noqa`, `it.skip` and friends)
- creating `memory-bank/` by writing into it, or adding Gandalf's files to a bank another tool made, before you've said yes

**Not every tool can ask**

- **Claude Code** shows you a yes or no prompt.
- **Cursor** asks before shell commands. It can't pause on edits yet, so `.env` edits and creating the memory bank are blocked, and the other edit checks go through with a note.
- **Codex** can't pause at all. Risky commands, `.env` edits and creating the memory bank are blocked with a reason. The other edit checks show a warning to you and the agent.

If something is blocked and you really need it, run it yourself.

The guards are a seatbelt, not a lock. The real lock for your remote is on GitHub: protect `main` with a ruleset that requires a PR and blocks force-pushes and deletion. That holds whatever tool or agent sends the push.

**Floor guard (at review and before deploy)**

`code-review` and `deploy-check` run the floor guard. It flags changes that quietly lower the quality bar:

- silenced checks, skipped or deleted tests, fewer assertions
- empty catch blocks, stubs and "not implemented" errors
- lower coverage thresholds, and looser lint, TypeScript or test config
- new entries in ignore, baseline or allowlist files
- CI steps allowed to fail (`continue-on-error`, `|| true`)
- any change to a rule file (`AGENTS.md`, `CLAUDE.md`, `memory-bank/standards.md`, CODEOWNERS, CI, agent settings). A person should review these.

For each finding, fix it or write in the PR why it's needed. Making the bar stricter is never flagged. A project can also copy `floor-guard.js` into its CI.

**Turning a guard off**

Turn off single rules with `GANDALF_DISABLED=push-main,env-read`, or all of them with `GANDALF_HOOKS=off`. Only do this for a real reason, and say so in the PR. Rule names: `force-push`, `no-verify`, `reset-hard`, `push-main`, `push-mirror`, `push-delete`, `gh-remote`, `rm-rf-root`, `sql-destructive`, `infra-apply`, `env-read`, `env-file`, `secret-in-content`, `lint-config`, `weakened-check`, `memory-bank-create`.

## 5. What it leaves to you

Gandalf's rules tell the agent to leave these to you, or ask first. The guards back up the riskiest ones.

- merging or approving a PR, and deploying (guarded for `gh`)
- running a migration or an infrastructure change
- force-pushing, or pushing straight to `main` (guarded)
- posting review comments or sending messages
- creating the memory bank, adopting another tool's, or keeping it out of git, before you say yes (guarded)
- committing its setup before you confirm
- saying "done" without running the real tests and lint, and showing you what ran

## 6. Your project's memory bank

`memory-bank/` is the project's memory. Every skill reads and writes there, so the next person (or agent) picks up where you left off. It's made for both people and AI: short tables, one row per item, each linking the full doc.

```
memory-bank/
  now.md          one screen: in flight, blocked, next. Read first.
  standards.md    your coding standards; reviews check against this
  decisions.md    every decision (D-001...); big ones link an ADR
  todo.md         features, change requests, tweaks (T-001...)
  patches.md      hotfixes, bugs, follow-ups, debt (P-001...)
  done.md         finished in the last 14 days
  specs/ design/ adr/ plans/ tickets/ qa/   docs for open work
  runbooks/       deploy, rollback, operations
  archive/        finished rows by month, with their docs
```

How it works:

- **It asks first.** Gandalf never creates the bank, adopts one another tool made, moves `docs/` into it or adds it to `.gitignore` without your yes.
- **Already have one from another tool?** Gandalf spots it and shows you one short card. **Switch** moves your files to `archive/before-gandalf-<date>/`, unchanged, and Gandalf builds its own from them. **Keep both** leaves your files alone and adds Gandalf's next to them. **Not now** changes nothing. It recommends one and says why in a line. Nothing is ever deleted.
- **Committed or local, your call.** Commit it and the team shares one memory, reviewed in PRs like code. Keep it out of git and it lives only on your machine. Either way the choice is written down as `D-001`.
- **Only current work at the top.** Mark a row `done` or `dropped` and the archive step moves it to `done.md`, then to `archive/` after 14 days, with the docs that only it used. Links are fixed as files move.
- **Kept current at checkpoints:** a decision, work started, merged or dropped, end of a session. Say "update memory" any time.
- **Every session starts from it.** Claude Code and Codex load `now.md` when a session starts. In Cursor the rule tells the agent to read it first.

Never put secrets or personal data in it.

## 7. When something feels off

| Problem | Try this |
|---|---|
| A skill doesn't start by itself | Call it by name. |
| The agent doesn't know Gandalf's rules | Start a new session. In Cursor, check that the `gandalf` rule shows under Settings, Rules. |
| The agent doesn't know what's in flight | Check `memory-bank/now.md`, then say "update memory". |
| Gandalf says another tool made the memory bank | Say "adopt the memory bank" and pick from the card. Until then it reads the bank but adds nothing. |
| Codex ignores the guards | Run `/hooks` and trust Gandalf's hooks. Needed again after each update. |
| A guard blocked something you need | Run it yourself, or turn that one rule off for the session. |
| The floor guard flags something that's fine | Write why in the PR. There's no ignore marker, on purpose. |
| Gandalf is out of date | See [Updating in the README](README.md#updating). |
| Gandalf got something wrong | Run `retro`, or open an issue on the Gandalf repo. |
