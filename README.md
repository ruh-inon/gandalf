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
  <a href="#new-here-welcome">New here?</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#install">Install</a> ·
  <a href="#just-ask">Your first task</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#the-skills">Skills</a> ·
  <a href="GUIDE.md">User guide</a>
</p>

## New here? Welcome

You don't need to know what a plugin, a skill or a hook is. If you can type a request to an AI coding assistant, you can use Gandalf.

AI coding assistants are fast. Out of the box they also work like a brilliant new hire on day one: they guess what you meant, skip the tests, say "done" too early and forget everything by tomorrow. Now and then one runs a command you really didn't want.

Gandalf is a free add-on that gives your assistant the habits of a careful senior teammate. You install it once. After that you keep typing what you want in plain words, and Gandalf makes sure the work gets asked about, planned, tested, reviewed and written down.

> [!TIP]
> **Four words you'll meet on this page**
>
> - **Plugin:** an add-on for your AI coding tool. Gandalf is one.
> - **Skill:** a short playbook your assistant follows for one kind of job, like reviewing code. Gandalf brings one for every step, from a first idea to a safe release.
> - **Guard:** a safety check that runs before your assistant's commands and file edits.
> - **Memory bank:** a folder of notes inside your project, so tomorrow's session starts where today's stopped.

## What you get

| | In plain words | The&nbsp;skill&nbsp;that&nbsp;does&nbsp;it |
|---|---|---|
| 🙋 **It asks before it guesses** | Not sure what you want, or facing a decision that's yours? It stops and asks a few short questions, each with options and its recommended pick. Then it waits for your answer. | `grill` |
| 🧭 **A clear path for every task** | Shape, plan, build, review, ship. A typo fix takes the short road. A risky feature gets every step. | `workflow` |
| 🛡️ **Guards against accidents** | Dangerous commands are blocked, like overwriting shared history or saving a password in code. Risky ones wait for your yes. | built in |
| 🧠 **A memory that outlives the chat** | Decisions, to-dos and fixes are saved as small files in your project. Already have notes from another tool? Gandalf offers to adopt them, and changes nothing until you pick. | `memory` |
| 📐 **Your standards, not generic ones** | It reads how your project is really built, writes the rules down for you to confirm, and holds new code to them. Any language. | `standards-detect` |
| 🔍 **A real review before you merge** | Reviewers check your standards, missing pieces, security and tests side by side. Java and Spring Boot code gets its own specialist. | `code-review` |
| 💸 **A way to cut AI costs** | The strong model makes the decisions, a cheaper one does the typing, and nothing counts until the result is checked. | `delegate` |
| 🔁 **Lessons that stick** | Same mistake twice? One skill turns it into a check, a test or a rule, so it doesn't come back. | `retro` |

**You stay in charge.** Gandalf leaves merging, approving and deploying to you, and asks before anything risky.

## Start in three steps

![Step 1, once per computer: install, with as little as one command. Step 2, once per project: set up, and it asks before it creates anything. Step 3, every day: just ask in plain words, and Gandalf picks the steps.](.github/assets/quickstart.svg)

Before you start, you need three things:

