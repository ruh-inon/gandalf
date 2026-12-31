# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [SemVer](https://semver.org/).

A release that changes what `setup-project` writes into your repo has a **Per-repo refresh** section. Run `setup-project` again in each repo to pick it up.

## [0.12.1] - 2026-12-31

Fixes from `/doctor prompt-audit`, run on v0.12.0 after it was tagged, with `claude --plugin-dir .` so it read this copy: wording that had drifted from the code, the tests or another skill. No hook, test or setup output changes. A live check of the usage log on the same release logged a skill load and a shell pass with no command, path or prompt in either line.

### Fixed

- The reviewer agents (`standards-reviewer`, `security-reviewer`, `java-spring-hexagonal-reviewer`) read `memory-bank/standards.md` and the project's other rules from the diff's base, as `code-review` already did. Before, a PR that loosened the standards could be reviewed against its own looser copy.
- `deploy-check` no longer says light mode is fine for commits made after the reviewed one. They're reviewed in the mode `code-review/review-modes.md` picks, which keeps auth, payments, data, migrations, config and CI out of light mode.
- `adr` links an ADR kept in the repo's own format from its decision item, not from the decisions table that ADR 0005 replaced.
- CLAUDE.md, CONTRIBUTING.md and the PR template now match what the tests check:
  - Adding a skill also means `GUIDE.md` every time, the README skill count, a routing case in `evals/` for a skill the model can load, and `npm run index`.
  - The Per-repo refresh trigger covers every file next to `setup-project`'s `SKILL.md`, including `forge-guards.md`, `ci-checks.yml` and `dependency-cooldown.md`.
  - A shell rule's `ask` becomes a deny in Codex. Only the edit rules declare their own fallback.
  - The usage log line also holds the tool, a session hash and skill names. It still never holds a command, path, file content, prompt or skill arguments.
  - The prompt audit runs from `claude --plugin-dir .`, or it audits the installed copy instead.
  - `npm test` runs every suite, and `npm run check` checks the generated files are current rather than rebuilding them.

### Known limits

- Not changed, waiting on a maintainer's call: the audit suggests "Say your plan in a sentence before a multi-file change" in place of "Plan before multi-file changes" in `hooks/rules.md`, and an exception to ask-first for small reversible choices in `grill` (a test keeps that rule on purpose). Four skill descriptions (`deploy-check`, `java-spring-hexagonal-review`, `qa-test-plan`, `tickets`) put "Use when" late enough that a shortened skill list cuts it; moving it changes routing, so it waits for the routing evals.
- The superpowers session-start text is still shouted. That's upstream.

## [0.12.0] - 2026-12-31

