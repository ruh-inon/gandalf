## Gandalf workflow

This repo uses the Gandalf plugin (with superpowers) in Claude Code, Cursor and Codex. Start with the `workflow` skill when unsure which skill fits.

- Project memory: `memory-bank/`. Read `memory-bank/now.md` first. Decisions, to-dos, patches and done work live in its tables; update them with the `memory` skill at checkpoints.
- Standards: `memory-bank/standards.md` (reviews hold code to this)
- Specs: `memory-bank/specs/` · Design: `memory-bank/design/` · ADRs: `memory-bank/adr/` · Plans: `memory-bank/plans/` · Tickets: `memory-bank/tickets/` · QA: `memory-bank/qa/` · Runbooks: `memory-bank/runbooks/`
- Superpowers specs and plans go to `memory-bank/specs/` and `memory-bank/plans/` (not `docs/superpowers/`).
- Gates (run before claiming done): `<build>` · `<test>` · `<lint>`
