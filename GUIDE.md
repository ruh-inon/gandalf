# Gandalf user guide

Gandalf gives your AI coding agent a clear way to work, from a fuzzy idea to a safe release. It also stops the agent from doing risky things by accident. It works the same way in Claude Code, Cursor and Codex.

You don't need to learn all of it. Start small, and use more of it when the work needs it.

## In one minute

- Install it once on your machine.
- Run `setup-project` once in each repo.
- Then just describe your task. Not sure where to start? Call `workflow`.
- If it isn't sure what you want or why, it asks first: a few short questions, each with options and its recommended pick. It doesn't guess.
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
- draft `memory-bank/standards.md` from your real code with `standards-detect`. It works out the architecture you already use (MVC, layered, hexagonal, MVVM, feature modules...) and the rules you already have, and writes those down, not someone else's ideal. Anything it guessed is marked `(inferred - confirm)` and any new rule it proposes `(suggested - confirm)`, so check those. It saves nothing until you say yes.
- add a short Gandalf block to `AGENTS.md` with your real build, test and lint commands, and tell you which of them CI doesn't run
- offer three Claude Code settings for `.claude/settings.json`, each on its own yes: auto-install, so teammates get Gandalf when they open the repo; the deny list (see [What the guards do](#4-what-the-guards-do)); and the sandbox, as a pilot
- offer the forge guards, each on its own yes: a CODEOWNERS draft, the GitHub ruleset settings for `main` (you apply those yourself), and a CI workflow that scans for secrets and vulnerable dependencies and runs the floor guard on every pull request. Every action in it is pinned to a commit.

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

### It asks before it guesses

Before it starts a task, Gandalf checks that it's sure what you want and why. If it isn't, if a decision is yours to make, or if it needs something only you know, it stops and asks with `grill`:

- a few questions at a time, never a wall of them
- two to four options for each, with its recommended pick first
- you answer with the letters (like `1a 2c`), "yes" to take its picks, or your own words
- it waits for your answer, and doesn't act on its own pick until you say so

It looks things up in the code before it asks, so the questions are about what only you can decide. In a hurry? Say "go with your picks". It carries on and lists the calls it made.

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

Whatever the size, the work gets its own small file in the memory bank. Features, change requests and tweaks go in `todo/`. Hotfixes, bugs and follow-ups go in `patches/`.

### A feature, start to finish

1. **Shape.** Tell it the idea. `grill` asks a few numbered questions at a time, each with options and its recommended pick first. Reply with the letters, "yes" to take its picks, or your own answer. It looks facts up in the code itself, and tells you when what you said doesn't match the code.
2. **Scope.** `scope` writes a one-page spec in `memory-bank/specs/` (the problem, acceptance criteria, and what's out of scope) and adds a to-do for it. When the feature is a flow with several screens or steps, it offers a flow preview: a clickable HTML page for screens, a Mermaid diagram in the spec for calls, events and states. It makes one only if you say yes, and keeps it next to the spec, where QA can test the build against it once someone approves it.
3. **Design** (big changes only). `design` compares two or three options and recommends one. `adr` records the decision when it's hard to reverse, surprising, and a real trade-off.
4. **Plan.** `writing-plans` breaks the spec into small tasks for the agent. Handing the work to people? `tickets` writes each ticket as its own to-do in `memory-bank/todo/` instead.
5. **Build.** The agent works task by task, test first. Once the design is settled, `delegate` hands the mechanical edits to a cheaper model and checks the result.
6. **Review.** `code-review` checks standards, spec gaps, security and tests in parallel, and runs the floor guard. It reads the standards from the base branch, so a change can't loosen the rules it's judged by, and merges findings the reviewers share. You get a verdict (ready, fix first, or rework) and each finding comes with file:line and a fix.
7. **QA.** `qa-test-plan` turns the spec into test cases for QA, and walks the build through an approved flow preview. When a bug comes back, `qa-fix` reproduces it, writes a failing test, fixes it and writes the retest note.
8. **Ship.** `deploy-check` gives a go or no-go with evidence: CI, migrations, config, flags, rollout and rollback. It wants a review of the exact commit you deploy. Then finish the branch and open the PR.
9. **Tell people.** `update` writes a status update for one reader. Say who: `update pm`, or `exec`, `po`, `qa`, `devops`, `ux`, `eng`.
10. **Remember.** Along the way, `memory` keeps the bank current: each decision, to-do and fix gets its own file, and your now file says what you have in flight.

### Other handy skills

- `gap-check`: "Did we build everything the spec asked for?"
- `standards-detect`: "what are our standards?" Reads the code, names its architecture with the evidence, lists the rules already in place (docs, lint, architecture tests), and drafts `memory-bank/standards.md` to match, with the few gaps worth a rule. Rerun it when the codebase has moved on. Works for any language: .NET, Kotlin, PHP, Go, Java, Python, TypeScript.
- `standards-check`: health check of a whole module against `memory-bank/standards.md`, its architecture style and the baseline.
- `memory`: "update memory". Brings your now file and the bank's items up to date and archives finished work. Gandalf also runs it at checkpoints.
- `security-review`: threat-model a design, or audit code. For an AI feature it adds the OWASP risks for LLM apps and agents.
- `design` on someone else's design doc, RFC or ADR: review mode. An architect reviewer checks it for real options, scale, failure modes, security, run cost and rollback, gives a verdict and drafts the comments. It posts nothing unless you ask.
- `qa-fix` after a production incident: writes a blameless postmortem to `memory-bank/postmortems/` once the fix is in.
- `deploy-check` keeps a runbook per service in `memory-bank/runbooks/`: deploy, rollback, health checks and the alerts that page someone.
- `update lead`: a lead's weekly view from the memory bank: what was decided, finished, started and blocked, and what waits on you.
- `java-spring-hexagonal-review`: "review this Spring PR". Gandalf's Java stack pack. The core works for any language; a stack pack adds what good looks like in one stack, and your repo's `memory-bank/standards.md` still wins. This one is a backend lead's pass over Java and Spring Boot code: boundaries (hexagonal rules only if your code is hexagonal; an MVC or layered app is checked as MVC or layered), data integrity, JPA queries, transactions, threading and virtual threads, migrations and API compatibility. It reads your standards first, checks one file further before it flags anything, and tags each finding Certain, Likely or Possible. `code-review` adds the same reviewer by itself when a diff touches Java.
- `code-review` on a teammate's PR: coaching mode, with teachable notes. It drafts comments and never posts them unless you ask.
- `delegate`: "do the typing on a cheaper model". The strong model makes the calls and writes a tight brief, a cheaper model does the edits, and nothing counts until the checks pass and the diff is read. In Claude Code, `/model opusplan` does the same split for a whole session: it plans on Opus and builds on Sonnet. In Cursor and Codex, run the saved plan in a new session set to a cheaper model.
- `retro`: the agent keeps making the same mistake? Run this. It turns the mistake into a check, a test or a rule.

The full list is in [SKILLS.md](SKILLS.md).

### For your role

| You are | Start with |
|---|---|
| Team lead | `update lead` each week, `code-review` in coaching mode on PRs, `retro` when a mistake repeats, the team's `memory-bank/focus.md` |
| Architect | `design` (and its review mode for others' designs), `adr`, `standards-detect`, `standards-check` |
| Principal or senior engineer | `grill` and `scope` before work, `code-review` with its risk tier, `delegate` for the typing |
| QA | `qa-test-plan` (risk per case, entry and exit, exploratory charters), `gap-check`, `qa-fix` |
| DevOps or SRE | `deploy-check` (go or no-go, runbooks, SLO alerts), postmortems from `qa-fix`, the forge guards from `setup-project` |
| Security | `security-review` (threat model or audit), the guards below, the secret and dependency scans from `setup-project` |

## 4. What the guards do

Gandalf runs small safety checks on every command and file edit. They're fast and need no network. If a check itself breaks, it lets the action through, so a bug in Gandalf never blocks your work.

**Always blocked**

- `git push --force`, `-f` or a `+` refspec like `git push origin +main` (`--force-with-lease` is fine)
- `--no-verify` on commit, push, merge or rebase
- `rm -rf` on `/` or your home folder
- secrets in new file content: private keys and AWS, GitHub, Slack, Google or `sk-` style API keys

**Asks you first**

- pushing straight to `main` or `master`, including a plain `git push` while you're on main. To protect more branches, set `GANDALF_PROTECTED_BRANCHES=develop,release/*` (comma-separated, `*` for any text) in the environment, for example in the repo's `.claude/settings.json` under `env`. It only adds to main and master
- `git push --mirror`, which can overwrite or delete every branch on the remote (`push-mirror`)
- deleting a branch or tag on the remote (`push-delete`)
- `gh` commands that change the repo on GitHub: merging or approving a PR, deleting, renaming, archiving or editing the repo, deleting a release, and API writes (`gh-remote`)
- `git reset --hard` and `git clean -f`
- `DROP`, `TRUNCATE`, or a `DELETE FROM` with no `WHERE`
- `terraform` or `tofu` apply and destroy, `kubectl` apply and delete, `helm` upgrade and uninstall
- deletes no one can undo: `pulumi destroy`, `cdk destroy`, removing Terraform state, and `aws`, `gcloud` or `az` commands that delete, terminate or deregister
- reading or editing a `.env` file
- changing lint config
- adding a check silencer or a test skip (`@ts-ignore`, `eslint-disable`, `# noqa`, `it.skip` and friends)
- creating `memory-bank/` by writing into it, or adding Gandalf's files to a bank another tool made, before you've said yes

**Warns, for now**

A new rule warns for one release before it may ask, so a false alarm can't stall every project at once. These warn in Claude Code and Codex, and stay silent in Cursor, which can't show a warning before a shell command without stopping it:

- deploys and changes to running workloads: `pulumi up`, `cdk deploy`, `kubectl` patch, scale, drain and `rollout restart`, `helm` install and rollback, `gh workflow run` (`deploy-run`)
- a command that holds what looks like a secret, a heredoc saved to a file included (`secret-in-command`)
- a shell command that writes to a `.env` file (`env-write`) or to lint config (`lint-config-write`): a redirect, `tee`, `cp`, `mv`, `sed -i` or `dd`
- throwing away uncommitted changes: `git checkout -- <path>` or `.`, `git checkout -f`, `git restore` without `--staged`, `git switch --discard-changes`, `git stash drop` and `clear` (`discard-changes`)
- deleting files outside build, cache and temp folders: `rm -r`, `find -delete` or `-exec rm`, and delete calls in a `python -c` or `node -e` one-liner or a script fed to one as a heredoc. `rm -rf node_modules dist`, `/tmp/...` and `find . -name '*.pyc' -delete` pass (`delete-files`)
- running a script straight from the internet: `curl ... | bash`, `bash <(curl ...)`, `sh -c "$(curl ...)"` (`pipe-to-shell`)
- turning hooks or guards off from the shell: pointing `core.hooksPath` anywhere but `.husky` or `.githooks`, deleting or un-executing a hook in `.git/hooks` or `.husky`, shell writes to `.claude/settings.json`, `.cursor/hooks.json` or `.codex/` config, and a commit or push with `SKIP=`, `LEFTHOOK=0` or `HUSKY_SKIP_HOOKS=1` (`HUSKY=0` is blocked with `--no-verify`) (`hooks-off`)
- reading a sign-in file in your home folder (`~/.config/gh`, `~/.git-credentials`, `~/.netrc`, `~/.docker/config.json`, `~/.kube`, `~/.npmrc`, `~/.pypirc`, `~/.pgpass`, `~/.my.cnf`, `~/.vault-token`, the Cargo, RubyGems, Terraform and 1Password CLI sign-ins, `~/.gnupg`, gcloud, Azure, AWS, SSH keys, Claude Code's and Codex's sign-ins), or printing a token with `gh auth token`, `git credential fill`, `gcloud auth print-access-token`, `az account get-access-token` or `security find-generic-password -w` (`credential-read`)

**Talking about a command is fine**

The shell rules read what will run, not what a command only carries.

- A commit message, a search pattern, a PR body or a note saved to a file can name `git push --force` without a stop.
- Text a shell runs is still read: `bash -c "..."`, `ssh host "..."`, a database client, any command Gandalf doesn't know, and a file that is saved and then run on the same line. So is a commit message when the same line goes on to run something Gandalf doesn't know, because that command could read the message back.
- `--dry-run` and `--help` pass for terraform, kubectl and helm, and so does `aws s3`'s `--dryrun`.
- In file content, a key header with no key after it, AWS's documented example ids (ending in `EXAMPLE`) and fillers of one repeated character pass, so you can write docs and tests about secrets.

**Not every tool can ask**

- **Claude Code** shows you a yes or no prompt.
- **Cursor** asks before shell commands. It can't pause on edits yet, so `.env` edits and creating the memory bank are blocked, and the other edit checks go through with a note.
- **Codex** can't pause at all. Risky commands, `.env` edits and creating the memory bank are blocked with a reason. The other edit checks show a warning to you and the agent.

If something is blocked and you really need it, run it yourself. A block also tells the agent not to reword, wrap or split the command to get past the check, and to take the safer way the message names or ask you.

The guards are a seatbelt, not a lock. They fail open: if a hook crashes or runs past 10 seconds, the command goes through. Two things hold even then:

- **The deny list (Claude Code).** `setup-project` offers to add it to the repo's `.claude/settings.json`. Claude Code checks it before auto mode and before any hook, in every permission mode, so the agent can't read `.env`, `.env.local`, private keys, `~/.ssh`, `~/.aws` or the sign-in files other CLIs keep in your home folder (gh, git, Docker, Kubernetes, npm, PyPI, Cargo, RubyGems, Postgres, MySQL, Vault, Terraform, 1Password, GPG, gcloud, Azure, Claude Code, Codex), print a token with `gh auth token`, or force-push. `.env.example` stays readable. It can't stop a script that opens a file itself; for that, turn on Claude Code's sandbox.
- **A GitHub ruleset.** Protect `main` with a ruleset that requires a PR and blocks force-pushes and deletion. That holds whatever tool or agent sends the push.

**The sandbox (Claude Code, pilot)**

The deny list stops the agent reading `.env`, but not a test or a package it installs. The sandbox does: shell commands, and every program they start, can only write inside the repo and reach the hosts you list, and Claude Code already hides `~/.ssh`, `~/.aws` and other credential folders from them. `setup-project` offers a strict profile: a blocked command fails instead of quietly rerunning outside the sandbox.

- Try it on one repo for a week before offering it to every team.
- Linux and WSL2 need `bubblewrap` and `socat`; macOS works as is; native Windows can't.
- An install that fails on a new host: add the host to `sandbox.network.allowedDomains`. A tool that can't run sandboxed, like `docker`: add it to `sandbox.excludedCommands`, knowing it then runs with your full access.
- It's a seatbelt, not a security boundary. Gandalf's hooks and MCP servers run outside it.

**Done gate (Claude Code)**

The rule "say done only after the real gates ran" is checked, not just asked for. When a turn changes files and the gates in `AGENTS.md` haven't passed on the code as it is now, you get a line saying which ones didn't run (`done-gate`). It only counts a gate the agent ran from the repo root, in the foreground, on its own or joined with `&&`, that exited 0. It never runs your commands itself, and `memory-bank/` notes don't count as changes.

- `- Done gate: enforce` in `AGENTS.md` sends the agent back to run the gates instead, once per state of the code; stopping again lets it through with the warning.
- `- Done gate: off`, or `GANDALF_DISABLED=done-gate`, turns it off.
- Cursor and Codex don't have it yet; there the rule is still a line the agent reads.

**Floor guard (at review and before deploy)**

`code-review` and `deploy-check` run the floor guard. It flags changes that quietly lower the quality bar:

- silenced checks, skipped or deleted tests, fewer assertions
- empty catch blocks, stubs and "not implemented" errors
- lower coverage thresholds, and looser lint, TypeScript or test config
- new entries in ignore, baseline or allowlist files
- CI steps allowed to fail (`continue-on-error`, `|| true`)
- any change to a rule file (`AGENTS.md`, `CLAUDE.md`, `memory-bank/standards.md`, the team's `memory-bank/focus.md`, CODEOWNERS, CI, agent settings). A person should review these.

For each finding, fix it or write in the PR why it's needed. Making the bar stricter is never flagged. A project can also copy `floor-guard.js` into its CI.

**The usage log (opt-in)**

Set `GANDALF_LOG=1` in the environment your agent starts from, and every guard check and every Gandalf or superpowers skill load (Claude Code only) adds one line to `~/.gandalf/log.jsonl`: the time, the tool, the rule ids, the decision, and a short hash of the session. Never the command, a path, file content or your prompt. Only you can read it, it rolls over at 5 MB and it never leaves your machine. `retro` reads it with `usage-report.js`: which rules fire, which ones fire on harmless commands, and which skills nobody loads. That's how a pilot finds false alarms and dead skills.

**Turning a guard off**

Turn off single rules with `GANDALF_DISABLED=push-main,env-read`, or all of them with `GANDALF_HOOKS=off`. Only do this for a real reason, and say so in the PR. Rule names: `force-push`, `no-verify`, `reset-hard`, `push-main`, `push-mirror`, `push-delete`, `gh-remote`, `rm-rf-root`, `sql-destructive`, `infra-apply`, `deploy-run`, `secret-in-command`, `env-write`, `lint-config-write`, `discard-changes`, `delete-files`, `pipe-to-shell`, `hooks-off`, `credential-read`, `env-read`, `env-file`, `secret-in-content`, `lint-config`, `weakened-check`, `memory-bank-create`, `memory-bank-keep-both`, `memory-bank-rewrite`, `done-gate`.

## 5. What it leaves to you

Gandalf's rules tell the agent to leave these to you, or ask first. The guards back up the riskiest ones.

- deciding what you meant: when the ask, the reason behind it or a decision isn't clear, it asks with options and waits
- merging or approving a PR, and deploying (guarded for `gh`)
- running a migration or an infrastructure change
- force-pushing, or pushing straight to `main` (guarded)
- posting review comments or sending messages
- creating the memory bank, adopting another tool's, or keeping it out of git, before you say yes (guarded)
- committing its setup before you confirm
- saying "done" without running the real tests and lint, and showing you what ran

## 6. Your project's memory bank

`memory-bank/` is the project's memory. Every skill reads and writes there, so the next person (or agent) picks up where you left off. It's made for a team: one small file per item, so ten people can add work on ten branches and merge without conflicts.

```
memory-bank/
  focus.md        what the whole team is on (the lead keeps it)
  now/<you>.md    your in flight, blocked and next. Only you edit it.
  decisions/      one file per decision; big ones link an ADR
  todo/           one file per feature, change request or tweak
  patches/        one file per hotfix, bug, follow-up or debt
  standards.md    your coding standards; reviews check against this
  specs/ design/ adr/ plans/ qa/   docs for open work
  runbooks/       one per service: deploy, rollback, health
  postmortems/    one per incident, blameless; never archived
  archive/        finished items by month, with their docs
  index.md        every open item, generated (not in git)
  local/          your scratch notes (not in git)
```

Each item is a short file like `todo/2026-12-02-retry-failed-payments.md`: a title, a status, dates and an owner on top, then why and links. The file name is its ID, so nobody hands out numbers and two branches never pick the same one.

How it works:

- **It asks first.** Gandalf never creates the bank, adopts one another tool made, moves `docs/` into it or adds it to `.gitignore` without your yes.
- **Already have one from another tool?** Gandalf spots it and shows you one short card. **Switch** moves your files to `archive/before-gandalf-<date>/`, unchanged, and Gandalf builds its own from them. **Keep both** leaves your files alone and adds Gandalf's next to them; after that, Gandalf asks before it edits, moves or renames any of them (`memory-bank-keep-both`). **Not now** changes nothing. It recommends one and says why in a line: it recommends Keep both while anything still uses your files, and never recommends a switch git can't undo. Nothing is ever deleted.
- **Commit it, as a team.** The team shares one memory, reviewed in PRs like code. Gandalf keeps `local/` and the generated `index.md` out of git and lets one person's now file merge from two branches. Keeping it out of git is still your call; either way the choice is written down as a decision. A bank several repos share belongs in its own private git repo.
- **Merges stay boring.** Two people adding items never touch the same file. Changing an item means editing the one line that changed, and Gandalf warns an agent that rewrites a whole file (`memory-bank-rewrite`).
- **On the old tables?** A bank from Gandalf 0.4 or earlier keeps `todo.md` and `decisions.md` tables. Gandalf shows you one short card and, on your yes, splits every row into its own file. The old tables stay unchanged in `archive/`.
- **Only current work at the top.** Mark an item `done` or `dropped` and the archive step moves it to `archive/` after 14 days, with the docs that only it used. Links are fixed as files move.
- **Kept current at checkpoints:** a decision, work started, merged or dropped, end of a session. Say "update memory" any time.
- **Every session starts from it.** Claude Code and Codex load the team focus, your now file and what's in flight when a session starts. In Cursor the rule tells the agent to read them first.

Never put secrets or personal data in it. The memory check fails on anything that looks like a secret.

## 7. Claude Code settings a plugin can't ship

Some of the best controls live in your own settings or your GitHub org, not in a repo, so Gandalf can only point at them.

- **Tell auto mode what you trust.** Auto mode trusts only the repo you're in and its remotes, so pushes to your other repos or writes to a team bucket get blocked. Claude Code ignores `autoMode` in a repo's settings on purpose: put it in `~/.claude/settings.json`, or in managed settings for the whole team. Run `/auto-mode-setup` to draft it, or write it yourself in plain sentences, then check it with `claude auto-mode critique`:

  ```json
  {
    "autoMode": {
      "environment": [
        "$defaults",
        "Source control: github.com/<your-org> and all repos under it",
        "Staging deploys are routine; anything that touches production is sensitive"
      ]
    }
  }
  ```

- **Review tiers.** `code-review` ends with a review tier: docs only needs CI, ordinary code one person, auth, payments, migrations, infra, CI or rule files two. It's advice. Enforce it with CODEOWNERS and a ruleset that requires those reviews (`setup-project` drafts both); an agent never approves or merges.
- **CI is the control every change passes.** Make the default branch require the checks that run your `AGENTS.md` gates. `deploy-check` flags a gate CI skips.
- **Auto-fix and PR Steward.** With the Claude GitHub App on a repo, Claude can watch a PR and fix CI failures and review comments (`/autofix-pr` from the terminal). PR Steward (Team and Enterprise, beta) works on PRs too and never approves or merges. Both are GitHub and org settings, and neither replaces a human review.
- **Cloud sessions.** Each runs in a fresh VM from a saved environment: a setup script installs dependencies, network access is Limited by default (package registries, GitHub and cloud SDKs), and environment variables hold what the session needs. Keep production credentials out of it.

## 8. When something feels off

| Problem | Try this |
|---|---|
| A skill doesn't start by itself | Call it by name. |
| It asks more than you'd like | Reply "yes" to take its picks, or say "go with your picks" for the rest of the task. It lists the calls it made. |
| It guessed instead of asking | Say "grill me on this first". If it keeps happening, run `retro`. |
| The agent doesn't know Gandalf's rules | Start a new session. In Cursor, check that the `gandalf` rule shows under Settings, Rules. |
| The agent doesn't know what's in flight | Check `memory-bank/focus.md` and your file in `memory-bank/now/`, then say "update memory". |
| Gandalf says the memory bank uses the old tables | Say "upgrade the memory bank" and pick from the card. |
| Gandalf says another tool made the memory bank | Say "adopt the memory bank" and pick from the card. Until then it reads the bank but adds nothing. |
| Codex ignores the guards | Run `/hooks` and trust Gandalf's hooks. Needed again after each update. |
| A guard blocked something you need | Run it yourself, or turn that one rule off for the session. |
| The floor guard flags something that's fine | Write why in the PR. There's no ignore marker, on purpose. |
| Gandalf is out of date | See [Updating in the README](README.md#updating). |
| Gandalf got something wrong | Run `retro`, or open an issue on the Gandalf repo. |
