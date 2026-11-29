---
name: setup-project
description: One-time setup that prepares a repository for the Gandalf workflow - creates docs/ folders, a standards.md drafted from the real codebase, and an AGENTS.md block that Claude Code, Cursor and Codex all read. Use when a repo has no docs/ structure or the user says "set up gandalf here".
disable-model-invocation: true
phase: start
---

# Set up a project for Gandalf

Goal: after this runs, every Gandalf skill knows where to read and write in this repo.

## Steps

1. **Inspect first.** Read the existing `AGENTS.md`, `CLAUDE.md`, `README`, `CONTRIBUTING`, any `docs/`, ADR or spec folders, linters and CI config. Reuse what exists. If the repo already keeps ADRs in another path, record that path instead of creating a second one.
2. **Create missing folders** (with a `.gitkeep`): `docs/specs`, `docs/design`, `docs/adr`, `docs/plans`, `docs/tickets`, `docs/qa`, `docs/runbooks`.
3. **Draft `docs/standards.md`** from `standards-template.md` next to this file. Fill it from evidence in the code: language and framework versions, layering and module boundaries, error-handling pattern, naming, testing approach, how config and secrets are handled. Mark anything you inferred with `(inferred - confirm)`. Leave out rules a linter already enforces.
4. **Add the Gandalf block** from `agents-md-block.md` next to this file to the repo's `AGENTS.md`, which Codex, Cursor and Claude Code read. Claude Code skips `AGENTS.md` when a `CLAUDE.md` exists, so if there is one, make sure it has an `@AGENTS.md` line. Don't create a `CLAUDE.md` just for that. If an older Gandalf block sits in `CLAUDE.md`, move it into `AGENTS.md`. Fill in the real gate commands (build, test, lint) after checking they exist.
5. **Offer team auto-install** for Claude Code: merge `project-settings.json` (next to this file) into the repo's `.claude/settings.json` so everyone who opens the repo is offered Gandalf and superpowers. Cursor teams enable it from the team marketplace; Codex users install it once per machine (see the Gandalf README).
6. **Show the diff** and list every `(inferred - confirm)` item for the user to answer. Do not commit until they confirm.

## Rules

- Never overwrite an existing file. Merge into it and show what changed.
- Commands written into `AGENTS.md` must exist in the repo today.
- Keep `AGENTS.md` short: pointers, not manuals. Codex stops reading at 32 KiB.

Next: `gandalf:workflow`.
