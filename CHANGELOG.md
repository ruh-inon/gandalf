# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [SemVer](https://semver.org/).

A release that changes what `setup-project` writes into your repo has a **Per-repo refresh** section. Run `setup-project` again in each repo to pick it up.

## [Unreleased]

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
