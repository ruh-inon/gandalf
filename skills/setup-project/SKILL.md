---
name: setup-project
description: One-time setup that prepares a repository for the Gandalf workflow - creates docs/ folders, a standards.md drafted from the real codebase, and a CLAUDE.md block. Use when a repo has no docs/ structure or the user says "set up gandalf here".
disable-model-invocation: true
phase: start
---

# Set up a project for Gandalf

Goal: after this runs, every Gandalf skill knows where to read and write in this repo.

## Steps

1. **Inspect first.** Read the existing `CLAUDE.md`, `README`, `CONTRIBUTING`, any `docs/`, ADR or spec folders, linters and CI config. Reuse what exists. If the repo already keeps ADRs in another path, record that path instead of creating a second one.
2. **Create missing folders** (with a `.gitkeep`): `docs/specs`, `docs/design`, `docs/adr`, `docs/plans`, `docs/tickets`, `docs/qa`, `docs/runbooks`.
3. **Draft `docs/standards.md`** from `${CLAUDE_PLUGIN_ROOT}/templates/standards.md`. Fill it from evidence in the code: language and framework versions, layering and module boundaries, error-handling pattern, naming, testing approach, how config and secrets are handled. Mark anything you inferred with `(inferred - confirm)`. Leave out rules a linter already enforces.
4. **Add the Gandalf block** from `${CLAUDE_PLUGIN_ROOT}/templates/claude-md-block.md` to the repo's `CLAUDE.md`. Create the file if missing. Fill in the real gate commands (build, test, lint) after checking they exist.
5. **Offer team auto-install:** merge `${CLAUDE_PLUGIN_ROOT}/templates/project-settings.json` into the repo's `.claude/settings.json` so everyone who opens the repo in Claude Code is offered Gandalf and superpowers.
6. **Show the diff** and list every `(inferred - confirm)` item for the user to answer. Do not commit until they confirm.

## Rules

- Never overwrite an existing file. Merge into it and show what changed.
- Commands written into `CLAUDE.md` must exist in the repo today.

Next: `gandalf:workflow`.
