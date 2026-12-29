![A grey-robed wizard on a white horse rides toward the sunrise, staff raised](.github/assets/hero.svg)

<h1 align="center">Gandalf</h1>

<p align="center">
  <b>Turn your AI coding assistant into a careful teammate.</b><br>
  It asks before it guesses, tests before it says "done", guards the risky stuff and remembers your project.<br>
  One free plugin for Claude Code, Cursor and Codex.
</p>

<p align="center">
  <a href="https://github.com/ruh-inon/gandalf/actions/workflows/ci.yml"><img src="https://github.com/ruh-inon/gandalf/actions/workflows/ci.yml/badge.svg" alt="ci"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/works%20with-Claude%20Code%20%C2%B7%20Cursor%20%C2%B7%20Codex-5a4fcf" alt="Works with Claude Code, Cursor and Codex">
</p>

<p align="center">
  <a href="#why-gandalf">Why Gandalf</a> ·
  <a href="#install">Install</a> ·
  <a href="#use-it">Use it</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#guards">Guards</a> ·
  <a href="GUIDE.md">User guide</a>
</p>

## Why Gandalf

AI coding assistants are fast. They also guess what you meant. They skip tests. They say "done" too early. They forget everything by tomorrow. Now and then one runs a command you didn't want.

Gandalf gives your assistant the habits of a careful senior engineer. You install it once. Then you keep asking in plain words. Gandalf makes sure the work is asked about, planned, tested, reviewed and written down.

## What you get

