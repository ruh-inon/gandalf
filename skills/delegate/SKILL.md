---
name: delegate
description: Keep decisions on the strong model and hand fully decided, checkable work to a cheaper one - a brief with no open choices, a check that fails first, then your own review of the diff. Use when the design is settled and what's left is mechanical, or when asked to cut model cost. Works in Claude Code, Cursor and Codex.
phase: build
---

# Delegate

Goal: strong-model prices for decisions, cheap-model prices for typing, no paying twice in rework. Cheaper per token isn't cheaper per change: three times the turns, or a redo, costs more than doing it yourself.

Inside `superpowers:subagent-driven-development`, its Model Selection picks each task's tier. This skill covers the rest: splitting plan from build, and handoffs outside a plan run.

## 1. Decide what stays with you

Keep the root cause, design and interface choices, anything ambiguous, whether a result is enough, and whether you're done. If you're about to delegate a decision you haven't made, make it first.

Hand off only work a mechanical check can judge: searches and inventories, renames and same-shape edits across files, code already written out in the plan, test scaffolding for behaviour you've specified, boilerplate.

Never hand off auth, crypto, payments, migrations, concurrency, data deletes, credentials, history rewrites, or anything without a check. A few lines in one file: do it yourself, the brief costs more.

## 2. Write a brief with no open choices

Write for a reader with none of your context:

- the goal in one line, and the decisions already made
- exact files it may change; everything else is read-only
- the code to write where you know it (transcription is where cheap models are reliable), or the exact interface plus an existing example to copy
- the checks as commands, each seen failing before the change
- what to report: files changed, commands run with their output, anything noticed but not done
- for a search: every candidate found, a reason for each one dropped, and where it looked and found nothing

Hand over the material it needs instead of letting it explore; exploring is where turns and re-sent context pile up. Write the next brief only after reading the last result.

## 3. Run it on the cheaper model

| Tool | How |
|---|---|
| Claude Code | A fresh-context subagent with the model named by alias, so it follows each new release: `haiku` for transcription, `sonnet` for work described in prose, `opus` for a build that needs judgement inside a settled design. An unnamed model inherits yours, so a `fable` session pays Fable prices for typing. For a whole plan, the session model `opusplan` plans on Opus and builds on Sonnet. |
| Cursor | Subagent model choice can silently fall back to the parent. Save the plan, then run it in a new chat set to the cheaper model. |
| Codex | Subagents inherit the parent's model. Save the plan, then run it with `codex exec` and a cheaper `--model`. |

Check which model actually ran in the tool's report. If it was the expensive one, say so: nothing was saved.

## 4. Verify as if someone else wrote the brief

The cheap model's usual failure is accurate but incomplete work, or a confident wrong claim next to correct work. Its summary says what happened, not whether it's right.

- Re-run the checks yourself.
- Read the diff, not the summary. Look for new untracked files (`git status --porcelain`) and changes outside scope.
- Check that tests assert what their names say.
- Re-derive any claim the next step depends on.

Two failed attempts on the cheap tier: take it back or go one tier up. Don't loop.

## 5. Count what it cost

Per handoff, report the model, the tokens or cost the tool shows, and the outcome: accepted as is, fixed, or redone. Tokens moved to the cheap model are not a saving; a lower cost per accepted change is. When a kind of task keeps coming back fixed or redone, record that with `gandalf:memory` as a decision and stop delegating it.

Next: `superpowers:verification-before-completion`, then `gandalf:code-review`.
