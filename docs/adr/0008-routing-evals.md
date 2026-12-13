# 0008. Routing evals check that the right skill loads

- Status: Accepted
- Date: 2026-12-13
- Links: [ADR 0001](0001-borrow-practices-not-packs.md) (rejected list), `evals/`, `.github/workflows/evals.yml`, [Claude Code plugin evals](https://code.claude.com/docs/en/plugin-evals)

## Context

Gandalf's skills load on their `description`. Nothing checked that a plain request ("review this before I merge") still loads `code-review` after a description is edited, a skill is added or the model changes. ADR 0001 put evals on the rejected list until a skill failed to fire in a real session.

By 0.10.0 Gandalf has 20 skills, several with neighbours a model can confuse (`design` and `adr`, `standards-detect` and `standards-check`, `qa-fix` and plain debugging), and 0.10.0 rewrites many descriptions. Claude Code now ships `claude plugin eval`, which runs a prompt in a clean session with only the plugin loaded and grades the transcript, so the cost of checking dropped to a folder of Markdown files.

## Decision

1. `evals/` holds one routing case per model-invoked skill: a prompt a user would really type, without the skill's name, and a free `tool_used` grader that passes when the skill loaded. Two negative cases check that a general question loads no Gandalf skill.
2. Only free graders (no judge model). They measure routing, not how well the skill did its job; behaviour evals stay on ADR 0001's list.
3. The suite runs from a manual workflow only, on the maintainer's `ANTHROPIC_API_KEY`, with the model pinned, one arm (`--ablation none`, since a skill can't load without the plugin) and a cost ceiling. A case passes at 2 of 3 runs.
4. A structure test, which runs offline in normal CI, checks every case's format and that every model-invoked skill has a case.

## Consequences

- A description edit that breaks routing shows up before a release, not in a teammate's session.
- Each full run costs real money (roughly 21 cases x 3 runs of a short session). Run it before a release, after description edits and on model changes, not on every PR.
- Runs start in an empty folder, so a case only proves the skill loaded. Skills that need a repo (gap-check, standards-check) will mostly report that they found nothing; that's expected.
- Routing is probabilistic. A case that flips between runs is a signal to sharpen the description, not to loosen the threshold.
