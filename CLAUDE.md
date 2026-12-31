# CLAUDE.md - gandalf

This repo is a plugin for Claude Code, Cursor and Codex (skills, agents, hooks). Each template lives in the skill folder that uses it. No application code. Many project repos consume it, so names must be plain and obvious to any reader or model.

One core, three thin adapters. `skills/`, `agents/` and `hooks/scripts/` are shared; only the manifests and hook files differ per tool. Cursor gets the always-on rules from `rules/gandalf.mdc` (generated) instead of a session hook, because its sessionStart hook is fire-and-forget:

| Tool | Manifest | Hook file |
|---|---|---|
| Claude Code | `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` | `hooks/hooks.json` |
| Cursor | `.cursor-plugin/plugin.json` | `hooks/hooks-cursor.json` (commands relative to the plugin folder) |
| Codex | `.codex-plugin/plugin.json`, `.agents/plugins/marketplace.json` | `hooks/hooks-codex.json` |

## What must stay true

1. **Lean.** A skill is under 700 words (aim for 500), a description under 350 characters, an agent under 400 words. Descriptions load in every session; write them as "what it does + when to use it".
2. **Don't duplicate superpowers.** If superpowers covers it, reference `superpowers:<skill>` instead of writing our own. Both marketplace files pin it to one release by `ref` and `sha` (a test checks they agree); moving the pin is a release.
3. **Core is stack-agnostic; stack packs carry the stack.** No project names or paths anywhere. Core skills hold no stack rules; they may recognise stacks (to detect them and name their own guides and checks) and route to packs. Architecture is detected, never assumed: reviews hold code to its recorded style over a stack-agnostic baseline ([ADR 0006](docs/adr/0006-detect-architecture-before-standards.md)). Stack-specific standards live in stack packs, one per stack the team ships, each with an owner and tests. `code-review` adds a pack when the diff touches its files, and a project's `memory-bank/standards.md` overrides it ([ADR 0003](docs/adr/0003-stack-packs.md)). Project specifics live in each project's `memory-bank/` and `AGENTS.md`.
4. **Plain names.** kebab-case, verb or noun that says what it does (`code-review`, `gap-check`). Folder name equals `name:`. Every skill has a `phase:`.
5. **Hooks fail open and stay fast.** Any error exits 0; no network. Every hook entry in all three hook files sets `"timeout": 10`, so a stall fails open in seconds, not minutes. The deny list `setup-project` offers is the backstop for what a failed hook lets through. Every edit rule declares what an `ask` becomes where the tool can't ask (Cursor edits, Codex); a shell rule's `ask` becomes a deny in Codex. Every rule has a test in `tests/hooks.test.js` for each tool format. When several rules match, the strictest decision wins. Stay silent on a pass; never print an explicit allow, which can skip the tool's own approval. A new rule that asks or blocks ships as a warning for one minor version first, so a false positive can't stall every project at once. Two exceptions: a rule that only enforces a yes the user must give anyway, with a trigger that can't fire otherwise (`memory-bank-create`, `memory-bank-keep-both`), and an ask before a destructive remote action (`push-mirror`, `push-delete`, `gh-remote`), where a false positive costs a confirmation and a miss can't be undone. The done gate (`done-gate.js`) is the one hook that keeps state: per session, outside the repo, and it never runs a repo command, because hooks run outside the sandbox. It is Claude Code only until Cursor's and Codex's stop hooks are tried on a real session. The only other thing hooks write is the opt-in usage log (`GANDALF_LOG=1`, `~/.gandalf/log.jsonl`): the time, the tool, a 12-character hash of the session id, rule ids and decisions, and the names of Gandalf and superpowers skills loaded (any other skill is `other`), never a command, path, file content, prompt or skill arguments. The shell rules read what will run: `hooks/scripts/shell-text.js` blanks text a command only carries (a commit message, a search pattern), and hands the whole command back when it isn't sure. A command joins its lists only if it never runs what it is given and no flag or config file can hand it a program, with a test both ways.
6. **Tool-neutral skill text.** Never write `${CLAUDE_PLUGIN_ROOT}` or a tool-specific tool name in a skill. Refer to files "next to this file" and to reviewers as fresh-context subagents, with the Codex fallback (`../../agents/<name>.md` as the brief).
7. **SKILLS.md and rules/gandalf.mdc are generated.** Never edit them by hand; edit the skills or `hooks/rules.md` and run `npm run index`.
8. **Versioned.** All five manifests and `package.json` carry the same version (a test checks it), with a `CHANGELOG.md` entry. New skill/agent/hook rule = minor; wording fix = patch; rename or removal = major (before 1.0: minor, and its changelog entry says what to use or re-run instead). A release that changes what `setup-project` writes into repos (any file next to `skills/setup-project/SKILL.md`: `agents-md-block.md`, `standards-template.md`, `project-settings.json`, `project-permissions.json`, `project-sandbox.json`, `sandbox-domains.json`, `forge-guards.md`, `ci-checks.yml`, `dependency-cooldown.md`) gets a `### Per-repo refresh` section saying what to re-run. Before a release, and when the default model changes, run `/doctor prompt-audit` in Claude Code started from this repo with `claude --plugin-dir .` (otherwise it audits the installed copy), and act on what it flags. Installs and team repos follow the `stable` branch, which moves only to a release tag. A tag push publishes its GitHub release from the CHANGELOG entry, and the release `stable` points at is Latest.
9. **Plain wording, enforcement in the harness.** No shouted emphasis, such as an all-caps "important" or "must", in skills, agents or rules (a test checks); current models follow a plainly worded line and over-apply a shouted one. A rule that can't bend belongs in a hook or a deny rule, not in stronger words.

