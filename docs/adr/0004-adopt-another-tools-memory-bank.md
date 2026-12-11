# 0004. Adopt another tool's memory bank only on the user's pick

- Status: Accepted. Amended by [ADR 0005](0005-memory-bank-one-file-per-item.md): what counts as "in use", no Switch git can't undo, and Keep both is enforced.
- Date: 2026-12-02
- Links: [ADR 0002](0002-memory-bank-replaces-docs.md), `skills/memory/memory-bank.js` (`adopt`, `migrate`), `hooks/scripts/guard-edit.js`, `hooks/scripts/session-start.js`

## Context

Teams install Gandalf on projects that already keep a memory bank from another tool. The common one is the Cline-style layout (`projectbrief.md`, `productContext.md`, `activeContext.md`, `systemPatterns.md`, `techContext.md`, `progress.md`), which Roo Code and Cursor memory-bank setups use too, and it lives in the same `memory-bank/` folder Gandalf uses.

Up to 0.3, Gandalf treated any `memory-bank/` as its own. `init` added `now.md`, the tables and folders next to the other tool's files without asking, and guessed the git choice from `.gitignore`. The `memory-bank-create` guard never fired, because the folder existed. The session hook found no `now.md` and said nothing. Separately, `migrate` treated any `docs/` with `adr/` or `specs/` as Gandalf's old layout, so a team's own ADRs, often wired to tools like adr-tools or log4brains and linked from everywhere, could be moved by mistake.

## Options considered

- Leave it to the agent to read the other bank and decide: different every session, no proof nothing was lost, and nothing stops writes before the user decides.
- Always convert: one layout is simplest, but it breaks the other tool for teammates still using it, and that tool would recreate its files.
- Always keep both side by side: never breaks anything, but two sets of notes drift, which is what ADR 0002 set out to stop.
- Move Gandalf's bank to another folder (`.gandalf/`): no clash, but every skill, hook and doc changes paths, and the project ends up with two memory folders.
- Detect, recommend one path with a one-line reason, and act only on the user's pick: chosen.

## Decision

We will treat a `memory-bank/` without Gandalf's tables as another tool's until the user picks how to adopt it.

`memory-bank.js adopt` reads the repo without writing and prints a short decision card: what it found, one recommendation with a one-line reason and at most five short bullets, the other choices in a line each, and a closing question. The script writes the card, not the agent, so it reads the same every time. A test keeps every variant under 140 words, with 2 to 5 bullets and no flags or jargon, so a beginner can decide without being buried.

- **Switch to Gandalf**, recommended when nothing in the repo is set up to use the old files. Every file moves, unchanged, to `archive/before-gandalf-<date>/` (`git mv` when tracked, so history follows). Each one is checked byte for byte before Gandalf lays out its own files; a mismatch stops the run. The script then lists where each old file's content goes (`activeContext.md` to `now.md`, `progress.md` to the to-do and done tables, `systemPatterns.md` and `techContext.md` to `standards.md`, the brief to `AGENTS.md`) and the paths still pointing at the old files.
- **Keep both**, recommended when another tool's setup file (like `.clinerules`) or the project's own `AGENTS.md` still points at the files. Gandalf adds its files next to theirs and never edits theirs; the session hook tells the agent so. Not offered when their files use Gandalf's table names in another format.
- **Not now**: nothing changes, and the agent doesn't ask again that session.

The bank stays in or out of git as it is today; only files git has never seen need the user's answer. Both are recorded in `decisions.md`. Until the user picks, every write command refuses, the session hook points at the bank instead of reading it as Gandalf's, and `memory-bank-create` asks before an edit adds a file in Gandalf's layout to it. That rule extension stays inside the exception in `CLAUDE.md` rule 5: it only enforces a yes the user must give anyway, and it can't fire in a bank Gandalf already owns.

`migrate` now moves `docs/` only when Gandalf made it: an older Gandalf block in `AGENTS.md` or `CLAUDE.md` points at it, or `docs/standards.md` came from Gandalf's template. Any other `docs/` stays where it is and the tables link to it. `--other-docs` moves it when the user asks.

## Consequences

- Easier: a team on a Cline, Roo or Cursor memory bank can bring Gandalf in without losing a line, and the person deciding reads one short card.
- Harder: Keep both leaves two sets of notes that can drift. The card says so, and `adopt` offers Switch again later.
- Recency is a hint, not a rule. A bank changed in the last 30 days adds one line telling the user to pick Keep both if a teammate still updates it, because setups outside the repo (like a tool's global custom instructions) are invisible to the script.
- We now must: keep the card short (the test fails past 140 words or 5 bullets), add a layout's file names to `OTHER_TOOL` when we learn a new one, and never delete in an adopt: archive instead.
