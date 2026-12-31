---
name: setup-project
description: One-time setup that prepares a repository for the Gandalf workflow - asks before creating the memory-bank/ project memory or adopting another tool's, drafts standards.md from the real architecture, and adds an AGENTS.md block that Claude Code, Cursor and Codex all read. Use when a repo has no memory-bank/ or the user says "set up gandalf here".
disable-model-invocation: true
phase: start
---

# Set up a project for Gandalf

Goal: after this runs, every Gandalf skill knows where to read and write in this repo.

## Steps

1. **Inspect first.** Read the existing `AGENTS.md`, `CLAUDE.md`, `README`, `CONTRIBUTING`, any `memory-bank/`, `docs/`, ADR or spec folders, linters and CI config. Reuse what exists without copying it. A `docs/` Gandalf didn't make (the team's own ADRs, specs or product docs) stays put: link it from the items that need it; move it only if asked.
2. **Ask about the memory bank.** Follow step 1 of `gandalf:memory`, and `../memory/existing-banks.md` if a bank or an older Gandalf `docs/` is already there. If they say no or not now, skip step 3 and leave the memory lines out of the block in step 4.
3. **Draft `memory-bank/standards.md`** with `gandalf:standards-detect`: it reads the code's real architecture (MVC, layered, hexagonal, MVVM...) and the rules the repo already has, fills `standards-template.md` next to this file from that evidence (and, after a switch, the archived notes `adopt` lists), and saves only on a yes. It never imposes a style the code doesn't use.
4. **Add the Gandalf block** from `agents-md-block.md` next to this file to the repo's `AGENTS.md`, which Codex, Cursor and Claude Code read. Claude Code skips `AGENTS.md` when a `CLAUDE.md` exists, so if there is one, make sure it has an `@AGENTS.md` line. Don't create a `CLAUDE.md` just for that. If an older Gandalf block sits in `CLAUDE.md`, move it into `AGENTS.md`. Fill in the real gate commands (build, test, lint) after checking they exist, and tell the user which ones CI doesn't run. If the repo already has a long `CLAUDE.md` or `AGENTS.md`, suggest `/doctor prompt-audit` in Claude Code, which flags stale lines, dead paths and contradictions.
5. **Offer team settings** for Claude Code, merged into the repo's `.claude/settings.json`. Ask about each and merge only what the user says yes to:
    - **Auto-install:** `project-settings.json` next to this file, so everyone who opens the repo is offered Gandalf and superpowers from the `stable` branch, which only moves to a tagged release. Cursor and Codex users follow the README.
    - **Deny list:** `project-permissions.json` next to this file. Claude Code checks deny rules before auto mode and any hook, in every mode, so the agent can't read secret files or CLI sign-ins, or force-push, even when a Gandalf hook fails. `.env.example` stays readable. If a line blocks a file the team needs, drop that line.
    - **Sandbox (pilot, one repo first):** `project-sandbox.json` next to this file. Shell commands and what they start (tests, installs) write only in the repo and reach only listed hosts; add the registries in `sandbox-domains.json` for the stacks found. Needs macOS, or `bubblewrap` and `socat` on Linux; no native Windows.
6. **Offer the forge guards** in `forge-guards.md` next to this file, one at a time: a CODEOWNERS draft for the high-risk paths (owners asked, never guessed), a branch ruleset the user applies, the CI checks in `ci-checks.yml` (a secret scan, a dependency scan and the floor guard, pinned by commit), and a 7-day dependency cooldown from `dependency-cooldown.md`. Gandalf drafts; the forge and package managers enforce.
7. **Show the diff** and list every `(inferred - confirm)` item for the user to answer. Do not commit until they confirm.
8. **Fill the bank** with what you learned: your now file (`gandalf:memory`'s `now`), a draft `focus.md` for the lead to confirm, and a to-do or decision item for open work and decisions you found. Run `check`.

## Rules

- Never create `memory-bank/`, adopt another tool's, migrate `docs/` or edit `.gitignore` without the user's explicit yes.
- Never overwrite an existing file. Merge into it and show what changed.
- Commands written into `AGENTS.md` must exist in the repo today.
- Keep `AGENTS.md` short: pointers, not manuals. Codex stops reading at 32 KiB.

Next: `gandalf:workflow`.