## Commands

```bash
npm run index    # regenerate SKILLS.md and rules/gandalf.mdc
npm test         # every suite in tests/
npm run check    # fails if the generated files are stale, then runs the tests, as CI does
claude --plugin-dir .                          # try the working copy in Claude Code
ln -s "$PWD" ~/.cursor/plugins/local/gandalf   # Cursor, then Developer: Reload Window
codex plugin marketplace add "$PWD"            # Codex, then install Gandalf from /plugins
```

Run on this repo, `floor-guard.js` flags its own patterns and test fixtures. That's expected. It has no ignore marker on purpose, because an agent would reach for it.

## Adding a skill

**The bar:** a new skill needs an observed failure from a real session (what went wrong, and why an existing skill, a rule line or a hook doesn't fix it). Fix it at the highest level that works: a hook or check, then a line in an existing skill, then a new skill. Check the rejected list in `docs/adr/0001-borrow-practices-not-packs.md` first; if you reject a new idea, add it there.

1. `skills/<name>/SKILL.md` with `name`, `description`, `phase` frontmatter. A skill only a human should start gets `disable-model-invocation: true` plus `agents/openai.yaml` with `allow_implicit_invocation: false` (Codex).
2. End it with a `Next:` line naming the following skill.
3. Add it to the table in `skills/workflow/SKILL.md`, to the `README.md` table and its skill count, and to `GUIDE.md`.
4. A model-invoked skill gets a routing case in `evals/` (a prompt phrased the way a user would type it, with a free grader that names the skill; ADR 0008).
5. `npm run index`, then `npm run check`, then commit `feat(skill/<name>): ...`.

## Adding a stack pack

A pack's bar is a stack the team ships and an owner who keeps it current, instead of an observed failure. Everything in "Adding a skill" applies, plus:

1. `stack:` and `owner:` (a GitHub login) in the skill's frontmatter, and `checklist.md` next to `SKILL.md`. The skill says project rules override it.
2. A read-only reviewer agent named after the skill (`<skill>er`, like `java-spring-hexagonal-reviewer`).
3. A row in the `skills/code-review/SKILL.md` panel naming the files that trigger the pack, with its checklist.
4. The structure test checks all three, and fails at a third pack: the cue to move packs into separate installs ([ADR 0003](docs/adr/0003-stack-packs.md)).