- **An AI coding tool**, installed and signed in: [Claude Code](https://code.claude.com/docs/en/quickstart), [Cursor](https://grok.com/product/build) (now called Grok Build) or [Codex](https://learn.chatgpt.com/docs/codex/cli). Don't have one yet? Claude Code is the quickest way in, because Gandalf installs there with one command.
- **Git**, and a project that uses it.
- **[Node.js](https://nodejs.org) 18 or newer.** Gandalf's guards run on it. Check with `node --version`.

## Install

**Step 1 of 3. Once per computer.**

**Claude Code** takes one command. Run it in your terminal:

```bash
claude plugin install gandalf --marketplace ruh-inon/gandalf@stable
```

That's the whole install. It fetches Gandalf with everything it needs. The same install covers Claude Code in VS Code and the desktop app on that computer, since they share one plugin list.

Already inside a Claude Code session? Type `/plugin install gandalf --marketplace ruh-inon/gandalf@stable` instead.

**Check it worked.** Start Claude Code and type `/gandalf`. A list of commands like `/gandalf:workflow` means you're set. If nothing shows up, see [Questions](#questions).

Cursor and Codex take a few more steps, because they can't fetch the plugin Gandalf builds on by themselves yet. Open yours:

<details>
<summary><b>Cursor</b> (now called Grok Build)</summary>

<br>

Cursor was renamed Grok Build in late 2026. The plugin folder and the steps are the same under both names.

**Just you:** clone Gandalf into the local plugins folder, then run **Developer: Reload Window** or restart the app.

```bash
git clone --branch stable https://github.com/ruh-inon/gandalf.git ~/.cursor/plugins/local/gandalf
```

**Your whole team (recommended):** an admin opens Dashboard → Plugins & MCPs → Team marketplaces → New marketplace → Import from a repository, and adds `https://github.com/ruh-inon/gandalf`. Set Gandalf to **Default On** or **Required**, and turn on **Enable auto refresh**. The Teams plan allows one team marketplace.

**Then add the plugin Gandalf builds on.** Open **Customize** in the sidebar, find **superpowers** and select **Install**. If your version has the `/add-plugin` command, `/add-plugin superpowers` in Agent chat does the same. Gandalf uses it under the hood; you keep working through Gandalf.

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

The first line tells Codex where Gandalf lives. The other two install Gandalf and superpowers, the plugin it builds on, which Codex can't fetch by itself yet. If your Codex is older and doesn't know `plugin add`, or you prefer menus, run only the first line, then open `/plugins` in Codex and install both from the Gandalf marketplace.

**One more step: switch the guards on.** Run `/hooks` in Codex and trust Gandalf's hooks. In the desktop app that's **Review hooks**, or Settings → Hooks. Codex skips them until you do, and asks again after every update that changes a hook script.

**Check it worked.** Run `/skills` in Codex. Gandalf's are listed as `gandalf:...`.

</details>

<details>
<summary>Claude Code older than 2.1.292</summary>

<br>

Two steps: `claude plugin marketplace add ruh-inon/gandalf@stable`, then `claude plugin install gandalf@gandalf`. `claude --version` tells you which one you have.

</details>

<details>
<summary>Added Gandalf from Claude's plugin directory?</summary>

<br>

Add **superpowers** from the directory too. It's the plugin Gandalf builds on, and the directory doesn't bring it along the way the command above does. Until superpowers is there, Claude Code keeps Gandalf switched off and tells you a dependency is missing.

What loads depends on where you use it. Claude Code and Cowork load all of Gandalf: skills, reviewers and guards. Chat on claude.ai loads the skills only, so the guards and the reviewer agents don't run there.

</details>

The `@stable` at the end means you get released versions only, never half-finished work. Installed before 0.7.1? See [Updating](#updating).

## Set up your project

**Step 2 of 3. Once per project.** If a teammate already did it and committed the result, skip this step.

Open your project in your AI tool and type the setup command into the chat, like any other message:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:setup-project` | `/setup-project` | `$gandalf:setup-project` |

It asks before it creates anything, then it:

1. **Creates the memory bank**, a `memory-bank/` folder for the project's notes, and asks whether to commit it with your code or keep it out of git.
2. **Writes down your standards.** It reads your real code, drafts `memory-bank/standards.md` and marks anything it guessed, so you can correct it.
3. **Introduces itself to your tools.** It adds a short Gandalf section to `AGENTS.md`, the file AI coding tools read for project instructions, with your real build, test and lint commands.
4. **Offers three team settings** for Claude Code, in `.claude/settings.json`: teammates are offered Gandalf when they open the project, a deny list keeps secret files and force-pushes off limits even if a guard fails, and a sandbox to pilot, which keeps tests and installs inside the project. It adds only the ones you say yes to.
5. **Offers forge guards** for GitHub: a CODEOWNERS draft, ruleset settings for `main`, and a pull request check that scans for secrets and vulnerable dependencies and runs the floor guard. Again, only the ones you say yes to.

It shows you the changes and waits. Nothing is committed until you say so. Then commit it like any other change, so the whole team shares one setup.

<details>
<summary>Already have notes from another tool, or an older Gandalf setup?</summary>

<br>

- **A memory bank another tool made** (like Cline's): setup shows one short card. It recommends switching to Gandalf, with your files archived unchanged, or keeping both side by side, and it waits for your pick.
- **An older Gandalf `docs/` layout:** setup offers to move it into the bank, again only with a yes. A `docs/` folder Gandalf didn't make stays put.
- **A `CLAUDE.md` file:** setup adds an `@AGENTS.md` line to it, because Claude Code skips `AGENTS.md` when a `CLAUDE.md` exists.

</details>

## Just ask

**Step 3 of 3. Every day.** Say what you want in plain words. Gandalf picks the steps.

Here's roughly how a first task goes:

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

**Answering is easy.** Reply with the letters (`1a 2b`), say `yes` to take every recommended pick, or answer in your own words. In a hurry? Say "go with your picks". It carries on and lists the calls it made. Some tools show the options as a menu to pick from instead of text.

A few more things you can say:

| You say | What happens |
|---|---|
| "I have a rough idea, help me think it through" | `grill` asks a few questions at a time, each with options, until the idea is clear |
| "QA found this bug: ..." | `qa-fix` reproduces it, writes a failing test, fixes it and writes the retest note |
| "Review my branch" | `code-review` runs its reviewers side by side, and checks that nothing lowered the quality bar |
| "Are we ready to ship?" | `deploy-check` gives a go or no-go, with evidence |
| "Update memory" | `memory` brings the project's notes up to date |

You never have to remember a skill's name. When you want a specific one, call it like this:

| Claude Code | Cursor | Codex |
|---|---|---|
| `/gandalf:workflow` | `/workflow` | `$gandalf:workflow` |

Not sure where to start? `workflow` is the front door: it maps your task to the right steps. The [user guide](GUIDE.md) walks through daily use in plain English.

## How it works

![Two things are always on, in every step: Gandalf asks before it guesses, and guards check every command and file edit. Under them are five steps: Shape (grill), Plan (scope), Build (test first), Review (code-review) and Ship (deploy-check). The floor guard runs at Review and Ship. Every step reads and writes the memory bank.](.github/assets/workflow.svg)

- **It asks first, in every step.** Before a task, and whenever a decision is yours, you get short questions with options. It doesn't act on its own pick until you answer.
- **Five steps, sized to the risk.** A typo fix goes straight to a light review. A risky feature gets every step, plus design, a threat model and QA.
- **Guards sit under every step.** They block force-pushes and secrets in code, and ask before a push to main, a destructive command, or an edit that quietly weakens a check. At review and before a release, the floor guard flags changes that lower the quality bar.
- **The memory bank outlives the chat.** Every step reads `memory-bank/` and writes back to it, so the next session, or the next teammate, picks up where you stopped.

### Match the process to the task

| Your task | What to run |
|---|---|
| Typo, small fix, config tweak | Fix it, then `code-review`. Small changes get a light pass. |
| Normal feature | `scope`, then a step-by-step plan, build test-first, then `code-review` and `gap-check` |
| Fuzzy idea | `grill` first, then as above |
| Big or risky (architecture, data, auth, payments, migrations) | Add `design`, `adr` and `security-review`. Review adds a "prove it's unsafe" pass. |
| Bug from QA or production | `qa-fix` |
| Before a release | `deploy-check` |

Two steps are never skipped: review, and running the real checks before saying "done".

## The skills

You don't need to memorise these. Describe your task and the right skill loads by itself. This is the map for when you're curious.

| When you want to... | Use | What happens |
|---|---|---|
| Start, and you're not sure how | `gandalf:workflow` | Maps your task to the right steps |
| Set up a project | `gandalf:setup-project` | The one-time setup from step 2. You start it. |
| Clear up a fuzzy ask or an open decision | `gandalf:grill` | How Gandalf asks by default: options, a recommended pick, then it waits for your answer |
| Agree what "done" means | `gandalf:scope` | A one-page spec: the problem, what counts as done, what's out of scope |
| Make a big design decision | `gandalf:design`, then `gandalf:adr` | Compares two or three options and recommends one, then records the decision. Also reviews someone else's design. |
| Think through what could go wrong | `gandalf:security-review` | Threat-models a design, or audits code for security problems |
| Plan the work | Say "plan it" | A step-by-step plan the assistant follows. Handing the work to people? `gandalf:tickets` writes tickets instead. |
| Build it | Say "build it" | Task by task, test first |
| Cut AI costs | `gandalf:delegate` | The strong model decides, a cheaper one types, you check the diff |
| Fix a bug | Describe the bug | It finds the root cause before it changes code. For a bug from QA or production, `gandalf:qa-fix` also writes the failing test and the retest note, and a postmortem after an incident. |
| Review a change | `gandalf:code-review` | A light pass for small changes. Otherwise standards, spec gaps, security and tests in parallel. |
| Check nothing was missed | `gandalf:gap-check` | Traces every requirement in the spec to code and tests |
| Write down your standards | `gandalf:standards-detect` | Finds your code's real architecture and existing rules, drafts `memory-bank/standards.md`, saves on your yes |
| Health-check a whole module | `gandalf:standards-check` | Audits it against your standards and lists what drifted |
| Review Java or Spring Boot code | `gandalf:java-spring-hexagonal-review` | A backend lead's pass. `gandalf:code-review` adds it by itself on Java changes. |
| Hand a feature to QA | `gandalf:qa-test-plan` | Turns the spec into test cases |
| Release | `gandalf:deploy-check` | A go or no-go with evidence, keeps the service's runbook current, then you finish the branch and open the PR |
| Tell people what changed | `gandalf:update <exec\|lead\|pm\|po\|qa\|devops\|ux\|eng>` | A status update written for one reader. For a lead, a weekly view from the memory bank. |
| Stop a repeated mistake | `gandalf:retro` | Turns it into a check, a test or a rule. You start it. |
| Keep the project's memory current | `gandalf:memory` | Updates the memory bank at checkpoints, or when you say "update memory" |

In Claude Code a skill is `/gandalf:<skill>`, in Cursor `/<skill>` and in Codex `$gandalf:<skill>`. Two skills only run when you call them by name: `setup-project` and `retro`. [`SKILLS.md`](SKILLS.md) has the full index.

### A closer look

<details>
<summary><b>grill</b>: how Gandalf asks</summary>

<br>

Before it starts a task, Gandalf checks that it's sure what you want and why. If it isn't, if a decision is yours to make, or if it needs something only you know, it stops and asks:

- a few questions at a time, never a wall of them
- two to four options for each, with its recommended pick first
- you answer with the letters, "yes" to take its picks, or your own words
- it waits, and doesn't act on its own pick until you say so

It looks things up in your code before it asks, so the questions are about what only you can decide. You can also ask for it: say "grill me on this plan" to have a plan pressure-tested.

</details>

<details>
<summary><b>workflow</b>: the right amount of process</summary>

<br>

`workflow` is where unsure work starts. It checks what you want, picks the step that fits and sizes the process to the change. A small fix skips the steps that add nothing. Two are never skipped: review, and running the real checks before saying "done".

</details>

<details>
<summary><b>standards-detect</b>: your style, written down</summary>

<br>

It reads your code and works out the architecture you already use (MVC, layered, hexagonal, MVVM, feature modules and more) and the rules you already have in docs, lint config and tests. Then it drafts `memory-bank/standards.md` to match and shows you a short card. It saves nothing until you say yes, and it never suggests a style your code doesn't use. Reviews then hold new code to your standards, not generic ones.

</details>

<details>
<summary><b>The Java and Spring Boot pack</b>: a specialist reviewer</summary>

<br>

Gandalf's core works for any language. A stack pack adds what good looks like in one stack, and so far there is one: `java-spring-hexagonal-review`. It reviews Java and Spring Boot code the way a backend lead would: boundaries, data integrity, database queries, transactions, threading, migrations and API compatibility. Hexagonal rules apply only if your code is hexagonal; an MVC or layered app is checked as MVC or layered. Your project's own standards always win, and `code-review` adds this reviewer by itself when a change touches Java.

</details>

<details>
<summary><b>delegate</b>: strong model decides, cheaper model types</summary>

<br>

Once the design is settled, much of what's left is routine typing. `delegate` keeps the decisions on the strong model, hands the routine edits to a cheaper one with a brief that leaves no open choices, and counts nothing as done until the checks pass and the diff is read. It never hands off the risky parts, like auth, payments or migrations.

</details>

<details>
<summary><b>retro</b>: turn mistakes into checks</summary>

<br>

When your assistant keeps making the same mistake, run `retro`. It reads the session, recent commits and review comments, groups the mistakes, and fixes each one at the strongest level that works: the code's structure first, then types, then an automatic check, then a test, and words only as a last resort. It shows you its findings and fixes nothing without your OK.

</details>

## The memory bank

`memory-bank/` is your project's notebook. Every skill reads it and writes to it, so the next session, or the next teammate, picks up where you stopped.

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

- **It asks first.** Gandalf never creates the bank, adopts one another tool made, or keeps it out of git without your yes.
- **Made for teams.** One small file per item, so ten people can add work on ten branches and merge without conflicts.
- **Only current work on top.** Mark an item done or dropped and it moves to `archive/` after 14 days.
- **Kept current for you.** Gandalf updates it at checkpoints: a decision, work started, merged or dropped, the end of a session. Or say "update memory" any time.
- **No secrets.** Never put passwords or personal data in it. The memory check fails on anything that looks like a secret.

<details>
<summary>Already have a memory bank from another tool?</summary>

<br>

Gandalf spots it and shows you one short card with three choices:

- **Switch** moves your files to `archive/before-gandalf-<date>/`, unchanged, and Gandalf builds its own from them.
- **Keep both** leaves your files alone and adds Gandalf's next to them. After that, Gandalf asks before it edits, moves or renames any of yours.
- **Not now** changes nothing.

It recommends one and says why in a line. It recommends Keep both while anything still uses your files, and never recommends a switch git can't undo. Nothing is ever deleted.

</details>

The [user guide](GUIDE.md#6-your-projects-memory-bank) has the full story.

## The guards

Gandalf checks every command and every file edit before it happens. The checks are fast, run on your computer and never use the network.

| 🚫 Always blocked | ✋ Asks you first |
|---|---|
| Force-pushing, which overwrites shared history. The safer `--force-with-lease` is fine. | Pushing straight to `main` |
| Skipping your project's checks with `--no-verify` | Merging or approving a pull request, or deleting a branch or tag on GitHub |
| `rm -rf` on `/` or your home folder | `git reset --hard`, `git clean -f`, and `DROP`, `TRUNCATE` or a `DELETE` with no `WHERE` in a database |
| Passwords, API keys and private keys in new code | Infrastructure changes with terraform, kubectl or helm, and deletes with Pulumi, CDK or the aws, gcloud and az CLIs |
| | Deploys, secrets typed into a command, and shell writes to `.env` or lint config get a warning, for now |
| | Reading or editing a `.env` file |
| | Changing lint config, silencing a check or skipping a test |
| | Creating the memory bank before you've said yes |

If something is blocked and you really need it, run it yourself.

- **Not every tool can pause to ask.** Claude Code shows you a yes or no prompt. Cursor asks before shell commands, but can't pause on file edits yet, so `.env` edits and creating the memory bank are blocked and the other edit checks go through with a note. Codex can't pause at all: risky commands, `.env` edits and creating the memory bank are blocked with a reason, and the other edit checks show a warning.
- **A seatbelt, not a lock.** If a guard itself crashes or takes longer than 10 seconds, the action goes through, so a bug in Gandalf never blocks your work. Two things hold even then: the deny list that setup offers for Claude Code (no reading secret files, no force-push, checked before any guard), and a GitHub ruleset you add to `main` that requires a PR and blocks force-pushes and deletion.
- **The done gate (Claude Code).** When a turn changes files and the project's checks from `AGENTS.md` haven't passed since, you're told which ones didn't run. Set `- Done gate: enforce` in `AGENTS.md` to send the agent back to run them instead. Gandalf never runs your commands itself.
- **The floor guard.** At review and before a release, it flags changes that quietly lower the quality bar: skipped or deleted tests, silenced checks, lower coverage targets, CI steps allowed to fail.
- **Turning a guard off.** Turn off single rules with `GANDALF_DISABLED=push-main,env-read`, or everything with `GANDALF_HOOKS=off`. Only for a real reason, and say so in the PR.

<details>
<summary>The exact rules, for the curious</summary>

<br>

| Hook | Blocks | Asks |
|---|---|---|
| `session-start` | - | Injects the short rules in `hooks/rules.md`, plus the project's `memory-bank/focus.md`, your own `memory-bank/now/<you>.md` and the items in flight (Claude Code, Codex; Cursor loads the rules as a rule, which points at them). A bank another tool made gets a pointer instead, until the user adopts it |
| `guard-bash` | force-push, including a `+` refspec (lease is fine), `--no-verify`, `rm -rf /` or `~` | push to main/master or a branch in `GANDALF_PROTECTED_BRANCHES` (by name, `refs/heads/main`, `--all`, or a plain `git push` while on one), `push --mirror`, deleting remote branches or tags, `gh` merges, approvals, repo deletes, renames, settings and API writes, `reset --hard`, `clean -f`, DROP/TRUNCATE and `DELETE` with no `WHERE`, terraform/kubectl/helm changes, Terraform state removal, Pulumi and CDK destroys, deletes with the aws, gcloud and az CLIs, reading `.env`, moving, renaming or deleting another tool's memory bank files the user chose to keep (`memory-bank-keep-both`). Git options before the subcommand (`git -C dir push`) don't hide a command. Text a command only carries (a commit message, a search pattern, a PR body, a heredoc saved to a file) isn't read as a command; text a shell runs (`bash -c`, `ssh`, a database client, any command Gandalf doesn't know) still is. `--dry-run` and `--help` pass for terraform, kubectl and helm, and so does aws s3's `--dryrun`. Warns, for one release before it may ask: deploys (`deploy-run`), a secret in a command (`secret-in-command`), and shell writes to `.env` or lint config (`env-write`, `lint-config-write`); Cursor stays silent on these, since it can't warn before a shell command without stopping it. |
| `done-gate` | - | Nothing; it reports. Claude Code only. When a turn changed files and the gates in `AGENTS.md` haven't passed on the code as it is now, the user sees which ones didn't run. `- Done gate: enforce` in `AGENTS.md` sends the agent back to run them once per state of the code; `off` turns it off. It never runs a repo command itself |
| `guard-edit` | secrets or private keys in new content. A key header with no key after it, AWS's documented `...EXAMPLE` ids and one-character fillers pass, so docs and tests about secrets can be written | editing `.env` files, lint config, adding a check silencer or test skip (`weakened-check`), creating `memory-bank/`, or adding Gandalf's files to a bank another tool made, before the user said yes (`memory-bank-create`), editing kept files from another tool's bank or dropping links to them (`memory-bank-keep-both`). Warns when an edit rewrites most of a shared bank file (`memory-bank-rewrite`) |

**Floor guard.** `node skills/code-review/floor-guard.js [--base <ref>]` diffs the working tree (untracked files included) against the merge base and flags silenced checkers, skipped or deleted tests, lost assertions, stubs and empty catches (multi-line ones too), loosened coverage thresholds, lint, type or test config that got looser, and CI steps allowed to fail. Any change to a file that sets the rules (AGENTS.md, CLAUDE.md, `memory-bank/standards.md`, the team's `memory-bank/focus.md`, CODEOWNERS, CI, agent settings) is flagged for a human reviewer. Tightening is silent. It prints the rule and file:line, never the matched text. Exit 0 clean, 1 findings, 2 couldn't run. `code-review` and `deploy-check` run it; it's one dependency-free file, so a project can copy it into CI too.

The [user guide](GUIDE.md#4-what-the-guards-do) lists every rule by name.

</details>

## Questions

**Do I have to learn the skill names?** No. Describe the task and the right skill loads. The names are there for when you want one specific step.

**Will it do things behind my back?** No. Setup shows you its changes and waits. The memory bank is only created on your yes. Merging, approving and deploying stay with you, and it asks before anything risky.

**Does it cost anything?** Gandalf is free and [MIT licensed](LICENSE). You pay for your AI tool as before. A change that's planned, tested and reviewed uses more of your AI plan than a quick guess does. That's why small tasks take the short road, and why `delegate` can hand the routine typing to a cheaper model.

**Is it safe to install?** A fair question for any plugin, because plugins can run scripts on your computer. Gandalf is text files plus a few small scripts. Three run by themselves: one loads Gandalf's rules and your project's memory notes when a session starts, and two check each command and file edit before it runs. The rest run only when a skill needs them: they read your code, keep the memory bank's files in order, and call `git` for local facts and file moves, never to push or fetch. The scripts have no dependencies, never use the network, and are plain JavaScript you can read: the guards live in [`hooks/scripts/`](hooks/scripts). There's no account, no server and no tracking: Gandalf sends no data anywhere. Your AI tool talks to its provider exactly as it did before.

**Does it work with my language?** Yes. The core doesn't care about language or framework: it reads how your project is built and follows that. Java and Spring Boot get an extra review pack.

**Why do I see a second plugin called superpowers?** Gandalf builds on it for planning, test-first building and debugging. With the Claude Code install command it arrives with Gandalf; in Cursor and Codex, or from Claude's plugin directory, you add it yourself. Either way, you keep working through Gandalf.

**How do I remove it?**

- **Claude Code:** `claude plugin marketplace remove gandalf` removes Gandalf and the plugin it builds on.
- **Cursor:** delete `~/.cursor/plugins/local/gandalf` and reload the window. On a team marketplace, an admin removes it. Uninstall superpowers too, if nothing else of yours uses it.
- **Codex:** `codex plugin remove gandalf@gandalf`, `codex plugin remove superpowers@gandalf`, then `codex plugin marketplace remove gandalf`.

The files setup made in your project (`memory-bank/`, the Gandalf section in `AGENTS.md`, `.claude/settings.json`) are yours to keep or delete.

**Something feels off?**

| Problem | Try this |
|---|---|
| Nothing changed after installing | Start a new session. In Claude Code, `/reload-plugins` does it without a restart. |
| Claude Code says a dependency is missing | Add superpowers too. That happens when Gandalf came from Claude's plugin directory: see [Install](#install). |
| A skill doesn't start by itself | Call it by name. |
| It asks more than you'd like | Reply "yes" to take its picks, or say "go with your picks" for the rest of the task. |
| It guessed instead of asking | Say "grill me on this first". If it keeps happening, run `retro`. |
| Codex ignores the guards | Run `/hooks` and trust Gandalf's hooks. Needed again after each update. |
| A guard blocked something you need | Run it yourself, or turn that one rule off for the session. |

The [user guide](GUIDE.md#7-when-something-feels-off) has more, and you're welcome to [open an issue](https://github.com/ruh-inon/gandalf/issues).

## Updating

Gandalf has two layers, and they update differently.

**The plugin** (skills, agents, hooks) comes from this repo.

- **Claude Code.** Turn on auto-update once: `/plugin` → **Marketplaces** → **gandalf** → **Enable auto-update**. It starts off for marketplaces outside Anthropic's own. After that, Claude Code checks in the background within ten minutes of your first message in a session. To update by hand:

  ```bash
  claude plugin marketplace update gandalf && claude plugin update gandalf@gandalf
  ```

  Then run `/reload-plugins` in any session that's already open. Gandalf's dependency updates with it.
- **Codex.** Run `codex plugin marketplace upgrade gandalf`. It refreshes the marketplace and Gandalf's files. If `/plugins` still shows the old version, reinstall it there. Then trust the hooks again with `/hooks`, because Codex skips a changed hook script until you do.
- **Cursor.** With a team marketplace and auto refresh on, updates arrive by themselves within about 10 minutes, or an admin clicks **Refresh**. For a local install, run `git -C ~/.cursor/plugins/local/gandalf pull`, then **Developer: Reload Window**. Cloud agents that are already running keep the version they started with.

**Your project's files** don't update themselves. `setup-project` writes the Gandalf block in `AGENTS.md`, `memory-bank/standards.md` and `.claude/settings.json` once, and after that they're yours. When a release's [CHANGELOG](CHANGELOG.md) entry has a **Per-repo refresh** section, run `setup-project` again in each repo. It merges into what's there and shows you the diff before anything is saved.

<details>
<summary><b>Which branch you follow</b>, and how to switch if you installed before 0.7.1</summary>

<br>

The install commands above follow `stable`, which only moves when a release is tagged. `main` can hold merged work that isn't released yet. If you installed before 0.7.1 you follow `main`. To switch:

- **Claude Code.** `claude plugin marketplace remove gandalf`, then the install command above. Removing the marketplace uninstalls Gandalf and superpowers first; the install puts both back.
- **Codex.** `codex plugin marketplace remove gandalf`, then `codex plugin marketplace add ruh-inon/gandalf@stable`, then reinstall from `/plugins` and trust the hooks again.
- **Cursor, local install.** `git -C ~/.cursor/plugins/local/gandalf fetch`, then `git -C ~/.cursor/plugins/local/gandalf switch stable`, then **Developer: Reload Window**. The fetch comes first because a clone made before 0.7.1 has never heard of the branch.

Team repos get the same branch from `setup-project`, which writes `"ref": "stable"` into `.claude/settings.json`. To hold a repo on one release instead, set that `ref` to a tag such as `v0.7.1`. If you installed Gandalf yourself before 0.7.1, the repo's setting doesn't move you: your own marketplace entry stays in force until you switch as above.

</details>

<details>
<summary><b>For maintainers:</b> how a release reaches people</summary>

<br>

Gandalf pins `version` in its manifests, and Claude Code keeps everyone on their cached copy until that string changes. In Claude Code, a push without a version bump reaches nobody. Bump all five manifests and `package.json` together (a test checks they match), write the CHANGELOG entry, tag the release `vX.Y.Z`, then move `stable` to it: `git push origin 'vX.Y.Z^{commit}:refs/heads/stable'`. That push is a fast-forward, so it never needs force.

superpowers is pinned to one release in both marketplace files (`ref` for the tag, `sha` for its commit), so a change upstream can't reach your users before you've read it. To move the pin, read the superpowers release notes, change `ref` and `sha` in both files (a test checks they agree) and ship it as a release.

</details>

## Reference

<details>
<summary><b>What's inside</b></summary>

<br>

| | |
|---|---|
| Skills | 20 Gandalf skills, from a fuzzy idea to a safe release |
| Agents | 6 read-only reviewers and advisors |
| Hooks | 4 Node scripts, no dependencies, fail-open, one engine for all three tools |
| Any stack | Gandalf reads your code's real architecture (MVC, layered, hexagonal, MVVM, feature modules...) and holds new code to it, over a stack-agnostic baseline for clean code, errors, security, tests and observability. It never imposes a style your code doesn't use ([ADR 0006](docs/adr/0006-detect-architecture-before-standards.md)) |
| Stack packs | 1: Java and Spring Boot (`gandalf:java-spring-hexagonal-review`), with hexagonal rules only for hexagonal code. The core stays stack-agnostic; packs carry each stack's standards, and your repo's standards override them ([ADR 0003](docs/adr/0003-stack-packs.md)) |
| Floor guard | `skills/code-review/floor-guard.js`: flags changes that quietly lower the quality bar |
| Index | [`SKILLS.md`](SKILLS.md): every skill, when to use it, in workflow order |

**One core, three tools.** The same skills, reviewers and guards everywhere, through thin adapters.

</details>

<details>
<summary><b>What works where:</b> Claude Code, Cursor and Codex side by side</summary>

<br>

| | Claude Code | Cursor | Codex |
|---|---|---|---|
| Skills | `/gandalf:<skill>` | `/<skill>` | `$gandalf:<skill>` |
| Reviewer agents | plugin agents | plugin agents (`readonly`) | the skill briefs a subagent from `agents/<name>.md` |
| Session rules | SessionStart hook | always-on plugin rule (`rules/gandalf.mdc`) | SessionStart hook (trust with `/hooks`) |
| Shell guard | deny and ask | deny and ask | deny only: asks become a deny with a reason |
| Edit guard | deny and ask | deny (`.env` edits too); other asks go through with a note, since Cursor doesn't enforce ask on edits yet | deny (`.env` edits too); other asks become a warning you and the agent see |
| Team auto-enable | `.claude/settings.json` | team marketplace setting | each dev installs it once |
| Deny list (holds when a hook fails) | `.claude/settings.json`, offered by `setup-project` | none yet | none yet; Codex's own sandbox is on by default |
| Done gate ("done" only after the gates ran) | Stop hook: warns, or sends the agent back with `enforce` | not yet; a rule line | not yet; a rule line |
| Sandbox profile | strict `sandbox` settings, offered by `setup-project` as a pilot | `.cursor/sandbox.json`, not offered | on by default |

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

Bug reports, Cursor and Codex testing, and doc fixes are the most useful help. If this page confused you anywhere, that's a bug worth reporting. New skills need an observed failure from a real session first. See [CONTRIBUTING.md](CONTRIBUTING.md), and [CLAUDE.md](CLAUDE.md) for the rules the repo holds itself to. `npm run check` checks that `SKILLS.md` and `rules/gandalf.mdc` are current and runs the tests.

Found a security issue? Please report it privately: [SECURITY.md](SECURITY.md). Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Credits and license

Gandalf is [MIT licensed](LICENSE). It builds on [obra/superpowers](https://github.com/obra/superpowers), installed alongside as a dependency, and borrows practices from mattpocock/skills, addyosmani/agent-skills and cursor/plugins pstack, all MIT ([ADR 0001](docs/adr/0001-borrow-practices-not-packs.md)). See [NOTICE](NOTICE) for what came from where. The illustrations in `.github/assets/` and the listing icon are original artwork made for this repo.
