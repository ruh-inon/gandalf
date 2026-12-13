# Security policy

## Supported versions

Gandalf is pre-1.0. Only the latest minor release gets security fixes.

| Version | Supported |
|---|---|
| 0.10.x | Yes |
| < 0.10 | No |

## Reporting a vulnerability

Please don't open a public issue. Report it privately through GitHub: **[Report a vulnerability](https://github.com/ruh-inon/gandalf/security/advisories/new)** (the Security tab of this repo).

Include what you can of:

- the Gandalf version and tool (Claude Code, Cursor or Codex) and its version
- the hook, script or skill involved
- steps or a small repo that reproduces it, and what happened versus what you expected

You'll get an acknowledgement within 7 days. Gandalf has one maintainer, so fixes are best effort, but a confirmed issue gets a fix or a documented workaround and a GitHub security advisory, and you'll be credited unless you'd rather not be.

## What counts

Gandalf runs Node scripts on your machine: the hooks in `hooks/scripts/`, `skills/code-review/floor-guard.js` and `skills/memory/memory-bank.js`. These are in scope:

- a script that runs code, writes files or reads files outside what it documents, for example from crafted repo content, file names or hook input
- a script that prints a secret it found (floor-guard and the edit guard are meant to name the rule and location, never the matched text)
- a hook that hangs or crashes the host tool
- a way to get past a guard rule that's documented to block something, such as a force-push or a private key in new file content
- a way to make the done gate count a command that isn't one of the repo's gates

## What doesn't

- **Hooks fail open by design.** If a hook script errors or passes its 10-second timeout, the tool call goes through. The guards are a seatbelt against accidents, not a sandbox against a hostile agent or user. Don't rely on them as your only control: in Claude Code, add the deny list `setup-project` offers (checked before any hook, and it doesn't fail open), and protect your default branch with a GitHub ruleset.
- The done gate reporting a gate run that didn't really test the code, such as a gate the repo itself made always pass. It only checks that the commands in `AGENTS.md` exited 0 on the current files; it keeps a small per-session file in Claude Code's plugin data folder (or a private folder of yours under the temp dir) and never runs a repo command.
- Guards turned off on purpose (`GANDALF_HOOKS=off`, `GANDALF_DISABLED=...`).
- An agent not following a skill's instructions. Skills are guidance the model reads, not enforcement.
- Issues in obra/superpowers, Claude Code, Cursor or Codex. Please report those to their maintainers.
