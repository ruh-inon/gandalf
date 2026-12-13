## Gandalf workflow

This repo uses the Gandalf plugin (with superpowers) in Claude Code, Cursor and Codex. Start with the `workflow` skill when unsure which skill fits.

- Project memory: `memory-bank/`, one file per item so the team merges without conflicts. Read `memory-bank/focus.md` and your own `memory-bank/now/<you>.md` first. Decisions, to-dos and patches live in `decisions/`, `todo/` and `patches/`; add and update them with the `memory` skill at checkpoints, editing only the lines that changed.
- Standards: `memory-bank/standards.md` (reviews hold code to this)
- Specs: `memory-bank/specs/` · Design: `memory-bank/design/` · ADRs: `memory-bank/adr/` · Plans: `memory-bank/plans/` · QA: `memory-bank/qa/` · Runbooks: `memory-bank/runbooks/` · Postmortems: `memory-bank/postmortems/`
- Superpowers specs and plans go to `memory-bank/specs/` and `memory-bank/plans/` (not `docs/superpowers/`).
- Gates (run before claiming done): `<build>` · `<test>` · `<lint>`
- Done gate: `warn` (Claude Code tells you when a turn changed files and the gates haven't passed since; `enforce` sends the agent back to run them, `off` turns it off)
