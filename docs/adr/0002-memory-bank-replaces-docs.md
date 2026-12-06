# 0002. One memory bank per project replaces docs/

- Status: Accepted. The table layout and `next` are superseded by [ADR 0005](0005-memory-bank-one-file-per-item.md); the rest stands.
- Date: 2026-11-29
- Links: [ADR 0001](0001-borrow-practices-not-packs.md), `skills/memory/`

## Context

Up to v0.2 every skill wrote its own doc into `docs/` (specs, design, adr, plans, tickets, qa, runbooks). That kept the docs, but not the state: nothing said what was in flight, what was decided, which fixes were still owed, or what was finished. A new session, or a new teammate, had to rebuild that from git history and chat. Finished work also piled up next to open work, so the folders got slower to read every month. Projects live for years, so this gets worse with age.

## Options considered

- Keep `docs/` and add a status file: two places to look, and the status file drifts from the docs.
- An issue tracker (GitHub Issues, Linear): good for people, but not readable by every agent offline, not versioned with the code, and a new dependency per project.
- Agent-specific memory (Claude memory, Cursor memories): per tool and per machine, invisible in review, and lost when someone switches tools.

## Decision

We will keep each project's memory in one `memory-bank/` folder that replaces `docs/` for everything Gandalf writes. It holds `now.md` (one screen, loaded at session start), four fixed-column tables (`decisions`, `todo`, `patches`, `done`), the docs for open work, `standards.md`, runbooks, and a monthly `archive/`. A dependency-free script (`memory-bank.js`) gives out IDs, validates the tables, and archives finished rows with the docs only they use, fixing links as files move.

The user decides whether the bank exists and whether it's committed or kept out of git. The script refuses to create, migrate or ignore anything without that choice (`--git commit|ignore`), and moving tracked docs into an ignored bank needs a second, explicit yes (`--untrack`).

## Consequences

- Easier: any agent or person reads `now.md` and knows the state; every kind of work (feature, CR, tweak, hotfix) has one place; old work leaves the top level by itself.
- Harder: rows must be kept current. The `memory` skill runs at checkpoints and `check` catches broken rows, but a stale `now.md` is still possible.
- We now must: keep the table format stable (tests pin it), never hand-edit `archive/`, and keep product docs out of the bank's migration (only Gandalf's own folders move).
- This repo keeps its own decisions in `docs/adr/` for now. Moving Gandalf itself onto a memory bank is a separate choice.
