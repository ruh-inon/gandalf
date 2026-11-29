# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [SemVer](https://semver.org/).

## [0.2.0] - 2026-11-29

Borrow practices, not packs, from addyosmani/agent-skills, mattpocock/skills and cursor/plugins pstack ([ADR 0001](docs/adr/0001-borrow-practices-not-packs.md)), and run in Cursor and Codex as well as Claude Code.

### Added

- Cursor and Codex support: `.cursor-plugin/` and `.codex-plugin/` manifests, `.agents/plugins/marketplace.json`, `hooks/hooks-cursor.json`, `hooks/hooks-codex.json`, and `agents/openai.yaml` for user-invoked skills.
- One hook engine for all three tools. Each rule declares what an `ask` becomes where the tool can't ask.
- `retro` skill (phase `learn`): turn repeated agent mistakes into checks.
- `weakened-check` hook rule: ask before an edit adds a check silencer or test skip.
- `floor-guard.js` in `code-review`: flags changes that quietly lower the quality bar. `code-review` and `deploy-check` run it.
- `code-review`: light mode for small low-risk diffs, an evidence ladder, and a high-stakes adversarial pass.
- Definition of Done section in the standards template; `deploy-check` holds releases to it.
- Two always-on rules: check official docs for new framework versions, and rank evidence.
- ADR 0001 and the new-skill bar in `CLAUDE.md`.

### Changed

- Templates moved into the skill that uses them; skill text no longer names `${CLAUDE_PLUGIN_ROOT}`.
- `setup-project` writes the Gandalf block to `AGENTS.md` and imports it from `CLAUDE.md`.
- Reviewer dispatch is described in tool-neutral words, with a Codex and a no-subagent fallback. Agents gain `readonly: true`.
- `security-review` ranks evidence before reporting.

## [0.1.0] - 2026-11-27

### Added

- Plugin and marketplace manifests; the marketplace also lists obra/superpowers as the build base.
- Skills: `workflow`, `setup-project`, `grill`, `scope`, `design`, `adr`, `tickets`, `security-review`, `code-review`, `gap-check`, `standards-check`, `qa-test-plan`, `qa-fix`, `deploy-check`, `update`.
- Agents: `architect`, `security-reviewer`, `standards-reviewer`, `spec-reviewer`, `test-reviewer`.
- Hooks: `session-start` rules, `guard-bash`, `guard-edit`.
- Templates: spec, design, ADR, ticket, test plan, standards, CLAUDE.md block, project settings.
- Generated `SKILLS.md` index, vault sync script, tests and CI.