The guards catch more of what goes wrong in real sessions, and a pilot can now count what they do. This release takes the good parts of a December 2026 scan of open-source agent guards (cc-safety-net, destructive_command_guard, claude-guardrails, flow-next, trailofbits' config, superpowers 7.1.0). A probe of 41 risky commands had 23 passing `guard-bash` unseen; all 23 now warn in Claude Code and Codex.

### Added

- `guard-bash` warns, for now, on five more things (CLAUDE.md rule 5). They can become asks in a later minor release:
  - `discard-changes`: `git checkout -- <path>` or `.`, `git checkout -f`, `git restore` that touches the work tree, `git switch --discard-changes` or `-f`, `git stash drop` and `clear`.
  - `delete-files`: `rm -r` on anything but build, dependency, cache and temp folders (`node_modules`, `dist`, `build`, `target`, `.venv`, `/tmp/...` and the like, judged after `..` is resolved), `find -delete` or `-exec rm` unless it only removes junk such as `*.pyc` (with no `-o` or `-not` to widen it), and delete calls in a `python -c`, `node -e` or `-p`, `ruby -e` or `perl -e` one-liner, or in a script fed to one as a heredoc.
  - `pipe-to-shell`: `curl` or `wget` piped into a shell or an interpreter reading stdin, `bash <(curl ...)`, `sh -c "$(curl ...)"`, `eval "$(curl ...)"` and PowerShell's `irm ... | iex`. `| python -m json.tool` and `| jq` pass.
  - `hooks-off`: `git config core.hooksPath` set anywhere but `.husky` or `.githooks`, deleting, moving or un-executing a hook in `.git/hooks` or `.husky`, shell writes, deletes or moves of `.claude/settings.json`, `.claude/settings.local.json`, `.cursor/hooks.json` or `.codex/` config, and a commit, push, merge or rebase run with pre-commit's `SKIP=`, `LEFTHOOK=0` or older husky's `HUSKY_SKIP_HOOKS=1`. `HUSKY=0` stays blocked by `no-verify`; these may join it later.
  - `credential-read`: reading a sign-in file in the home folder (gh, `.git-credentials`, `.netrc`, Docker, Kubernetes, `.npmrc`, `.pypirc`, `.pgpass`, `.my.cnf`, `.vault-token`, Cargo, RubyGems, Terraform, the 1Password and hub CLIs, GPG, gcloud, Azure, AWS, SSH private keys or the whole `~/.ssh`, Claude Code's `.credentials.json`, Codex's `auth.json`), including as a `curl -d @file` upload, and printing a token: `gh auth token`, `gh auth status --show-token`, `git credential fill`, `gcloud auth print-access-token`, `az account get-access-token`, macOS `security find-generic-password -w`. Public keys, `~/.ssh/config` and `ls` pass.
- Every block now ends by closing the detour: "Don't reword, wrap or split it to get past this check." A hard block adds "If a safer way named here reaches the goal, use it; otherwise ask the user"; a block that is an ask the tool couldn't show keeps its existing line. Asks and warnings don't carry it.
- An opt-in usage log. With `GANDALF_LOG=1`, every guard check (passes too) and every Gandalf or superpowers skill load adds one line to `~/.gandalf/log.jsonl`: time, tool, kind, decision, rule ids, whether the decision fell back or stayed silent, and a 12-character hash of the session id. It never holds a command, a path, file content, a prompt or skill arguments. The folder is `0700`, the file `0600`, it rolls over to `log.jsonl.1` past 5 MB, and a log it can't write never changes a decision.
- `log-skill.js`, a Claude Code `PostToolUse` hook on the `Skill` tool that feeds the log. It prints nothing and does nothing unless `GANDALF_LOG` is on. Other plugins' skills are logged as `other`.
- `skills/retro/usage-report.js` counts the log: checks per tool and decision, each rule's fires, and skill loads (`--since 14` or a date, `--file`). `retro` runs it when the log is on, to find false alarms and skills nobody loads.
- `setup-project` offers a 7-day dependency cooldown on its own yes (`skills/setup-project/dependency-cooldown.md`): `min-release-age` for npm 11.10+, `minimumReleaseAge` for pnpm 10.16+ and Bun 1.3+, `npmMinimalAgeGate` for Yarn 4.10+, `exclude-newer` for uv 0.9.17+, and `cooldown` or `minimumReleaseAge` for a Dependabot or Renovate config the repo already has. Only for the managers the repo uses, never lowering a stricter value.
- GitHub releases. Pushing a `vX.Y.Z` tag publishes its release, with the tag's CHANGELOG entry as the notes and a compare link to the version before it (`scripts/release-notes.js`, `.github/workflows/release.yml`). The Latest badge follows `stable`, the branch installs follow: a release tagged before `stable` moves gets the badge when `stable` reaches it. The workflow fails a tag that doesn't match `package.json` or has no CHANGELOG entry, uses only the job token and pins its actions by commit. Run it by hand (Actions > release > Run workflow) to publish any tag that has no release yet; its first run publishes v0.1.0 to v0.11.0.

### Changed

- superpowers is pinned to v7.1.0 (`522986d`) in both marketplace files, up from v7.0.2. Its release notes report Cursor agents no longer committing to `main` (21 of 21 runs before, 0 after) or deleting uncommitted files (24 of 24 before, 0 after). All 12 superpowers skills Gandalf names are still there.
- The deny list `setup-project` offers (`project-permissions.json`) also blocks reading `~/.config/gh`, `~/.git-credentials`, `~/.netrc`, `~/.docker/config.json`, `~/.kube`, `~/.npmrc`, `~/.pypirc`, `~/.gnupg`, `~/.config/gcloud`, `~/.azure`, `~/.claude/.credentials.json`, `~/.codex/auth.json`, `~/.config/op`, `~/.config/hub`, `~/.pgpass`, `~/.my.cnf`, `~/.vault-token`, `~/.gem/credentials`, `~/.cargo/credentials` and `credentials.toml`, and `~/.terraform.d/credentials.tfrc.json`, and running `gh auth token`. 40 rules, up from 18. Claude Code's auto mode now reads `permissions.deny` too (2.1.353).
- ADR 0001's rejected list adds what the scan turned down: a whole harness pack such as ECC, Apache Magpie's maintainer skills, a second vendor's model on every PR, a commit gate that runs the tests, cost guards, and background clean-up agents with auto-merge.

### Fixed

- The 0.10.0 entry's Fixed line had a stray second bullet.

### Per-repo refresh

- Run `setup-project` again in each repo that took the deny list, and say yes to it, to pick up the 22 new rules. If a repo's tooling reads one of those files through the agent (rare: CLIs read them themselves), drop that line.
- The dependency cooldown is new: say yes to it in repos that want it.

### Known limits

- The five new rules only warn for this release, and stay silent in Cursor, which can't warn before a shell command without stopping it.
- They read the command line. A script file that deletes or reads the same things isn't seen; the sandbox and the deny list cover part of that.
- Skill loads are logged in Claude Code only. Cursor and Codex log guard checks but not skills.
- `/doctor prompt-audit` (CLAUDE.md rule 8) wasn't run for this release: it needs a signed-in Claude Code, so run it before tagging.
- The routing evals still haven't run.

## [0.11.0] - 2026-12-14

Planning gets a way to walk through a flow before any code exists, and the build now says when it drifts from what was agreed. Both stay small: one offer in `scope`, one rule line in `workflow`, and a guide that loads only after someone says yes.

### Added

- `scope` offers a flow preview when a feature has two or more screens, three or more steps across two or more components, or something with its own states. It asks once, in the round where it shows the spec, and builds the preview only on a yes. A no is written into the spec as `preview: declined`, so nobody asks again. Never for a hotfix, tweak or patch. Screens get one self-contained clickable HTML file next to the spec (`<spec>.preview.html`). Calls, events and states get a Mermaid diagram inside the spec, which GitHub draws. The details are in `skills/scope/flow-preview.md`: sample data uses obvious placeholders, the spec wins when the two disagree, and only a named person's yes approves a preview. The trigger numbers are starting values.
- The spec template has a `preview:` line: `draft`, `approved by <name> YYYY-MM-DD`, `superseded` or `declined`. Existing specs need no change; a blank line means nobody offered one.
- `design` gives a flow it finds the same offer. `qa-test-plan` adds a charter that walks the build through an approved preview.
- `workflow`: when the build contradicts the agreed spec or its approved preview, the agent says where. Small drift: fix the code, or the spec on the user's yes. Big drift: it proposes restarting from the spec on a new branch and keeps the old one. It only comes up on a contradiction, not at every checkpoint.
- `memory-bank.js check` fails a flow preview (a `*.preview.html` file in `specs/`, `design/`, `adr/`, `plans/` or `qa/`) that loads, links or sends anything over the network: remote scripts, styles, images or links, `fetch`, sockets. Opening a preview can't leak data or run someone else's code. Other HTML in the bank isn't checked, so nothing a team already keeps there starts failing.
- Two routing cases for walking through a flow: a screen flow, and a backend refund flow that may load `scope` or `design`.

### Changed

- `memory-bank.js archive` moves a doc's flow preview (`<doc>.preview.html` next to it) along with the doc, so it leaves with its spec when the work ships. Nothing else named like the doc moves with it.
- `scope`'s description mentions the flow preview, so a request to walk through a flow loads it.
- ADR 0001's rejected list adds a separate mockup or diagram skill, or a bundled diagram tool.
- README tightened so each thing is said once. The skill-calling syntax is one table in "Use it" (it was in four places); how Gandalf asks is explained once (it was in five); the floor guard, process sizing, "you don't need skill names" and adopting another tool's notes each have one home, with links from the rest. Terms are consistent: skill, reviewer, guard, memory bank. The "Asks you first" guard column no longer mixes in warnings, "forge guards" is now "GitHub protections", and the troubleshooting table covers an empty `/gandalf` list. No command, rule or skill changed.
- README: the opening speaks to every reader the same way. "New here? Welcome" and the four-word glossary are gone; a short "Why Gandalf" says the problem and the fix, and the text up to Install uses shorter, plainer sentences. The Install section adds a line to paste into your AI tool, which follows the Install section from the released README, shows each command first and waits for a yes.

### Known limits

- The trigger numbers are a guess. The two-week pilot, with three features and at least one backend flow among them, should tune them.
- GitHub shows an HTML preview's source, not the page, so reviewers open it locally.
- The check reads the file's text, so a URL a script builds while it runs can slip past it. It catches mistakes; it isn't a sandbox.
- The routing evals, the two new cases included, still haven't run.

## [0.10.0] - 2026-12-13

Gandalf covers more of the people who keep software running, not only the person typing the code. This release builds the remaining moves from the December 2026 vision audit: reviews that size their own risk, a lead's weekly view, postmortems and runbooks, forge guards that make review tiers hold, deeper QA plans, AI-feature threats, warn-first shell rules, and routing evals that check the right skill loads.

### Added

- `code-review` sizes the diff (past about 400 changed lines it proposes a split; past 1,000 it asks first) and gives it a risk tier: high for auth, payments, secrets, migrations, data deletes, infrastructure, CI, rule files and anything costly to reverse; low for docs and comments; standard otherwise. The tier picks the review mode and how many people should review, from `review-modes.md` next to the skill: CI alone, one reviewer, or two approvers including CODEOWNERS plus a break-it round and mutation testing on the changed files. This replaces 0.9.0's review tier, which said the same thing in fewer places. The report also drafts the PR description.
- One severity scale, `skills/code-review/severity.md` (Blocking, Should fix, Nit), mapped to security's Critical to Low, QA's S1 to S4 and superpowers' Critical, Important and Minor. `code-review`, `security-review`, `design` review mode and `qa-fix` use it.
- `design` has a review mode for someone else's design doc, RFC or ADR: the architect reviewer checks forces, options, scale, failure modes, security, run cost and rollback, gives a verdict and drafts the comments. It posts nothing unless asked. `design` itself is now for changes that are costly to reverse.
- `scope` keeps one spec per feature: it looks for an existing spec first (`memory-bank/specs/` and `docs/superpowers/specs/`) and fills it in place. Specs and designs carry an SLO line; `deploy-check` asks for the alert that guards it.
- `qa-fix` writes a blameless postmortem to `memory-bank/postmortems/` after an S1 or S2 or any rollback (`postmortem-template.md`). `deploy-check` keeps a runbook per service in `memory-bank/runbooks/` (`runbook-template.md`) and checks it covers the change.
- `qa-test-plan`: entry and exit criteria, a risk rating per case, and exploratory charters.
- `security-review` threat-models AI features with the OWASP Top 10 for LLM Applications and the OWASP agentic risks; its audit mode and the security reviewer check for untrusted text reaching a prompt, model output treated as trusted, tools an agent can call without a person's yes, and token and cost limits.
- `setup-project` offers forge guards, each on its own yes (`forge-guards.md`, ADR 0007): a CODEOWNERS draft, GitHub ruleset settings for `main` for you to apply, and `ci-checks.yml`, a pull request workflow with a secret scan (gitleaks, checksum-verified), a dependency scan (OSV-Scanner) and the floor guard. Every action is pinned by commit and the workflow can only read the repo.
- `memory-bank.js digest --since <date>`: what was decided, finished, started and blocked, what waits on a decision, the team focus and each person's now file. `update lead` starts from it.
- `guard-bash` warns, for now, on four more things (CLAUDE.md rule 5): `deploy-run` (`pulumi up`, `cdk deploy`, `kubectl patch`, `scale`, `drain` or `rollout restart`, `helm install` or `rollback`, `gh workflow run`), `secret-in-command` (a key or token typed into a command), `env-write` (a shell command that writes a `.env` file) and `lint-config-write` (a shell command that writes a lint config such as `.eslintrc` or `ruff.toml`). They can become asks in a later minor release.
- `GANDALF_PROTECTED_BRANCHES` (comma-separated, `*` allowed) adds branches to `push-main`'s list. It only adds: `main` and `master` stay protected.
- Routing evals (ADR 0008): `evals/` holds a case per model-invoked skill for `claude plugin eval`, plus two that must load no Gandalf skill. A manual workflow, `.github/workflows/evals.yml`, runs them on the `ANTHROPIC_API_KEY` secret with the model pinned and a cost ceiling. An offline test checks every skill has a case.
- GUIDE: a "For your role" table (lead, architect, principal or senior engineer, QA, DevOps or SRE, security), and notes on design review, postmortems, runbooks, the lead's view and the forge guards.

### Changed

- `workflow` points at the bank's README instead of repeating the layout, and says to grill or brainstorm a fuzzy ask, not both. `memory` moved the adopt, upgrade and migrate steps to `existing-banks.md` next to it.
- The session hook cuts item titles at 100 characters, so one long title can't crowd out the rest.
- ADR 0001's rejected list now covers behaviour evals only; routing evals moved to ADR 0008.

### Removed

- `scripts/sync-vault.sh`, which copied `SKILLS.md` into one personal Obsidian vault layout. Nothing in Gandalf called it. If you used it, copy `SKILLS.md` yourself.

### Fixed

- ADR 0001 still promised that Gandalf "stays under 6,000 words and 16 always-on descriptions". The skills were past 6,000 words by the time 0.2.0 reached main and total about 9,600 at 0.8.0, with 18 descriptions loading in every session. Its status line says so now, and that the limits tests hold are the ones per skill and per description in `CLAUDE.md` rule 1. No limit on the total is set or removed here.

### Per-repo refresh

Run `setup-project` again to pick up:

- the `Postmortems: memory-bank/postmortems/` link in the `AGENTS.md` block.
- the forge guards offer, if you want CODEOWNERS, the ruleset settings or the CI checks.

### Known limits

- Cursor stays silent on the new shell warnings: Cursor turns a warning on a shell command into an ask, which would skip the warn-first phase. Claude Code and Codex show them.
- The OSV scan in `ci-checks.yml` fails on every known vulnerability in the lockfiles, not only new ones, so an old repo may need an ignore file on day one. Pinned action commits and the gitleaks checksum go stale; update them on purpose.
- The routing evals haven't run yet: they need an API key or a signed-in Claude Code, and each full run costs a few dollars. Run them once before tagging.

## [0.9.0] - 2026-12-13

"Say done only after the real gates ran" is now checked by the harness in Claude Code, not only asked for. This finishes the list from the Dec 9 review of the "Rethinking Claude Code Best Practices" talk: 0.7.0 shipped the deny list, hook timeouts and the prompt audit; this release adds the done gate, a sandbox profile to pilot, a fresh verifier for review findings, a CI check and a guide to the settings a plugin can't ship.

### Added

- `done-gate` (Claude Code): a hook on three events. When a turn changes files and the gates in `AGENTS.md` haven't passed on the code as it is now, you see which ones didn't run. A gate counts only when the agent ran it from the repo root, in the foreground, on its own or joined with `&&`, and it exited 0. The hook never runs a repo command itself (hooks run outside the sandbox) and writes nothing to the repo; it keeps a small per-session file in Claude Code's plugin data folder. Notes in `memory-bank/` don't count as changes. It ships as a warning, as rule 5 asks of a new rule: `- Done gate: enforce` in `AGENTS.md` sends the agent back to run the gates, once per state of the code, and `- Done gate: off` or `GANDALF_DISABLED=done-gate` turns it off. A repo whose gates line still holds the `<build>` placeholders stays silent.
- `setup-project` offers a third Claude Code setting, the sandbox, as a pilot: `project-sandbox.json` (sandbox on, strict, GitHub hosts) plus registry hosts per stack from `sandbox-domains.json`. Tests and installs can then write only in the repo and reach only listed hosts, and Claude Code hides `~/.ssh`, `~/.aws` and other credential folders from them.
- `setup-project` tells you which gates CI doesn't run, and `deploy-check` flags a gate CI skips or a default branch that doesn't require it.
- `code-review` hands the merged findings and the diff, nothing else, to one fresh subagent to verify and rank, since the session that wrote the code is the likeliest to wave a finding away. The report ends with a review tier (docs only: CI; ordinary code: one person; auth, payments, migrations, infra, CI or rule files: two). It's advice for CODEOWNERS and rulesets to enforce; an agent still never approves or merges (ADR 0001).
- GUIDE: the done gate, the sandbox, and a new section on what lives in your own settings or GitHub org: the auto mode `environment` snippet for `~/.claude/settings.json`, review tiers, required CI checks, auto-fix and PR Steward, cloud sessions.

### Changed

- `delegate` names models by alias (`haiku`, `sonnet`, `opus`), so it follows each release, and warns that an unnamed subagent in a `fable` session pays Fable prices for typing.

### Per-repo refresh

Run `setup-project` again to pick up:

- the `- Done gate: warn` line in the `AGENTS.md` block. Without it the gate still warns once the gates line has real commands; the line is there so the team can see and change the mode.
- the sandbox offer, if you want to pilot it. Linux and WSL2 need `bubblewrap` and `socat`; native Windows can't run it.

### Known limits

- Cursor and Codex don't have the done gate yet. Both have stop hooks that send the agent back, but neither was tried on a real session, so there the rule is still a line the agent reads.
- It tells changed files by size, time and mode, not content, so an edit that restores a file's timestamp isn't seen. It checks that the gates ran, not that they test the change; a gate the repo made always pass still passes.
- A gate run with extra arguments (`npm test -- one.test.js`), piped (`| tail`) or in the background doesn't count, on purpose: its exit code doesn't say every gate passed.
- The sandbox is a seatbelt, not a security boundary: Gandalf's hooks and MCP servers run outside it, and `excludedCommands` entries run with your full access.
## [0.8.2] - 2026-12-13

Follow-ups from the December production-readiness review. `standards-detect` splits a monorepo into the apps and packages it really holds, the shell guard asks before a few more deletes no one can undo, two teammates whose names have no Latin letters no longer share one now file, and a change to the team focus needs a human reviewer. No skill, agent or rule was added. No per-repo refresh: nothing `setup-project` writes has changed.

### Fixed

- `standards-detect`: each `package.json`, `pyproject.toml`, `go.mod`, `composer.json`, `Gemfile`, `pubspec.yaml` or `mix.exs` now starts a unit of its own, so a full-stack repo reads as a Python backend and a React frontend instead of one unit at the root with both stacks (root workspace and tooling files used to pull everything up there). A Maven or Gradle build, a .NET solution, a Cargo workspace and a Swift package still make one unit. A build file in a test or fixture folder, a `package.json` that only marks a folder (`{"type": "module"}`), one beside a .NET project file (an ASP.NET project's asset `package.json`, which used to split that project off its solution) and one in `src/` under a package of the same stack don't start a unit. A unit that holds other units needs ten source files of its own to be reported, so a workspace root's scripts aren't a unit. The report names at most eight units it didn't analyse. On 21 real repos, the full-stack FastAPI template went from one "component UI" unit to a FastAPI backend and a React frontend, nopCommerce and the jasontaylordev Clean Architecture template keep their web project in the solution, and no hexagonal-rules verdict changed.
- `standards-detect`: a `storage/` folder is skipped only when it is Laravel's (it holds `framework/` or `logs/`), so a Go or Node `storage` package counts as the repository layer. With a `src/` layout, the package under `src/` is the import root, so a Python app's own imports count as its layers.
- `guard-bash`: `infra-apply` also asks before `pulumi destroy`, `pulumi stack rm`, `cdk destroy`, `cdktf destroy`, `terraform` or `tofu` `state rm`, `state push` and `workspace delete`, and `aws`, `gcloud` or `az` commands that delete, terminate or deregister (`aws s3 rm` and `rb` too). `sql-destructive` also asks before a `DELETE FROM` with no `WHERE` in the same statement. Each is a delete that can't be undone, so they ask now instead of warning first (CLAUDE.md rule 5). `aws s3`'s `--dryrun` passes like `--dry-run`.
- `memory`: a name with no Latin letters or digits (রুহুল আজম, 王伟) gets its own now file, `now/me-<8 hex>.md`, the same on every machine. Before, every such name became `now/me.md`, so two teammates shared one file. If yours is `now/me.md`, run `now` and move your notes to the file it prints.
- `floor-guard`: a change to `memory-bank/focus.md` is flagged for a human reviewer like the other rule files, because the session hook reads it into every teammate's session. A person's own now file is not flagged.

### Changed

- CLAUDE.md rule 8: before 1.0, a rename or removal is a minor release whose changelog entry says what to use or re-run instead, as 0.5.0 already did.

## [0.8.1] - 2026-12-13

The README now welcomes people who have never used a plugin or a skill, and Gandalf is ready to be listed in Claude's plugin directory. Nothing an agent does has changed: no skill, agent, rule or hook was touched, so this is a patch release for the Claude manifest's new description and listing fields. No per-repo refresh: nothing `setup-project` writes has changed.

### Added

- Listing details for Claude's plugin directory, which shows plugins in claude.ai, Cowork and Claude Code. The Claude manifest now carries a display name, an icon, and links to the README, the user guide and the issue tracker. The directory builds the listing from them. Claude Code ignores them, so an install from this repo's marketplace doesn't change. A test checks the links and the icon (a square PNG in a size the directory takes), because the directory reads the icon once and a later release can't swap it.
- The manifest declares that Gandalf reaches no network host (`"network": { "hosts": [] }`), which is what the README has always said. A test now holds the scripts to it: they load only Node's offline modules, and `git` is the only program they start.
- README: a note for people who add Gandalf from the directory. The directory doesn't bring superpowers along, so they add it there too. Chat on claude.ai loads the skills only; the guards and reviewers need Cowork or Claude Code.

### Changed

- The Claude manifest's description says what Gandalf does in plain words, matching the README's opening line, because the directory shows it as the listing's summary. The Cursor and Codex manifests keep theirs.
- The hook tests build their stand-in AWS key id at run time, like the other stand-in secrets in that file, so a scanner reading the repo finds nothing shaped like a key.
- README: the banner and the two diagrams use Markdown image syntax, which the directory's checks ask for. They look the same on GitHub. The "Is it safe to install?" answer now says which scripts run by themselves, which run only when a skill needs them, and that Gandalf sends no data anywhere.
- README rewritten for someone who has never used a plugin or a skill. It opens with a welcome and four words to know (plugin, skill, guard, memory bank), then says what you get in plain words, and walks through three steps: install, set up your project, just ask. A first task is shown as an example, with `grill`'s questions and how to answer them. The main skills each get a short "closer look", and a Questions section covers cost, safety, removing Gandalf and the common snags. The exact hook rules, the "what works where" table and the repo layout moved into expandable sections. No command, rule or skill changed.
- README install steps follow each tool's docs as of December 2026. Codex installs from the command line with `codex plugin add`, which its CLI reference now documents (0.2.0 dropped the command because it wasn't documented then); `/plugins` stays as the other route. Cursor is now called Grok Build: the README says so where you install, with the team marketplace's new menu names, and keeps the name Cursor elsewhere. Node.js 18 or newer is listed as something you need, since the guards run on it.
- The "How it works" diagram shows asking before guessing next to the guards, as the two things that are on in every step. A new quick-start strip shows the three steps.

### Fixed

- `SECURITY.md` still named 0.7.x as the supported line after 0.8.0. It names 0.8.x now, and a test ties that row to the version in `package.json`, so a minor bump can't leave it behind again.

## [0.8.0] - 2026-12-11

Gandalf asks before it guesses, and every question comes with options. Until now the always-on rule let the agent state an assumption and carry on, and `grill` ran only when someone asked for it or an idea was fuzzy. Now grilling is the default: before any task the agent checks that it is sure what the user wants and why, and anything it would have to guess becomes a short round of questions, each with a recommended pick. No skill was added. No per-repo refresh: nothing `setup-project` writes has changed.

### Changed

- `grill` is how Gandalf asks the user anything, not only a pressure test on request. It applies before any task when what the user wants or why isn't certain, during a task when a decision is unclear or an input is needed, and on request as before ("grill me"). Its description, which loads in every session, says so.
- Every question carries two to four options, the recommended one first with a few words on why. A question about what the user wants or why offers the agent's best readings of it. When several options can apply it is a short checklist. A round is at most four questions, most important first; before, it was the whole frontier at once. The user answers with letters (`1a 2c`), "yes" to take every recommended option, or their own words. Where the tool has its own question prompt with choices, the agent uses it.
- A recommendation is never acted on without an answer. A pick is a yes for that question; silence or a skipped prompt is not. "Go with your picks" is, and the agent lists the calls it made. With nobody to answer (a headless run, a subagent) it stops and reports the open questions with their options.
- Always-on rules: "Don't assume silently: state assumptions or ask" becomes "Before any task, be sure what the user wants and why", and anything the agent would have to guess (intent, a decision, an input) goes to `grill`, with options on every question, in any skill.
- `workflow` runs the same check before it picks a phase. Its checkpoint rule is shorter to stay under the word limit; the Remember row still lists the checkpoints.
- README and GUIDE describe the new default, how to answer, and what to say when it asks more than you'd like.
- Tests: the always-on rule and Cursor's generated copy send unclear work to `grill` before any task, with options, in any skill; `grill`'s description and question format keep those promises; `workflow` checks before it picks a phase.

### Known limits

- Being sure what someone wants is a judgement, so no hook can enforce this. It lives in plain words in the always-on rules, the `grill` skill and `workflow`. If an agent still guesses, say "grill me on this first", and run `retro` if it keeps happening.
- `superpowers:brainstorming` (pinned at v7.0.2) asks its first question about the why with nothing to pick from, on purpose. Gandalf's rule says options there too, and the user's own words always count. If brainstorming still asks without options in your repo, add the rule to the repo's `AGENTS.md`: superpowers puts that above its own skills.
- The built-in question prompts differ by tool and model, and some sessions have none. The round is then written in the chat in the same format.

## [0.7.2] - 2026-12-09

The guards stop firing on text that is only talked about. A probe of 72 everyday commands found 13 stopped in every tool although nothing destructive would run: a commit message that names `DROP TABLE`, a search for `terraform apply`, a `kubectl apply --dry-run`. Every wrong stop teaches people to switch the guards off, so this is a fix release. No rule was added and none was removed.

### Fixed

- `guard-bash` reads what will run, not what a command only carries. Quoted text and heredocs are skipped when every command in the pipeline only prints, searches or stores them: `echo`, `printf`, `grep`, `rg`, `git commit -m`, `git log --grep`, `git tag -m`, `gh pr create --body`, a test runner's name filter, a heredoc into `cat`. A flag, a file name and a quoted word with no space in it are always read.
- What still stops, on purpose: text handed to a shell (`bash -c`, `sh <<EOF`, `eval`, `ssh host "..."`, `xargs`), to a database client, or to any command Gandalf doesn't know; a command inside the text (`"$(...)"`, backticks); text saved to a file when anything else on the line could run that file (a shell, a test runner, git with its hooks); a commit message, tag, note, stash or PR body when a later command on the line runs what it is given, because git and gh keep the text and the line could read it back (`git commit -m "..." && git log -1 --format=%B | sh`). When the reader can't be sure (an open quote, a loop, `case`, an `alias`, `eval` or `source` on the line) or fails in any way, the rules read the whole command, as 0.7.1 did.
- `infra-apply` lets `--dry-run` (alone, `=client`, `=server` or `=true`) and `--help`, `-help`, `-h` through for terraform, tofu, kubectl and helm. `--dry-run=none` and `--dry-run=false` still ask, and so does a real run next to a dry run on the same line.
- `secret-in-content`, and the memory bank's `check`, which shares its patterns: a private-key header counts only with key material after it, so a sentence or a scanner test that names the header passes. AWS's documented example key ids (ending in `EXAMPLE`) and tokens of one repeated character (`ghp_xxxx...`) pass. A key with material in any wrapping (plain, JSON-escaped, joined in source, indented in YAML, on one line) and any token that looks random are denied as before.
- `setup-project` step 1 pointed at `decisions.md` and `todo.md`, which 0.5.0 removed. It now says to link a team's own docs from the decision and to-do items that need them.

### Changed

- New file `hooks/scripts/shell-text.js`, the reader `guard-bash` uses. Codex skips a changed hook script until you trust it again, so run `/hooks` after this update.
- README and GUIDE say what the shell rules read and what passes. `CLAUDE.md` rule 5 and `CONTRIBUTING.md` say what it takes to add a command to the reader's lists.
- Tests: the 13 false alarms and 13 more forms agents write pass in all three tools; 53 commands that run something keep their stop in all three tools; a reader that fails to load, throws or answers nonsense leaves every rule working; the reader never changes a command's length on 3,000 random inputs and answers in under a second on 100 KB of quotes. The long lists run a few hooks at a time, so the suite takes about four seconds more than before.
- Checked against 0.7.1 on 3,144 generated commands (20 destructive commands and 4 SQL statements, each wrapped in every way we could think of to run it or only mention it): no stop lost, 377 false alarms gone, 6 stops gained (`echo 'a b'$(git push origin main)'c d'` used to slip through). One guard run takes the same 32 ms.

### Known limits

- Still stops although harmless, left for a later release: a search or test filter behind `sudo`, `npx`, `xargs` or `find -exec`, text inside a loop or after an env prefix (`CI=1 git commit -m "..."`), a note saved to a file on a line that also runs git or a test runner, and a commit message on a line that goes on to run something Gandalf doesn't know (`git commit -m "..." && make deploy`).
- Not new, and not fixed here: `git clean -f`, `--no-verify`, `rm -rf /` and reading `.env` are not seen inside `bash -c "..."` or `ssh host "..."`, and `kubectl -n prod delete` passes because the flag sits before the verb. A file written in one command and run in the next is not seen, in the shell or with the edit tool.
- New with this release, and left open: a `--dry-run` that is really another flag's value is taken for a dry run (`helm upgrade rel chart --description --dry-run`). 0.7.1 asked there only because it asked on every dry run.

## [0.7.1] - 2026-12-09

Installs now hold still until a release says otherwise. superpowers is pinned to one reviewed release, and the install commands and team repos follow a `stable` branch that only moves when a release is tagged.

### Per-repo refresh

In each repo that uses Claude Code's auto-install, run `setup-project` again and say yes to auto-install. It adds `"ref": "stable"` to the Gandalf marketplace entry in `.claude/settings.json` and shows the diff first. If you installed Gandalf yourself before this release, you still follow `main`: "Which branch you follow" in the [README](README.md#updating) has the two commands to switch.

### Changed

- superpowers is pinned to `v7.0.2` (commit `22f0b46`) in both marketplace files, by tag and by commit. Before, every install and update took whatever was on its main branch that day, and its session text loads into every session. To move the pin, change `ref` and `sha` in both files after reading the superpowers release notes.
- The Claude Code and Codex install commands, the Cursor local clone and `project-settings.json` follow the `stable` branch. `main` can hold merged work that isn't released yet without it reaching anyone.
- README: how to switch an install to `stable`, how to hold a repo on one tag, and the maintainer steps for tagging, moving `stable` and moving the superpowers pin. `CONTRIBUTING.md` and `CLAUDE.md` name the same steps.
- Tests: both marketplace files pin the same superpowers tag and commit; `project-settings.json` and every README install command name `stable`; the Cursor switch command fetches before it switches.

## [0.7.0] - 2026-12-09

Gandalf's hard rules now have something behind them that doesn't fail open. Until now every "never" lived in hooks that let the call through when they crash or stall. Claude Code checks deny rules before auto mode and before any hook, in every permission mode, so `setup-project` now offers a small deny list as the backstop. Prompted by Anthropic's "Rethinking Claude Code Best Practices" talk and the current Claude Code docs.

### Per-repo refresh

In each repo that uses Claude Code, run `setup-project` again and say yes to the deny list. It merges `permissions.deny` into `.claude/settings.json` and shows the diff first. Deny rules in a committed `.claude/settings.json` apply to everyone on their next session, with no trust step. If a line blocks a file your team needs (a test fixture named `*.pem`, say), delete that line.

### Added

- Deny list for Claude Code (`skills/setup-project/project-permissions.json`), offered by `setup-project` and merged only on a yes. It stops the agent reading `.env`, `.env.local`, `.env.*.local`, `.env.production`, `.env.prod`, `.env.staging`, `*.pem`, `*.key`, `id_rsa`, `id_ed25519`, `~/.ssh` and `~/.aws`, with the Read tool, Grep, Glob or `cat`-style commands, and stops plain `git push --force` and `-f`. `.env.example`, `.env.sample` and `.env.template` stay readable; `--force-with-lease` still works. If you later turn on Claude Code's sandbox, these Read rules apply to every shell command at the OS level too, so CLIs that read `~/.aws` need an `excludedCommands` entry.
- `setup-project` suggests `/doctor prompt-audit` when a repo already has a long `CLAUDE.md` or `AGENTS.md`.
- `retro` looks for where you were still in the loop: each approval you had to give and each correction you repeated becomes a deny rule, a trusted domain or a CI check. A hook or deny rule that only encodes a preference gets deleted.
- Tests: every hook entry sets a timeout of 10 s or less; the deny list blocks the secrets and force-push forms it should and none of the files or pushes a team needs; skills, agents and the always-on rules contain no shouted emphasis.

### Changed

- Claude Code hooks now set `"timeout": 10`, like the Cursor and Codex hook files already did. Before, a stalled guard could hang for Claude Code's 600-second default before failing open.
- In repos with the deny list, reading or editing `.env`, `.env.local` and the other listed files is denied outright in Claude Code instead of asking. The `env-read` and `env-file` guard rules still ask for any other `.env.*` file, and still cover Cursor and Codex.
- The always-on rules drop two lines current models don't need: "Find facts in the code yourself" and the evidence ranking, which lives in `code-review` and `security-review` where it's used.
- `CLAUDE.md` and `CONTRIBUTING.md`: run `/doctor prompt-audit` before each release and when the default model changes; word rules plainly and put a rule that can't bend in a hook or deny rule. README, GUIDE and SECURITY name the deny list and the GitHub ruleset as the two controls that hold when a hook fails.

## [0.6.0] - 2026-12-08

Gandalf now reads a codebase's real architecture before holding it to anything, and reviews any stack against one stack-agnostic baseline. An MVC or layered Java app no longer gets hexagonal findings, and a .NET, Kotlin Android, PHP or Go team gets architecture-aware reviews without a stack pack ([ADR 0006](docs/adr/0006-detect-architecture-before-standards.md)).

### Per-repo refresh

In each repo with a `memory-bank/standards.md`, run `standards-detect` once. It shows a short card with the architecture it found and proposes only additions: a `Style:` line, an "Enforced by" line and a "Baseline exceptions" section (both new in `standards-template.md`). Nothing changes until you say save. Repos without a `Style:` line still work: reviews run the detector's one-line summary instead.

### Added

- `standards-detect` skill: reads the code, names its architecture with the evidence and a confidence, lists the standards the repo already has, and drafts `memory-bank/standards.md` to match, plus at most five gaps marked `(suggested - confirm)`. One short card, saved only on a yes, never overwriting.
- `standards-detect.js`: read-only, no dependencies, no network. Per unit (each stack in the repo): languages, frameworks, folder and file-name roles, which way internal imports point, framework imports in the domain, and ranked styles (small, MVC, layered, ports and adapters, MVVM, feature modules, modular monolith, component UI), flagging a mixed codebase and whether hexagonal rules apply. Also finds docs, agent rule files (`AGENTS.md`, `.cursor/rules/`, Copilot instructions, Kiro steering, Spec Kit constitution), ADRs, lint config, architecture tests (ArchUnit, Konsist, NetArchTest, Deptrac, go-arch-lint, import-linter, dependency-cruiser, Packwerk and more) and CI. `--brief` prints one line per unit for reviews. Checked against eight well-known open-source repos (Spring PetClinic, buckpal, Now in Android, ardalis CleanArchitecture, go-clean-template, bulletproof-react, domain-driven-hexagon, koel), each named correctly in under 0.2 seconds.
- `architecture-styles.md`: what good looks like in each style, its common drift, and the architecture test that keeps it true per ecosystem; plus DDD, CQRS and events as overlays, and how to handle a codebase moving between styles.
- `best-practices.md`: about seventy checkable rules for any language (design, clean code, errors, input and data, APIs, security per OWASP Top 10:2025 and ASVS 5.0, tests, observability, performance, concurrency, config, dependencies, docs), each with an ID reviewers cite.

### Changed

- `code-review` takes the style from `standards.md` (or the detector) and holds code to that style's rules, never another's, with the baseline as every axis's floor.
- The Java pack's hexagonal section applies only to ports-and-adapters code; elsewhere it checks boundaries against the recorded style and never suggests moving to hexagonal. Its data, JPA, transaction, threading and migration checks apply to all Java code.
- `standards-reviewer` reads the style and the baseline, cites baseline IDs, skips recorded exceptions, and with no style recorded holds new code to the code around it.
- `setup-project` drafts standards through `standards-detect`; `standards-check` audits against the style and the baseline; `design` and the architect reviewer work within the recorded style.
- The always-on rules say to follow the code's own architecture, never another.

### Fixed

- Hexagonal rules apply only where ports and adapters lead, or sit in their own modules beside the leading style. An N-tier or MVC app with a `Domain/` folder of entities (nopCommerce, for one) no longer gets them because the ports-and-adapters candidate scored medium.
- A runner-up style is never rated more confident than the leader; close scores read as medium for both.
- A JVM, C# or PHP unit's own code is its longest shared package prefix (`org.springframework.samples.petclinic`), not its first two segments, so framework and shared-library imports no longer count as the project's layers. `ApplicationCore` counts as the application layer.
- `guard-bash`: a long `rm` flag bundle made the root-delete regex backtrack for minutes, so the hook timed out and every shell rule failed open (Cursor and Codex give up after 10 seconds, about 5 KB of command). The check now reads word by word. It also catches `rm -Rf /`, `rm -r -f /`, `rm --recursive`, `~/`, `"$HOME"` and `/*`.
- `guard-bash`: `no-verify` also blocks `git commit -n`, a `core.hooksPath` override and `HUSKY=0`; `reset-hard` catches `git clean` with `-f` anywhere or `--force`; `gh-remote` catches `gh pr review -a` and merges or approvals sent through `gh api` fields; a push of `@` from main asks like `HEAD`; reading `.env.example` or `.env.template` no longer asks.

## [0.5.0] - 2026-12-06

A team can now commit the memory bank and merge PRs without conflicts: one file per item, no shared counters, a generated index, and a now file per person ([ADR 0005](docs/adr/0005-memory-bank-one-file-per-item.md)). Also fixes four adopt-flow bugs a field test on a Java repo found.

**Breaking:** the shared tables (`decisions.md`, `todo.md`, `patches.md`, `done.md`), `now.md` and the `next` command are gone. A bank on the tables takes no writes until the user upgrades it (see below). Old IDs stay in each item as `legacy_id`.

### Per-repo refresh

In each repo with a Gandalf memory bank, say "upgrade the memory bank". A short card asks first; on a yes, every row becomes its own file, the old tables stay unchanged in `memory-bank/archive/tables-before-<date>/`, `now.md` becomes your `now/<you>.md` and its Focus section starts `focus.md`. Then run `setup-project` again (or edit by hand) so the Gandalf block in `AGENTS.md` points at `focus.md` and `now/` instead of `now.md`, and drops the `tickets/` link. Commit the `.gitignore` and `.gitattributes` lines `init` adds.

### Added

- One file per item: `decisions/`, `todo/` and `patches/` hold one small file each, named `YYYY-MM-DD-<slug>.md`, with `title`, `status`, `opened`, `closed` and `owner` on top. `memory-bank.js new decision|todo|patch "<title>"` makes one. The file name is the ID, so two branches never hand out the same one.
- Per-person now files (`now/<you>.md`, named from `GANDALF_USER` or git's `user.name`, never an email) and a short team `focus.md` the lead keeps. `memory-bank.js now` prints yours.
- `memory-bank.js index` writes `index.md` from the items. It's generated, never committed, and never overwrites a file it didn't write.
- `memory-bank.js upgrade`: a short card, then `upgrade split` moves a bank off the old tables. The tables are kept byte for byte (`git mv` when tracked) and links in the bank are fixed.
- Guardrails for a committed bank: `init` ignores `memory-bank/local/` (personal scratch) and `memory-bank/index.md`, and marks `memory-bank/now/*.md merge=union` so one person's now file edited on two branches still merges. It says what it added. `check` fails when they're missing.
- `check` fails on anything in the bank that looks like a secret, and warns on email addresses and card numbers. The patterns live in `hooks/scripts/secrets.js`, shared with `guard-edit`.
- `memory-bank-keep-both` hook rule (asks; denies where the tool can't ask): after the user picks Keep both, editing the other tool's files, removing links to them, or a shell command that moves, renames, deletes or rewrites them needs a fresh yes. It enforces a yes the user already had to give, so it skips the warn-first period (CLAUDE.md rule 5).
- `memory-bank-rewrite` hook rule (warning): an edit that rewrites most of an existing bank file, or touches the generated index.
- The session hook injects the team focus, your own now file and the items in flight, instead of `now.md`.

### Changed

- `archive` moves finished items into `archive/YYYY-MM/` (with the docs only they used) and keeps git history with `git mv`.
- `tickets` writes each ticket as a to-do item; `scope`, `design`, `adr` and `qa-fix` add items instead of table rows.
- The adopt card weighs every sign the other tool's files are still in use: a tool's setup file, tracked files that link to them, guideline or decision files inside the bank, a change in the last 30 days, and whether git can undo a switch. Any of them makes Keep both the recommendation.
- Keep both records every entry of the other tool's bank in its decision (`kept:`), so Gandalf knows what isn't its own beyond Cline's file names.

### Fixed

- The ignore check failed when `memory-bank` is a symlink (git refuses `memory-bank/` "beyond a symbolic link"), so an ignored bank looked untracked and the card asked a git question that made no sense. A symlinked bank now counts as living outside the repo: no git question, no `.gitignore` line, no `git mv`.
- Switch was recommended for a bank outside git or behind a symlink, where git can't undo it. It never is now; when Keep both can't work either, the card recommends Not now.
- "Nothing uses these files" only looked at tool setup files, so a bank full of guidelines, recently edited and linked from the code still got Switch.
- After Keep both, an agent could still move the other tool's folders and rewrite links to them. The new hook rule stops that without a fresh yes.

## [0.4.0] - 2026-12-02

Bring Gandalf into a project that already keeps a memory bank from another tool, without losing a line and only on the user's pick ([ADR 0004](docs/adr/0004-adopt-another-tools-memory-bank.md)).

### Per-repo refresh

Nothing to re-run for most repos. If a repo had another tool's memory bank (Cline style: `activeContext.md`, `progress.md` and so on) when you ran `setup-project`, 0.3 added Gandalf's files next to it without asking. Say "adopt the memory bank" there: the card lets you switch fully or keep both.

### Added

- `memory-bank.js adopt`: spots a `memory-bank/` another tool made and prints one short decision card for the user. It names what it found and recommends one path with a one-line reason, in at most five plain bullets, with the other choices in a line each. **Switch to Gandalf** moves every file, unchanged, to `archive/before-gandalf-<date>/` (`git mv` when tracked), checks each one byte for byte, lays out Gandalf's files and lists where each old file's content goes. **Keep both** adds Gandalf's files and never touches theirs. **Not now** changes nothing. It recommends Keep both while a tool's setup file (`.clinerules`, `.roo/`, `.cursor/rules/`, `AGENTS.md` and others) still points at the files, and Switch otherwise. The bank stays in or out of git as it is; files git has never seen add one question. The pick is recorded in `decisions.md`.
- The session hook points at another tool's bank ("read it for context, don't add Gandalf's files") instead of staying silent, and in a bank kept side by side tells the agent not to edit the other tool's files.

### Changed

- `memory-bank-create` also asks (blocks in Cursor and Codex) before an edit adds a file in Gandalf's layout to a bank another tool made.
- `setup-project` runs `adopt` first when `memory-bank/` exists, and links a `docs/` Gandalf didn't make instead of moving it. The `memory` skill, the always-on rules, `GUIDE.md` and the README cover adopting.
- README redesign: install, repo setup and everyday use come first, written for someone new to Gandalf. Cursor and Codex install steps sit in their own expandable sections. A "How it works" diagram shows the five steps, where the guards and floor guard sit, and the memory bank every step reads and writes. New hero illustration. Both images are original SVGs in `.github/assets/`. The "Tell people" row no longer breaks the skills table. The README guides people through Gandalf skills only; superpowers is named just where Cursor and Codex users install it, and in the credits.

### Fixed

- `init` added Gandalf's files next to another tool's memory bank without asking, and took the git choice from `.gitignore`. Now `init`, `next`, `check`, `archive` and `migrate` refuse to write into another tool's bank and point at `adopt`, and an empty `memory-bank/` folder no longer counts as the user's git choice.
- `migrate` took any `docs/` with `adr/` or `specs/` for Gandalf's old layout, so a team's own ADRs could be moved. It now moves `docs/` only when Gandalf made it (an older Gandalf block in `AGENTS.md` or `CLAUDE.md` points at it, or `docs/standards.md` came from Gandalf's template). Anything else stays put and gets linked from the tables; `--other-docs` moves it when the user asks.

## [0.3.0] - 2026-11-30

### Added

- `java-spring-hexagonal-review` skill (phase `review`): a backend lead's review of Java and Spring Boot code. It reads the project's rules from the base branch before forming an opinion, reviews the changed lines plus what they touch, checks one file further before flagging (migrations before "missing index", the security config before "no authz", the Java version before a virtual-thread finding), and tags every finding Certain, Likely or Possible. The checklist next to it covers hexagonal boundaries, data integrity, queries, transactions around remote calls, threading and virtual threads (version-aware pinning, `ThreadLocal`, pool sizing), resource leaks, Flyway and Liquibase migration safety, API and event compatibility, security, logging and tests.
- `java-spring-hexagonal-reviewer` agent: the same lens as a read-only reviewer.
- Stack packs ([ADR 0003](docs/adr/0003-stack-packs.md)): the core stays stack-agnostic, and stack-specific standards live in packs. A pack goes in only for a stack the team ships, with `stack:` and `owner:` frontmatter, a checklist, a read-only reviewer, and a `code-review` row naming the files that trigger it. The project's own standards override it. A structure test checks each pack and fails at a third, the cue to move packs into separate installs. Java and Spring Boot is the first and only pack.

### Changed

- `code-review` adds the Java reviewer to its panel when a diff touches `.java`, Maven or Gradle files, Spring config, or Flyway/Liquibase migrations. Light mode covers every axis in the panel, the stack pack included.
- `CLAUDE.md` rule 3 becomes "core is stack-agnostic; stack packs carry the stack", with an "Adding a stack pack" section. `CONTRIBUTING.md` and the PR template match.
- `SKILLS.md` marks stack packs and names their stack.

## [0.2.0] - 2026-11-29

Borrow practices, not packs, from addyosmani/agent-skills, mattpocock/skills and cursor/plugins pstack ([ADR 0001](docs/adr/0001-borrow-practices-not-packs.md)), and run in Cursor and Codex as well as Claude Code.

### Per-repo refresh

Run `setup-project` again in each repo set up with 0.1:

- It moves the Gandalf block from `CLAUDE.md` into `AGENTS.md`, and adds an `@AGENTS.md` line to `CLAUDE.md`.
- It offers to move the older `docs/` layout into `memory-bank/`. It asks first and leaves product docs alone.

### Added

- Project memory bank ([ADR 0002](docs/adr/0002-memory-bank-replaces-docs.md)): `memory-bank/` replaces `docs/` for everything Gandalf writes. `now.md` plus decision, to-do, patch and done tables with fixed columns and D-/T-/P- IDs, the docs for open work, and a monthly `archive/`. New `memory` skill and dependency-free `memory-bank.js` (`init`, `next`, `check`, `archive`, `migrate`). Finished rows move to `done.md`, then to `archive/` after 14 days with the docs only they use, and links are fixed as files move.
- The bank is only created, migrated into, or added to `.gitignore` with the user's explicit yes. The script refuses without `--git commit|ignore`, records the choice as `D-001`, and needs a second yes (`--untrack`) before tracked docs move into an ignored bank.
- `memory-bank-create` hook rule: an edit that would create `memory-bank/` asks first (blocked in Cursor and Codex, which can't ask on edits). It skips the usual warning-first period because it only fires when the folder doesn't exist yet, which is exactly when the user's yes is required.
- `session-start` adds the project's `memory-bank/now.md` (capped at one screen) to Claude Code and Codex sessions.
- Cursor and Codex support: `.cursor-plugin/` and `.codex-plugin/` manifests, `.agents/plugins/marketplace.json`, `hooks/hooks-cursor.json`, `hooks/hooks-codex.json`, and `agents/openai.yaml` for user-invoked skills.
- One hook engine for all three tools. Each rule declares what an `ask` becomes where the tool can't ask. In Codex a non-blocking rule shows a warning to you and the agent.
- `rules/gandalf.mdc`: Cursor loads the always-on rules as a plugin rule, generated from `hooks/rules.md`.
- `retro` skill (phase `learn`): turn repeated agent mistakes into checks.
- `delegate` skill (phase `build`): keep decisions on the strong model and hand fully decided, checkable work to a cheaper one. A brief with no open choices, a check that fails first, a review of the real diff, and cost per accepted change. In Claude Code it names the subagent model (or uses `opusplan`); in Cursor and Codex, where a subagent's model isn't reliably honoured, it runs the saved plan in a cheaper session. Leaves per-task model choice inside a plan run to superpowers.
- `weakened-check` hook rule: ask before an edit adds a check silencer or test skip.
- One-command install in Claude Code: `claude plugin install gandalf --marketplace ruh-inon/gandalf`. Gandalf declares superpowers as a dependency, so it installs with Gandalf. The Codex marketplace lists superpowers next to Gandalf, so both install from one place in `/plugins`.
- Remote-repo guard rules, which ask from the start instead of warning first (see `CLAUDE.md`): `push-mirror` (`git push --mirror`), `push-delete` (deleting remote branches or tags with `--delete`, `-d`, `--prune` or a `:ref` refspec) and `gh-remote` (`gh pr merge`, `gh pr review --approve`, `gh repo delete|edit|rename|archive`, `gh release delete`, and `gh api` DELETE, PUT, PATCH or GraphQL mutations).
- `floor-guard.js` in `code-review`: flags changes that quietly lower the quality bar (silencers, skips, lost assertions, stubs, empty catches, looser thresholds, looser lint, type or test config, and CI steps allowed to fail). Changes to rule files (AGENTS.md, CLAUDE.md, standards, CODEOWNERS, CI, agent settings) are flagged for a human, as Claude Ship does. `code-review` and `deploy-check` run it.
- `code-review`: light mode for small low-risk diffs, an evidence ladder, and a high-stakes adversarial pass.
- Definition of Done section in the standards template; `deploy-check` holds releases to it.
- `GUIDE.md`: a plain-English user guide covering where to start, daily use, and what the guards do.
- Two always-on rules: check official docs for new framework versions, and rank evidence.
- ADR 0001 and the new-skill bar in `CLAUDE.md`.
- Open-source housekeeping: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 3.0), `SECURITY.md` with private reporting, issue and PR templates, Dependabot for GitHub Actions, and `.gitattributes` so scripts keep LF line endings on Windows.

### Changed

- Every skill reads and writes `memory-bank/` instead of `docs/`. `scope`, `adr`, `design`, `tickets` and `qa-fix` add their row to the matching table; ticket files are named by their to-do ID (`T-NNN`). `setup-project` asks before creating the bank and moves an older `docs/` layout in on request, leaving product docs alone. `floor-guard` treats `memory-bank/standards.md` as a rule file.
- Templates moved into the skill that uses them; skill text no longer names `${CLAUDE_PLUGIN_ROOT}`.
- `setup-project` writes the Gandalf block to `AGENTS.md`, adds `@AGENTS.md` to an existing `CLAUDE.md` (Claude Code skips `AGENTS.md` when there is one), and moves an older block out of `CLAUDE.md`.
- `code-review` reads the standards from the base branch, so a diff can't loosen the rules it's judged by, and merges duplicate findings across reviewers. `deploy-check` wants the review on the exact commit being deployed. Both borrowed from Claude Ship.
- When several hook rules match, the strictest decision wins, and every reason is shown.
- `lint-config` covers more linters (Biome, Stylelint, PMD, SpotBugs, detekt, flake8, pylint, mypy).
- Reviewer dispatch is described in tool-neutral words, with a Codex and a no-subagent fallback. Agents gain `readonly: true`.
- `security-review` ranks evidence before reporting.
- README and GUIDE explain how updates reach users in each tool (Claude Code auto-update is off for third-party marketplaces until turned on), why a release must bump the version, and when to re-run `setup-project`.
- CI runs on Node 18, 22 and 24, with actions pinned to commit SHAs and checkout credentials not persisted. Install steps use the public `ruh-inon/gandalf` source instead of SSH URLs. The Codex install no longer names a `codex plugin add` command, which Codex doesn't document; plugins install from `/plugins`. `NOTICE` names every borrowed source and carries the MIT permission notice. The README opens with what Gandalf is and a quick start.
- `grill` calls out answers that contradict the code, an ADR or the standards. `adr` and `design` share one test for when an ADR is worth writing: hard to reverse, surprising without context, and a real trade-off (from mattpocock/skills `domain-modeling`).

### Fixed

- An edit to a `.env` file that holds a secret now blocks instead of asking.
- `guard-edit` never reads a FIFO or device file, so it can't hang the tool.
- `guard-bash` let a force-push through when git options came before the subcommand (`git -C dir push --force origin main`, `git -c k=v push -f`), when it used a `+` refspec, or a bundled short flag (`-uf`). It now reads each push as a command, not a pattern: `push-main` also catches `refs/heads/main`, `--all`, and a plain `git push` while the checked-out branch is main (read from `.git/HEAD`, worktrees too; skipped when the tool doesn't say which folder it's in).

## [0.1.0] - 2026-11-27

### Added

- Plugin and marketplace manifests; the marketplace also lists obra/superpowers as the build base.
- Skills: `workflow`, `setup-project`, `grill`, `scope`, `design`, `adr`, `tickets`, `security-review`, `code-review`, `gap-check`, `standards-check`, `qa-test-plan`, `qa-fix`, `deploy-check`, `update`.
- Agents: `architect`, `security-reviewer`, `standards-reviewer`, `spec-reviewer`, `test-reviewer`.
- Hooks: `session-start` rules, `guard-bash`, `guard-edit`.
- Templates: spec, design, ADR, ticket, test plan, standards, CLAUDE.md block, project settings.
- Generated `SKILLS.md` index, vault sync script, tests and CI.