| | What it does | More |
|---|---|---|
| 🙋 **It asks before it guesses** | When your request is unclear, or a decision is yours, it asks a few short questions with options. Then it waits for your answer. | [Use it](#use-it) |
| 🧭 **The right amount of process** | Shape, plan, build, review, ship. A typo fix takes the short road. A risky feature gets every step. | [How it works](#how-it-works) |
| 🛡️ **Guards against accidents** | It blocks dangerous commands, like a force-push or a password in code. It asks before risky ones. | [Guards](#guards) |
| 🧠 **A memory that outlives the chat** | Decisions, to-dos and fixes are saved as small files in your project. | [Memory bank](#memory-bank) |
| 📐 **Your standards, not generic ones** | It reads how your code is built, writes the rules down for you to confirm, and holds new code to them. | [Skills](#skills) |
| 🔍 **A real review before you merge** | Reviewers check standards, missing pieces, security and tests side by side. | [Skills](#skills) |
| 💸 **Lower AI costs** | The strong model makes the decisions. A cheaper model does the routine typing. | [Skills](#skills) |
| 🔁 **Lessons that stick** | A repeated mistake becomes a check, a test or a rule. | [Skills](#skills) |

**You stay in charge.** Merging, approving and deploying stay with you, and Gandalf asks before anything risky.

## Install

**Step 1 of 3. Once per computer.**

![Step 1, once per computer: install, with as little as one command. Step 2, once per project: set up, and it asks before it creates anything. Step 3, every day: just ask in plain words, and Gandalf picks the steps.](.github/assets/quickstart.svg)

You need:

- **An AI coding tool**, installed and signed in: [Claude Code](https://code.claude.com/docs/en/quickstart), [Cursor](https://grok.com/product/build) (now called Grok Build) or [Codex](https://learn.chatgpt.com/docs/codex/cli). Claude Code is the easiest, because Gandalf installs there with one command.
- **Git**, and a project that uses it.
- **[Node.js](https://nodejs.org) 18 or newer.** The guards run on it. Check with `node --version`.

### Claude Code

Run this in your terminal:

```bash
claude plugin install gandalf --marketplace ruh-inon/gandalf@stable
```

That's the whole install. It also covers Claude Code in VS Code and the desktop app on the same computer. Inside a Claude Code session, type `/plugin install gandalf --marketplace ruh-inon/gandalf@stable` instead.

**Check it worked.** Start Claude Code and type `/gandalf`. You should see commands like `/gandalf:workflow`.

### Or let your assistant install it

Paste this into Claude Code, Cursor or Codex:

```text
Install the Gandalf plugin for the AI tool you are running in.
Follow only the Install section of https://raw.githubusercontent.com/ruh-inon/gandalf/stable/README.md.
Show me each command before you run it and wait for my yes.
Tell me which steps I have to do myself.
```

It follows the steps on this page, from the released version. You see every command before it runs. Steps that need your own click stay with you, like trusting the guards in Codex.

### Cursor and Codex

These take a few more steps. They don't install the plugin Gandalf builds on, **superpowers**, by themselves yet, so you add it too.

<details>
<summary><b>Cursor</b> (now called Grok Build)</summary>

<br>

The plugin folder and the steps are the same under both names.

**Just you:** clone Gandalf into the local plugins folder, then run **Developer: Reload Window** or restart the app.

```bash
git clone --branch stable https://github.com/ruh-inon/gandalf.git ~/.cursor/plugins/local/gandalf
```

**Your whole team (recommended):** an admin opens Dashboard → Plugins & MCPs → Team marketplaces → New marketplace → Import from a repository, and adds `https://github.com/ruh-inon/gandalf`. Set Gandalf to **Default On** or **Required**, and turn on **Enable auto refresh**. The Teams plan allows one team marketplace.

**Then add superpowers.** Open **Customize** in the sidebar, find **superpowers** and select **Install**. If your version has the `/add-plugin` command, `/add-plugin superpowers` in Agent chat does the same.

**Check it worked.** Open **Customize**. Gandalf's skills and its rule are listed there.

</details>

<details>
<summary><b>Codex</b></summary>

<br>

```bash
codex plugin marketplace add ruh-inon/gandalf@stable
codex plugin add gandalf@gandalf
codex plugin add superpowers@gandalf
```

The first line adds Gandalf's marketplace. The other two install Gandalf and superpowers. If your Codex doesn't know `plugin add`, run only the first line, then install both from `/plugins`.

**Turn the guards on.** Run `/hooks` and trust Gandalf's hooks. In the desktop app that's **Review hooks**, or Settings → Hooks. Codex skips the guards until you do, and asks again after an update that changes them.

**Check it worked.** Run `/skills`. Gandalf's are listed as `gandalf:...`.

</details>

<details>
<summary>Claude Code older than 2.1.292, or Claude's plugin directory</summary>

<br>

**Older Claude Code** (`claude --version` tells you): run `claude plugin marketplace add ruh-inon/gandalf@stable`, then `claude plugin install gandalf@gandalf`.

**From Claude's plugin directory:** add **superpowers** from the directory too, because the directory doesn't install it for you. Until you do, Claude Code keeps Gandalf switched off and says a dependency is missing. Claude Code and Cowork load all of Gandalf. Chat on claude.ai loads the skills only, without the guards and reviewers.

</details>

Every install command ends in `@stable`. That branch moves only when a release is tagged, so you never get unreleased work. Installed before 0.7.1? See [Updating](#updating).

## Set up your project

**Step 2 of 3. Once per project.** If a teammate already did it and committed the result, skip this step.

Open your project in your AI tool and send the setup skill as a chat message:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:setup-project` | `/setup-project` | `$gandalf:setup-project` |

Setup shows each change and waits for your yes. It can:

1. **Create the memory bank,** a `memory-bank/` folder for the project's notes. You choose whether git tracks it.
2. **Write down your standards.** It reads your code, drafts `memory-bank/standards.md` and marks anything it guessed, so you can correct it.
3. **Add a Gandalf section to `AGENTS.md`,** the file AI coding tools read for project instructions, with your real build, test and lint commands.
4. **Offer Claude Code team settings** in `.claude/settings.json`: offer Gandalf to teammates who open the project, a [deny list](#guards) that holds even if a guard fails, and an optional sandbox that keeps tests and installs inside the project.
5. **Offer GitHub protections:** a CODEOWNERS draft, ruleset settings for `main`, and a pull request check for secrets, vulnerable dependencies and the [floor guard](#guards).

Nothing is saved until you say yes, and nothing is committed until you commit it. Commit the result so the whole team shares one setup.

Already have notes from another tool, an older Gandalf `docs/` folder, or a `CLAUDE.md` file? Setup handles each one and asks first. See [Memory bank](#memory-bank).

## Use it

**Step 3 of 3. Every day.** Say what you want in plain words. Gandalf picks the skills.

A first task looks like this:

```text
You
  Add CSV export to the reports page.

Assistant
  Two quick questions before I start.

  ❓ Q1 - What to export: which rows go in the file?
     a) What's on screen, with its filters (recommended): it's what people see
     b) Every row, ignoring filters
     c) Let people pick columns first

  ❓ Q2 - Big reports: what if there are 100,000 rows?
     a) Build it in the background, email a link (recommended): the page stays fast
     b) Cap the export at 10,000 rows

You
  1a 2b

Assistant
  Got it. I'll write a one-page spec, plan the work, build it test-first
  and review it before I call it done.
```

**How it asks.** It checks your code first, so it only asks what you alone can answer. You get up to four questions at a time, each with two to four options and its recommended pick first. It doesn't act until you answer.

**How you answer.** Reply with letters (`1a 2b`), say `yes` to take every recommended pick, or answer in your own words. Say "go with your picks" to let it decide for the rest of the task; it lists the calls it made. Some tools show the options as a menu instead. Want a plan pressure-tested? Say "grill me on this".

More things you can say:

| You say | What happens |
|---|---|
| "I have a rough idea, help me think it through" | `grill` asks questions until the idea is clear |
| "QA found this bug: ..." | `qa-fix` reproduces it, writes a failing test, fixes it and writes the retest note |
| "Review my branch" | `code-review` runs its reviewers side by side |
| "Are we ready to ship?" | `deploy-check` gives a go or no-go, with evidence |
| "Update memory" | `memory` brings the project's notes up to date |

**Calling a skill by name.** You don't need to, but you can. This is the syntax in each tool:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:<skill>` | `/<skill>` | `$gandalf:<skill>` |

Not sure where to start? Call `workflow`. It maps your task to the right steps. The [user guide](GUIDE.md) covers daily use in more depth.

## How it works

![Two things are always on, in every step: Gandalf asks before it guesses, and guards check every command and file edit. Under them are five steps: Shape (grill), Plan (scope), Build (test first), Review (code-review) and Ship (deploy-check). The floor guard runs at Review and Ship. Every step reads and writes the memory bank.](.github/assets/workflow.svg)

Every task moves through up to five steps: shape, plan, build, review, ship. Three things run in every step:

- **Asking.** Gandalf asks before it guesses, as shown in [Use it](#use-it).
- **[Guards](#guards).** Every command and file edit is checked before it runs.
- **The [memory bank](#memory-bank).** Every step reads it and writes back to it.

The size of the task sets how many steps it gets:

| Your task | Steps |
|---|---|
| Typo, small fix, config tweak | Fix it, then a light `code-review` |
| Normal feature | `scope`, a step-by-step plan, build test-first, then `code-review` and `gap-check` |
| Unclear idea | `grill` first, then as for a normal feature |
| Big or risky (architecture, data, auth, payments, migrations) | Add `design`, `adr` and `security-review`. Review adds a "prove it's unsafe" pass. |
| Bug from QA or production | `qa-fix` |
| Before a release | `deploy-check` |

Two steps are never skipped: review, and running the project's real checks before saying "done".

## Skills

A skill is a short playbook your assistant follows for one kind of job. Describe your task and the right one loads. This table is the full map.

| When you want to... | Skill | What happens |
|---|---|---|
| Start, and you're not sure how | `gandalf:workflow` | Maps your task to the right steps |
| Set up a project | `gandalf:setup-project` | The one-time [setup](#set-up-your-project). You start it. |
| Clear up an unclear request or an open decision | `gandalf:grill` | Questions with options and a recommended pick, then it waits |
| Agree what "done" means | `gandalf:scope` | A one-page spec: the problem, what counts as done, what's out of scope. For a flow with several steps, it offers a preview to walk through first. |
| Make a big design decision | `gandalf:design`, then `gandalf:adr` | Compares two or three options and recommends one, then records the decision. Also reviews someone else's design. |
| Find what could go wrong | `gandalf:security-review` | Threat-models a design, or audits code for security problems |
| Plan the work | Say "plan it" | A step-by-step plan the assistant follows. To hand work to people, `gandalf:tickets` writes tickets instead. |
| Build it | Say "build it" | Task by task, test first |
| Cut AI costs | `gandalf:delegate` | The strong model decides, a cheaper one types, you check the diff |
| Fix a bug | Describe the bug | Finds the root cause before it changes code. For a bug from QA or production, `gandalf:qa-fix` also writes the failing test, the retest note and, after an incident, a postmortem. |
| Review a change | `gandalf:code-review` | A light pass for small changes. Otherwise standards, spec gaps, security and tests in parallel. |
| Check nothing was missed | `gandalf:gap-check` | Traces every requirement in the spec to code and tests |
| Write down your standards | `gandalf:standards-detect` | Finds your code's real architecture and rules, drafts `memory-bank/standards.md`, saves on your yes |
| Health-check a whole module | `gandalf:standards-check` | Audits it against your standards and lists what drifted |
| Review Java or Spring Boot code | `gandalf:java-spring-hexagonal-review` | A backend lead's review. `code-review` adds it by itself on Java changes. |
| Hand a feature to QA | `gandalf:qa-test-plan` | Turns the spec into test cases |
| Release | `gandalf:deploy-check` | A go or no-go with evidence, and an up-to-date runbook for the service |
| Tell people what changed | `gandalf:update <exec\|lead\|pm\|po\|qa\|devops\|ux\|eng>` | A status update written for one reader. For a lead, a weekly view from the memory bank. |
| Stop a repeated mistake | `gandalf:retro` | Turns it into a check, a test or a rule. You start it. |
| Keep the project's notes current | `gandalf:memory` | Updates the memory bank at checkpoints, or when you say "update memory" |

Two skills run only when you call them: `setup-project` and `retro`. [`SKILLS.md`](SKILLS.md) lists every skill with when to use it.

<details>
<summary><b>standards-detect</b>: your code's style, written down</summary>

<br>

It works out the architecture your code already uses (MVC, layered, hexagonal, MVVM, feature modules and more) and the rules in your docs, lint config and tests. It drafts `memory-bank/standards.md` to match and saves it only on your yes. It never suggests a style your code doesn't use. Reviews then hold new code to these standards.

</details>

<details>
<summary><b>java-spring-hexagonal-review</b>: the Java and Spring Boot pack</summary>

<br>

Gandalf's core works with any language. A stack pack adds expert review for one stack. There is one so far. It reviews Java and Spring Boot code the way a backend lead would: boundaries, data integrity, queries, transactions, threading, migrations and API compatibility. Hexagonal rules apply only to hexagonal code. Your project's standards always win.

</details>

<details>
<summary><b>delegate</b>: strong model decides, cheaper model types</summary>

<br>

Once the design is settled, much of the rest is routine typing. `delegate` keeps decisions on the strong model and hands routine edits to a cheaper one, with a brief that leaves no open choices. Nothing counts as done until the checks pass and the diff is read. It never hands off risky parts, like auth, payments or migrations.

</details>

<details>
<summary><b>retro</b>: turn mistakes into checks</summary>

<br>

Run `retro` when your assistant keeps making the same mistake. It reads the session, recent commits and review comments, and groups the mistakes. It fixes each one at the strongest level that works: code structure, then types, then an automatic check, then a test, and written rules last. It shows its findings and changes nothing without your OK.

</details>

## Memory bank

The memory bank is the `memory-bank/` folder in your project. It holds the project's notes, so the next session, or the next teammate, picks up where you stopped.

```
memory-bank/
  focus.md        what the whole team is on (the lead keeps it)
  now/<you>.md    your in flight, blocked and next. Only you edit it.
  decisions/      one file per decision
  todo/           one file per feature, change request or tweak
  patches/        one file per hotfix, bug or follow-up
  standards.md    your coding standards; reviews check against this
  specs/ design/ adr/ plans/ qa/   docs for open work
  runbooks/       one per service: deploy, rollback, health
  postmortems/    one per incident, blameless; never archived
  archive/        finished items by month, with their docs
```

- **Made for teams.** One small file per item, so people on different branches can add work and merge without conflicts.
- **Only current work on top.** An item marked done or dropped moves to `archive/` after 14 days.
- **Kept current for you.** Gandalf updates it at checkpoints: a decision, work started, merged or dropped, the end of a session. You can also say "update memory".
- **No secrets.** Don't put passwords or personal data in it. The memory check fails on anything that looks like a secret.
- **Created only on your yes.** The same goes for keeping it out of git.

<details>
<summary>Already have notes from another tool, or an older Gandalf setup?</summary>

<br>

**A memory bank another tool made** (like Cline's): Gandalf shows one short card with three choices and recommends one.

- **Switch** moves your files to `archive/before-gandalf-<date>/`, unchanged, and Gandalf builds its bank from them.
- **Keep both** leaves your files where they are and adds Gandalf's next to them. Gandalf then asks before it edits, moves or renames any of yours. It recommends this while another tool still uses your files.
- **Not now** changes nothing.

Nothing is deleted, and Gandalf never recommends a move that git can't undo.

**An older Gandalf `docs/` folder:** setup offers to move it into the bank. A `docs/` folder Gandalf didn't make stays put.

**A `CLAUDE.md` file:** setup adds an `@AGENTS.md` line to it, because Claude Code skips `AGENTS.md` when a `CLAUDE.md` exists.

</details>

The [user guide](GUIDE.md#6-your-projects-memory-bank) covers the memory bank in more depth.

## Guards

Guards check every command and file edit before it runs. They're fast, run on your computer and never use the network.

| 🚫 Always blocked | ✋ Asks you first |
|---|---|
| Force-pushing, which overwrites shared history. `--force-with-lease` is fine. | Pushing straight to `main` |
| Skipping your project's checks with `--no-verify` | Merging or approving a pull request, or deleting a branch or tag on GitHub |
| `rm -rf` on `/` or your home folder | `git reset --hard`, `git clean -f`, and `DROP`, `TRUNCATE` or a `DELETE` with no `WHERE` |
| Passwords, API keys and private keys in new code | Infrastructure changes with terraform, kubectl or helm, and deletes with Pulumi, CDK or the aws, gcloud and az CLIs |
| | Reading or editing a `.env` file |
| | Changing lint config, silencing a check or skipping a test |
| | Creating the memory bank before you've said yes |

Deploys, secrets typed into a command, and shell writes to `.env` or lint config get a warning for now. If a guard blocks something you really need, run it yourself.

- **Not every tool can ask.** Claude Code shows a yes or no prompt. Cursor asks before shell commands but can't pause on file edits, so it blocks `.env` edits and creating the memory bank, and lets other edits through with a note. Codex can't pause at all: it blocks risky commands, `.env` edits and creating the memory bank, and warns on the other edit checks. See [What works where](#reference).
- **A seatbelt, not a lock.** If a guard crashes or takes over 10 seconds, the action goes through, so a bug in Gandalf never blocks your work. Two things hold even then: the deny list setup offers for Claude Code (no reading secret files or CLI sign-ins, no force-push), and a GitHub ruleset on `main` that requires a pull request and blocks force-pushes and deletion.
- **The done gate (Claude Code).** When a turn changes files and the checks listed in `AGENTS.md` haven't passed since, you're told which ones didn't run. Add `- Done gate: enforce` to `AGENTS.md` to send the assistant back to run them. Gandalf never runs your commands itself.
- **The floor guard.** At review and before a release, it flags changes that quietly lower the quality bar: skipped or deleted tests, silenced checks, lower coverage targets, CI steps allowed to fail.
- **Turning a guard off.** Turn off single rules with `GANDALF_DISABLED=push-main,env-read`, or all of them with `GANDALF_HOOKS=off`. Do it only for a real reason, and say so in the pull request.

<details>
<summary>The exact rules</summary>

<br>

| Hook | Blocks | Asks |
|---|---|---|
| `session-start` | - | Injects the short rules in `hooks/rules.md`, plus the project's `memory-bank/focus.md`, your own `memory-bank/now/<you>.md` and the items in flight (Claude Code, Codex; Cursor loads the rules as a rule, which points at them). A bank another tool made gets a pointer instead, until the user adopts it |
| `guard-bash` | force-push, including a `+` refspec (lease is fine), `--no-verify`, `rm -rf /` or `~` | push to main/master or a branch in `GANDALF_PROTECTED_BRANCHES` (by name, `refs/heads/main`, `--all`, or a plain `git push` while on one), `push --mirror`, deleting remote branches or tags, `gh` merges, approvals, repo deletes, renames, settings and API writes, `reset --hard`, `clean -f`, DROP/TRUNCATE and `DELETE` with no `WHERE`, terraform/kubectl/helm changes, Terraform state removal, Pulumi and CDK destroys, deletes with the aws, gcloud and az CLIs, reading `.env`, moving, renaming or deleting another tool's memory bank files the user chose to keep (`memory-bank-keep-both`). Git options before the subcommand (`git -C dir push`) don't hide a command. Text a command only carries (a commit message, a search pattern, a PR body, a heredoc saved to a file) isn't read as a command; text a shell runs (`bash -c`, `ssh`, a database client, any command Gandalf doesn't know) still is. `--dry-run` and `--help` pass for terraform, kubectl and helm, and so does aws s3's `--dryrun`. Warns, for one release before it may ask: deploys (`deploy-run`), a secret in a command (`secret-in-command`), shell writes to `.env` or lint config (`env-write`, `lint-config-write`), throwing away uncommitted changes (`discard-changes`), deleting files outside build and cache folders (`delete-files`), `curl ... \| bash` (`pipe-to-shell`), turning hooks or agent settings off (`hooks-off`), and reading CLI sign-in files or `gh auth token` (`credential-read`); Cursor stays silent on these, since it can't warn before a shell command without stopping it. A block tells the agent not to reword the command to get past it. |
| `done-gate` | - | Nothing; it reports. Claude Code only. When a turn changed files and the gates in `AGENTS.md` haven't passed on the code as it is now, the user sees which ones didn't run. `- Done gate: enforce` in `AGENTS.md` sends the agent back to run them once per state of the code; `off` turns it off. It never runs a repo command itself |
| `guard-edit` | secrets or private keys in new content. A key header with no key after it, AWS's documented `...EXAMPLE` ids and one-character fillers pass, so docs and tests about secrets can be written | editing `.env` files, lint config, adding a check silencer or test skip (`weakened-check`), creating `memory-bank/`, or adding Gandalf's files to a bank another tool made, before the user said yes (`memory-bank-create`), editing kept files from another tool's bank or dropping links to them (`memory-bank-keep-both`). Warns when an edit rewrites most of a shared bank file (`memory-bank-rewrite`) |
| `log-skill` | - | Nothing; it never prints. Claude Code only, and only with `GANDALF_LOG=1`: notes which Gandalf or superpowers skill loaded (any other skill as "other") in `~/.gandalf/log.jsonl`, where the guards log their checks too. No command, path or prompt goes in it |

**Floor guard.** `node skills/code-review/floor-guard.js [--base <ref>]` diffs the working tree (untracked files included) against the merge base and flags silenced checkers, skipped or deleted tests, lost assertions, stubs and empty catches (multi-line ones too), loosened coverage thresholds, lint, type or test config that got looser, and CI steps allowed to fail. Any change to a file that sets the rules (AGENTS.md, CLAUDE.md, `memory-bank/standards.md`, the team's `memory-bank/focus.md`, CODEOWNERS, CI, agent settings) is flagged for a human reviewer. Tightening is silent. It prints the rule and file:line, never the matched text. Exit 0 clean, 1 findings, 2 couldn't run. `code-review` and `deploy-check` run it; it's one dependency-free file, so a project can copy it into CI too.

The [user guide](GUIDE.md#4-what-the-guards-do) lists every rule by name.

</details>

## Questions

**Does it cost anything?** Gandalf is free and [MIT licensed](LICENSE). You pay for your AI tool as before. A change that's planned, tested and reviewed uses more of your AI plan than a quick guess. That's why small tasks take the short road, and why `delegate` exists.

**Is it safe to install?** Plugins can run scripts on your computer, so it's a fair question. Gandalf is text files plus a few small scripts. Three run by themselves: one loads Gandalf's rules and your project's notes when a session starts, and two check each command and file edit. The rest run only when a skill needs them. They read your code, keep the memory bank in order, and call `git` for local facts and file moves, never to push or fetch. The scripts have no dependencies and never use the network. They're plain JavaScript you can read in [`hooks/scripts/`](hooks/scripts). There's no account, no server and no tracking. Gandalf sends no data anywhere.

**Does it work with my language?** Yes. Gandalf reads how your project is built and follows that, in any language. Java and Spring Boot also get a [specialist reviewer](#skills).

**Why is there a second plugin called superpowers?** Gandalf builds on it for planning, test-first building and debugging. You keep working through Gandalf. The Claude Code command installs it for you; elsewhere you add it during [install](#install).

**How do I remove it?**

- **Claude Code:** `claude plugin marketplace remove gandalf` removes Gandalf and superpowers.
- **Cursor:** delete `~/.cursor/plugins/local/gandalf` and reload the window. On a team marketplace, an admin removes it. Uninstall superpowers too, if nothing else uses it.
- **Codex:** `codex plugin remove gandalf@gandalf`, `codex plugin remove superpowers@gandalf`, then `codex plugin marketplace remove gandalf`.

The files setup made in your project (`memory-bank/`, the Gandalf section in `AGENTS.md`, `.claude/settings.json`) are yours to keep or delete.

**Something not working?**

| Problem | Try this |
|---|---|
| Nothing changed after installing | Start a new session. In Claude Code, `/reload-plugins` does it without a restart. |
| `/gandalf` shows nothing in Claude Code | Check the install with `claude plugin list`, then start a new session. |
| Claude Code says a dependency is missing | Add superpowers. This happens when Gandalf came from Claude's plugin directory. |
| A skill doesn't start by itself | Call it by name. |
| It asks more than you'd like | Reply `yes` to take its picks, or say "go with your picks" for the rest of the task. |
| It guessed instead of asking | Say "grill me on this first". If it keeps happening, run `retro`. |
| Codex ignores the guards | Run `/hooks` and trust Gandalf's hooks. Do it again after each update. |
| A guard blocked something you need | Run it yourself, or turn that rule off for the session. |

The [user guide](GUIDE.md#7-when-something-feels-off) has more. You're welcome to [open an issue](https://github.com/ruh-inon/gandalf/issues).

## Updating

Gandalf has two parts, and they update differently.

**The plugin** (skills, reviewers, guards) comes from this repo.

- **Claude Code.** Turn on auto-update once: `/plugin` → **Marketplaces** → **gandalf** → **Enable auto-update**. It's off by default for marketplaces outside Anthropic's own. Claude Code then checks within ten minutes of your first message in a session. To update by hand:

  ```bash
  claude plugin marketplace update gandalf && claude plugin update gandalf@gandalf
  ```

  Then run `/reload-plugins` in any open session. superpowers updates with it.
- **Codex.** Run `codex plugin marketplace upgrade gandalf`. If `/plugins` still shows the old version, reinstall it there. Then trust the hooks again with `/hooks`.
- **Cursor.** With a team marketplace and auto refresh on, updates arrive within about 10 minutes, or an admin clicks **Refresh**. For a local install, run `git -C ~/.cursor/plugins/local/gandalf pull`, then **Developer: Reload Window**. Cloud agents that are already running keep their version.

**Your project's files** don't update themselves. Setup writes the Gandalf section in `AGENTS.md`, `memory-bank/standards.md` and `.claude/settings.json` once, and then they're yours. When a release's [CHANGELOG](CHANGELOG.md) entry has a **Per-repo refresh** section, run `setup-project` again in each repo. It merges into what's there and shows the diff before it saves anything.

<details>
<summary><b>Which branch you follow</b>, and how to switch if you installed before 0.7.1</summary>

<br>

The install commands follow `stable`, which moves only when a release is tagged. `main` can hold merged work that isn't released yet. Installs from before 0.7.1 follow `main`. To switch:

- **Claude Code.** `claude plugin marketplace remove gandalf`, then the install command above. Removing the marketplace uninstalls Gandalf and superpowers; the install puts both back.
- **Codex.** `codex plugin marketplace remove gandalf`, then `codex plugin marketplace add ruh-inon/gandalf@stable`, then reinstall from `/plugins` and trust the hooks again.
- **Cursor, local install.** `git -C ~/.cursor/plugins/local/gandalf fetch`, then `git -C ~/.cursor/plugins/local/gandalf switch stable`, then **Developer: Reload Window**. The fetch comes first because a clone made before 0.7.1 has never heard of the branch.

Team repos get the same branch from setup, which writes `"ref": "stable"` into `.claude/settings.json`. To hold a repo on one release, set that `ref` to a tag such as `v0.7.1`. The repo's setting doesn't move a personal install from before 0.7.1. Switch it as above.

</details>

<details>
<summary><b>For maintainers:</b> how a release reaches people</summary>

<br>

Gandalf pins `version` in its manifests, and Claude Code keeps everyone on their cached copy until that string changes. A push without a version bump reaches nobody. Bump all five manifests and `package.json` together (a test checks they match), write the CHANGELOG entry, tag the release `vX.Y.Z`, then move `stable` to it: `git push origin 'vX.Y.Z^{commit}:refs/heads/stable'`. That push is a fast-forward, so it never needs force. The tag push publishes the GitHub release with the CHANGELOG entry as its notes, and the `stable` push marks it Latest.

superpowers is pinned to one release in both marketplace files (`ref` for the tag, `sha` for its commit), so an upstream change can't reach your users before you've read it. To move the pin, read the superpowers release notes, change `ref` and `sha` in both files (a test checks they agree) and ship it as a release.

</details>

## Reference

<details>
<summary><b>What's inside</b></summary>

<br>

| | |
|---|---|
| Skills | 20 Gandalf skills, from an unclear idea to a safe release |
| Reviewers | 6 read-only reviewer and advisor agents |
| Guards | 4 hook scripts in Node, no dependencies, fail-open, one engine for all three tools |
| Any stack | Reviews hold code to its own architecture over a stack-agnostic baseline ([ADR 0006](docs/adr/0006-detect-architecture-before-standards.md)) |
| Stack packs | 1: Java and Spring Boot. Your repo's standards override it ([ADR 0003](docs/adr/0003-stack-packs.md)) |
| Index | [`SKILLS.md`](SKILLS.md): every skill, when to use it, in workflow order |

</details>

<details>
<summary><b>What works where:</b> Claude Code, Cursor and Codex side by side</summary>

<br>

| | Claude Code | Cursor | Codex |
|---|---|---|---|
| Skills | `/gandalf:<skill>` | `/<skill>` | `$gandalf:<skill>` |
| Reviewer agents | plugin agents | plugin agents (`readonly`) | the skill briefs a subagent from `agents/<name>.md` |
| Session rules | SessionStart hook | always-on plugin rule (`rules/gandalf.mdc`) | SessionStart hook (trust with `/hooks`) |
| Shell guard | blocks and asks | blocks and asks | blocks only: an ask becomes a block with a reason |
| Edit guard | blocks and asks | blocks (`.env` edits too); other asks go through with a note | blocks (`.env` edits too); other asks become a warning |
| Team auto-enable | `.claude/settings.json` | team marketplace setting | each dev installs it once |
| Deny list (holds when a hook fails) | `.claude/settings.json`, offered by setup | none yet | none yet; Codex's own sandbox is on by default |
| Done gate | warns, or sends the agent back with `enforce` | not yet; a rule line | not yet; a rule line |
| Sandbox profile | offered by setup as a pilot | `.cursor/sandbox.json`, not offered | on by default |

</details>

<details>
<summary><b>Repo layout</b></summary>

<br>

```
.claude-plugin/   Claude Code manifest + marketplace (lists gandalf and its dependency), listing icon
.cursor-plugin/   Cursor manifest
.codex-plugin/    Codex manifest
.agents/plugins/  Codex marketplace (lists gandalf and its dependency)
.github/          CI, issue and PR templates, README images and the icon's source (assets/)
skills/           one folder per skill: SKILL.md, plus its template or script
agents/           architect, security-, standards-, spec-, test-, java-spring-hexagonal-reviewer
hooks/            rules.md, one hook file per tool, scripts/ (shared engine)
rules/            gandalf.mdc: Cursor's always-on rule, generated from hooks/rules.md
docs/adr/         decisions about Gandalf itself
scripts/          build-skills-index.js (SKILLS.md, rules/gandalf.mdc)
tests/            structure, hook, floor-guard and memory-bank tests (node --test)
evals/            routing evals: does a plain request load the right skill (claude plugin eval)
```

</details>

## Contributing

Bug reports, Cursor and Codex testing, and doc fixes help most. If this page confused you anywhere, that's a bug worth reporting. A new skill needs an observed failure from a real session first. See [CONTRIBUTING.md](CONTRIBUTING.md), and [CLAUDE.md](CLAUDE.md) for the rules the repo holds itself to. `npm run check` runs the tests and checks that the generated files are current.

Found a security issue? Report it privately: [SECURITY.md](SECURITY.md). Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Credits and license

Gandalf is [MIT licensed](LICENSE). It builds on [obra/superpowers](https://github.com/obra/superpowers), installed alongside as a dependency, and borrows practices from mattpocock/skills, addyosmani/agent-skills and cursor/plugins pstack, all MIT ([ADR 0001](docs/adr/0001-borrow-practices-not-packs.md)). See [NOTICE](NOTICE) for what came from where. The illustrations in `.github/assets/` and the listing icon are original artwork made for this repo.
