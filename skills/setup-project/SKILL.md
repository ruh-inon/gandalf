---
name: setup-project
description: One-time setup that prepares a repository for the Gandalf workflow - asks before creating the memory-bank/ project memory or adopting another tool's, drafts standards.md from the real codebase, and adds an AGENTS.md block that Claude Code, Cursor and Codex all read. Use when a repo has no memory-bank/ or the user says "set up gandalf here".
disable-model-invocation: true
phase: start
---

# Set up a project for Gandalf

Goal: after this runs, every Gandalf skill knows where to read and write in this repo.

## Steps

1. **Inspect first.** Read the existing `AGENTS.md`, `CLAUDE.md`, `README`, `CONTRIBUTING`, any `memory-bank/`, `docs/`, ADR or spec folders, linters and CI config. Reuse what exists, never by copying. A `docs/` Gandalf didn't make (the team's own ADRs, specs or product docs) stays where it is: link it from `decisions.md` and `todo.md`, and move it only if the user asks.
2. **Ask about the memory bank.** Follow step 1 of `gandalf:memory`. If `memory-bank/` already exists, run its `adopt` first. When another tool made it, `adopt` prints a short card with its recommendation; show the card as printed and wait for the user's pick. With no bank, ask whether to create `memory-bank/`, and whether to commit it or keep it out of git, and wait for a clear answer to each. Run `init`, the picked `adopt` or `migrate` (older Gandalf `docs/` only) after that. If they say no or not now, skip step 3 and leave the memory lines out of the block in step 4.
3. **Draft `memory-bank/standards.md`** from `standards-template.md` next to this file. Fill it from evidence in the code (and, after a switch, the archived notes `adopt` lists): language and framework versions, layering and module boundaries, error-handling pattern, naming, testing approach, how config and secrets are handled. Mark anything you inferred with `(inferred - confirm)`. Leave out rules a linter already enforces.
4. **Add the Gandalf block** from `agents-md-block.md` next to this file to the repo's `AGENTS.md`, which Codex, Cursor and Claude Code read. Claude Code skips `AGENTS.md` when a `CLAUDE.md` exists, so if there is one, make sure it has an `@AGENTS.md` line. Don't create a `CLAUDE.md` just for that. If an older Gandalf block sits in `CLAUDE.md`, move it into `AGENTS.md`. Fill in the real gate commands (build, test, lint) after checking they exist.
5. **Offer team auto-install** for Claude Code: merge `project-settings.json` (next to this file) into the repo's `.claude/settings.json` so everyone who opens the repo is offered Gandalf and superpowers. Cursor teams enable it from the team marketplace; Codex users install it once per machine (see the Gandalf README).
6. **Show the diff** and list every `(inferred - confirm)` item for the user to answer. Do not commit until they confirm.
7. **Fill the bank** with what you learned: your now file (`gandalf:memory`'s `now`), a draft `focus.md` for the lead to confirm, and a to-do or decision item for open work and decisions you found. Run `check`.

## Rules

- Never create `memory-bank/`, adopt another tool's, migrate `docs/` or edit `.gitignore` without the user's explicit yes.
- Never overwrite an existing file. Merge into it and show what changed.
- Commands written into `AGENTS.md` must exist in the repo today.
- Keep `AGENTS.md` short: pointers, not manuals. Codex stops reading at 32 KiB.

Next: `gandalf:workflow`.
