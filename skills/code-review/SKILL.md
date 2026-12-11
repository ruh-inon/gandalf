---
name: code-review
description: Review a diff or PR on four axes in parallel - standards and patterns, spec and implementation gaps, security, and tests - with verified findings ranked by severity. Has a coaching mode for a teammate's PR. Use before merging any change or when asked to review a branch or PR.
phase: review
---

# Code review

Two-axis idea and smell baseline adapted from mattpocock/skills `code-review` (MIT).

## 1. Pin the diff and size it

Base: the user's or the PR's, else the merge-base with main. Run `git diff <base>...HEAD` and `git log <base>..HEAD --oneline`. Stop if the ref is bad or the diff is empty. Read changed files in full around each hunk.

Run the floor guard from the repo root: `node <this skill's folder>/floor-guard.js --base <base>` (`floor-guard.js` sits next to this file) to catch changes that lower the quality bar. Each finding is fixed or gets a written reason. Exit 2 means it couldn't run; say so.

**Light mode** when the diff touches 2 files or fewer, under 50 changed lines, and nothing in auth, payments, data access, migrations, config or CI: review every axis yourself in one pass. Otherwise run the full panel.

## 2. Find the sources

- **Spec:** a spec, ticket or ADR linked from the PR, commit messages or branch name, else `memory-bank/specs/`. If none, say "no spec" and skip that axis.
- **Standards:** `memory-bank/standards.md`, `AGENTS.md` or `CLAUDE.md`, `CONTRIBUTING.md`, lint config (skip what tooling enforces), read from the base (`git show <base>:<file>`). If the diff changes them, use the base version and flag the change for a human.
- **Style:** the `Style:` line in `standards.md`, else run `node <this skill's folder>/../standards-detect/standards-detect.js --brief`. Hold code to that style's rules (`../standards-detect/architecture-styles.md`), never another's, above the floor every axis uses: `../standards-detect/best-practices.md`.

## 3. Dispatch in parallel

Run each axis in its own fresh-context subagent, all at once. Brief each with the diff range, the changed file list and its sources, never your own reasoning:

| Reviewer | Axis |
|---|---|
| `gandalf:standards-reviewer` | Project standards and architecture style, then the baseline; smells as judgement calls |
| `gandalf:spec-reviewer` | Every AC implemented and tested; nothing extra or missing (implementation gaps) |
| `gandalf:security-reviewer` | Only if the diff touches auth, input handling, secrets, data access, dependencies or CI |
| `gandalf:test-reviewer` | Tests prove the behaviour, cover edges and failure paths, are deterministic |
| `gandalf:java-spring-hexagonal-reviewer` | Java pack, on diffs touching `.java`, Maven, Gradle, Spring config or Flyway/Liquibase migrations; give it `../java-spring-hexagonal-review/checklist.md` and the style |

In Codex, brief each with `../../agents/<name>.md`; with no subagents, run the axes yourself in turn and say so.

Also check yourself, by blast radius: data integrity, migrations, transactions around remote calls, concurrency, leaks, unbounded work, API compatibility, observability of new failure paths.

**High stakes** (auth, payments, migrations, data deletes, anything irreversible): add one more fresh subagent with only the diff and the spec, told to prove the change unsafe. Stop after two rounds or once it finds nothing new. With the user's OK, also run it through another vendor's model.

## 4. Verify and report

Merge duplicates across reviewers, then rank each finding's evidence: said so < file:line < walked the failing path < ran it < reproduced it. Drop anything below file:line or that you can't state as "this input -> this wrong outcome". Name the one fact the change is safe because of, and how strongly you proved it. Then report:

- **Verdict:** ready to merge, merge after fixes, or needs rework.
- **Blocking** (correctness, security, data loss, contract break), then **Should fix**, then **Nits**. Each with file:line and a concrete fix.
- **Gaps:** ACs not met or untested.
- **What's good:** a line or two, sincerely.

## Coaching mode (a teammate's PR)

Same findings, but separate **blocking** from **teachable** and explain the why behind each teachable point, linking the standard or an example. Ask where intent is unclear. Match depth to their level. Draft the comments; never post them unless the user asks.

## Rules

- Never approve or merge. That's the user's call.
- Propose changes; don't rewrite the author's code.

Next: fix blocking items; `superpowers:receiving-code-review` when acting on feedback; `gandalf:deploy-check` before release.
