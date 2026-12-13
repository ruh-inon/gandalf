---
name: code-review
description: Review a diff or PR on four axes in parallel - standards and patterns, spec and implementation gaps, security, and tests - with verified findings ranked by severity. Has a coaching mode for a teammate's PR. Use before merging any change or when asked to review a branch or PR.
phase: review
---

# Code review

Two-axis idea and smell baseline adapted from mattpocock/skills `code-review` (MIT).

## 1. Pin the diff and size it

Base: the user's or the PR's, else the merge-base with main. Run `git diff <base>...HEAD` and `git log <base>..HEAD --oneline`. Stop on a bad ref or empty diff. Read changed files around each hunk.

Run the floor guard from the repo root, `node <this skill's folder>/floor-guard.js --base <base>`, to catch changes that lower the bar. Each finding is fixed or gets a written reason. Exit 2: it couldn't run; say so.

**Light mode** for 2 files or fewer, under 50 changed lines, and nothing in auth, payments, data access, migrations, config or CI: review every axis yourself. Otherwise run the full panel.

## 2. Find the sources

- **Spec:** a spec, ticket or ADR linked from the PR, commits or branch name, else `memory-bank/specs/`. None: say "no spec", skip that axis.
- **Standards:** `memory-bank/standards.md`, `AGENTS.md` or `CLAUDE.md`, `CONTRIBUTING.md`, lint config (skip what tooling enforces), read from the base (`git show <base>:<file>`). A diff that changes them gets flagged for a human.
- **Style:** the `Style:` line in `standards.md`, else run `node <this skill's folder>/../standards-detect/standards-detect.js --brief`. Hold code to that style's rules (`../standards-detect/architecture-styles.md`), never another's, above the floor every axis uses: `../standards-detect/best-practices.md`.

## 3. Dispatch in parallel

Run each axis in its own fresh-context subagent, all at once, briefed with the diff range, changed files and its sources, never your reasoning:

| Reviewer | Axis |
|---|---|
| `gandalf:standards-reviewer` | Project standards and architecture style, then the baseline; smells as judgement calls |
| `gandalf:spec-reviewer` | Every AC implemented and tested; nothing extra or missing |
| `gandalf:security-reviewer` | Only if the diff touches auth, input handling, secrets, data access, dependencies or CI |
| `gandalf:test-reviewer` | Tests prove the behaviour, cover edges and failure paths, are deterministic |
| `gandalf:java-spring-hexagonal-reviewer` | Java pack, on diffs touching `.java`, Maven, Gradle, Spring config or Flyway/Liquibase migrations; give it `../java-spring-hexagonal-review/checklist.md` and the style |

In Codex, brief each with `../../agents/<name>.md`; with no subagents, run the axes yourself in turn and say so (the same for the verifier in step 4).

Also check, by blast radius: data integrity, migrations, transactions around remote calls, concurrency, leaks, unbounded work, API compatibility, observability of new failure paths.

**High stakes** (auth, payments, migrations, data deletes, anything irreversible): one more fresh subagent with only the diff and spec, told to prove the change unsafe. Stop after two rounds or once it finds nothing new. With the user's OK, also try another vendor's model.

## 4. Verify and report

Merge duplicates. One fresh subagent verifies them, given only the diff and findings: the code's author waves findings away (light mode: verify yourself). It ranks evidence: said so < file:line < walked the failing path < ran it < reproduced it, and drops anything below file:line or not statable as "this input -> this wrong outcome". Name the one fact the change is safe because of, and how well it was proved. Report:

- **Verdict:** ready to merge, merge after fixes, or needs rework.
- **Blocking** (correctness, security, data loss, contract break), then **Should fix**, then **Nits**. Each with file:line and a concrete fix.
- **Gaps:** ACs not met or untested.
- **What's good:** a line or two, sincerely.
- **Review tier** (advice, not approval): docs only, CI; code, one human; auth, payments, migrations, infra, CI or rule files, two.

## Coaching mode (a teammate's PR)

Same findings, split into **blocking** and **teachable**; explain the why of each teachable point, linking the standard or an example. Ask where intent is unclear; match depth to their level. Draft comments; post only if asked.

## Rules

- Never approve or merge; that's the user's call.
- Propose changes; don't rewrite the author's code.

Next: fix blocking items; `superpowers:receiving-code-review` when acting on feedback; `gandalf:deploy-check` before release.
