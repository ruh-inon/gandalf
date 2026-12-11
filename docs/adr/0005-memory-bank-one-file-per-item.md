# 0005. One file per item, so a team can commit and merge the memory bank

- Status: Accepted
- Date: 2026-12-02
- Links: [ADR 0002](0002-memory-bank-replaces-docs.md) (amended), [ADR 0004](0004-adopt-another-tools-memory-bank.md) (amended), `skills/memory/memory-bank.js`, `skills/memory/memory-bank-upgrade.js`, `hooks/scripts/guard-edit.js`, `hooks/scripts/guard-bash.js`

## Context

ADR 0002 put a project's memory in a few shared files: `now.md` and four tables (`decisions.md`, `todo.md`, `patches.md`, `done.md`) with `D-`/`T-`/`P-` numbers handed out by `next`. That works for one person. With a team committing the bank, it breaks in three ways:

- **Hot files.** Every PR that adds a to-do or a decision appends to the same table, and every PR rewrites `now.md`. Ten people means ten PRs touching the same lines, so merges conflict all day.
- **Shared counters.** `next T` reads the tables on the current branch. Two branches both get `T-012`, and the clash only shows up at merge, sometimes as two rows with one ID.
- **Whole-file rewrites.** Agents often rewrite a table or `now.md` from scratch to change one line, which turns a one-line change into a full-file diff that conflicts with everything.

A field test of 0.4's adopt flow on a Java repo also found four bugs in the same code: the ignore check failed when `memory-bank` is a symlink (git rejects `memory-bank/` "beyond a symbolic link", so an ignored bank looked untracked and the card asked a git question that made no sense); "nothing uses these files" only looked at tool setup files, so a bank full of guidelines, recently edited and linked from the code, still got "switch" as the recommendation; Switch was recommended for a bank outside git or behind a symlink, where it can't be undone with git; and after the user picked Keep both, the agent still moved the other tool's folders and rewrote 110 links, because nothing stopped it and the bank only remembered Cline's file names.

## Options considered

- **Keep the bank out of git.** No conflicts, but no review, no history and no shared truth, which is why ADR 0002 committed it. Stays an opt-out (`--git ignore`).
- **Keep the tables and mark them `merge=union`.** No conflict markers, but union merges keep both sides of an edited row (a status change becomes two rows) and still hand out duplicate IDs. Wrong data without a warning is worse than a conflict.
- **Keep the tables, number at merge time in CI.** Needs a bot with write access in every repo, and the hot files stay hot.
- **Move memory to an issue tracker.** Covered and rejected in ADR 0002: not readable offline by every agent, not versioned with the code.
- **One file per item, indexes generated, per-person now files: chosen.**

## Decision

We will store the bank as small files that two people never need to edit at the same time.

| Path | Holds | Who edits |
|---|---|---|
| `decisions/`, `todo/`, `patches/` | One file per item, named `YYYY-MM-DD-<slug>.md`, with a short front matter (`title`, `status`, `opened`, `closed`, `owner`) and a few lines of body | Whoever works on the item, in place, one line at a time |
| `now/<person>.md` | Each person's own in flight, blocked and next (at most 40 lines) | Only that person |
| `focus.md` | The team's focus (at most 20 lines) | The lead |
| `index.md` | Every open item and what finished recently | Nobody: `index` rebuilds it, and git ignores it |
| `local/` | Personal scratch | Nobody else: git ignores it |
| `archive/YYYY-MM/` | Finished items with the docs only they used | Only the `archive` script |

- **No shared counters.** The file name is the ID. Two people adding items on two branches create two different files; the only clash left is the same title on the same day, which git reports as a plain add/add conflict instead of hiding it. We don't number items at merge time.
- **Generated, uncommitted index.** `index` rebuilds `index.md` from the item files, and refuses to overwrite a file it didn't write. The session hook summarises open items on its own, so nothing depends on a committed index.
- **Per-person now files merge cleanly.** Each person writes only their own. One person on two branches can still edit theirs twice, so a committed bank marks `memory-bank/now/*.md merge=union` in `.gitattributes`, and `check` flags a now file that picked up a section twice.
- **Commit by default, with guardrails.** For a committed bank, `init` ignores `memory-bank/local/` and `memory-bank/index.md` and adds the union line, and says what it added. `check` fails on anything that looks like a secret anywhere in the bank (the same patterns as the edit guard) and warns on email addresses and card numbers. Keeping the bank out of git stays a choice the user makes, recorded as a decision. A bank shared across repos should be its own private git repo, not a bare folder.
- **Agents edit lines, not files.** A new hook rule, `memory-bank-rewrite`, warns when an edit rewrites most of an existing bank file or touches the generated index. It ships as a warning, per `CLAUDE.md` rule 5.
- **Upgrade, don't break.** A bank on the old tables gets a short card from `upgrade`, and `upgrade split` turns every row into an item file (the old ID kept as `legacy_id`), moves `now.md` to the person's now file and its Focus section into `focus.md`, and keeps the old tables byte for byte in `archive/tables-before-<date>/`. Until then the write commands refuse and point at the card, and nothing is converted without the user's pick.

The adopt flow from ADR 0004 changes with the field test:

- The ignore check asks git about the path itself when `memory-bank` is a symlink, and tells "not ignored" apart from "git can't say". A symlinked bank counts as living outside the repo: no git question, no `.gitignore` line, no `git mv`.
- "Is anything using these files" weighs five signals: a tool's setup file pointing at them, tracked files in the repo that link to them, guideline, rules or decision files inside the bank, a change in the last 30 days, and whether git can undo a switch. Any of them makes Keep both the recommendation. Switch is never recommended for a bank outside git or behind a symlink; when Keep both can't work there either, the card recommends Not now.
- Keep both records every entry of the other tool's bank in its decision file (`kept:`), so the bank remembers what isn't Gandalf's, not just Cline's file names. A new hook rule, `memory-bank-keep-both`, asks before an edit to those entries, before a shell command that moves, renames or deletes them, and before an edit that removes links to them. It skips the warn-first period under the same exception as `memory-bank-create`: it only enforces a yes the user must give anyway (they picked "Gandalf doesn't edit them"), and it can't fire anywhere else.

## Consequences

- Easier: ten people add decisions, to-dos and fixes on ten branches and the merges are as boring as adding source files. An item's history is its own file's `git log`. Reviews show one small file per change.
- Harder: more files. `index` and the session hook give the overview the tables used to. Agents must use `new` to create items and edit the `status:` line in place; the skill and the rewrite warning push them that way.
- Harder: a bank on the tables stops taking writes until the user upgrades it. The card is short, the old tables stay in the archive, and the session hook says what to do.
- We now must: keep the item front matter stable (tests pin it), never commit `index.md`, keep `upgrade` until no supported release writes tables, and add any file a new adopt case teaches us to the usage signals rather than to the card's wording.
- ADR 0002's table layout and `next` command are superseded by this ADR; its decision (one bank replaces `docs/`, the user decides whether it exists and whether it's committed) stands.
