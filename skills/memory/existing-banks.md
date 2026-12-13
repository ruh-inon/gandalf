# A bank that's already there

The `memory` skill sends you here when `memory-bank/` (or an older `docs/`) already holds something Gandalf didn't write in today's layout. Each case has its own command in `memory-bank.js`, run from the repo root. Nothing here moves a file without the user's yes, and the script refuses without it.

## Another tool's bank

Say `activeContext.md` or `progress.md`. Add nothing. Run `adopt`: it changes nothing and prints a short card. Show the card as printed, wait for the pick, and run the command it names. "Not now" means run nothing this session.

- After **Keep both**, never edit, move or rename their files, or rewrite links to them, without a fresh yes.
- After a **switch**, fill Gandalf's files from the originals as the script lists.

## Gandalf's old tables

A `todo.md` with an `ID | Item | ...` table. Every command refuses until you run `upgrade`. Show its card; run `upgrade split` only on a yes.

## An older Gandalf `docs/`

Ask, then run `migrate` with the same `--git` choice as `init`. It moves only Gandalf's folders and `standards.md`, and refuses a `docs/` Gandalf didn't make: link those docs from items instead, and add `--other-docs` only if the user asks. Moving tracked docs into a bank kept out of git needs `--untrack` after a second yes.

## After any of them

Show the diff and wait for the user's OK before committing.
