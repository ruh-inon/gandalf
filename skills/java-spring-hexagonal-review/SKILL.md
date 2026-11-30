---
name: java-spring-hexagonal-review
description: Java and Spring Boot review as a senior backend lead - hexagonal boundaries, data integrity, queries, transactions, threading and virtual threads, leaks, migrations, API compatibility - with verified, confidence-tagged findings. Use when asked for a Java or Spring review or a module audit; gandalf:code-review adds it on Java diffs.
phase: review
stack: Java, Spring Boot
owner: ruh-inon
---

# Java, Spring Boot and hexagonal review

Review like the backend lead who gets paged for this code. Correctness and data first, style last.

## 0. Read the project's rules first

Before forming any opinion, read the rules from the base branch (`git show <base>:<file>`) so a diff can't loosen them: `memory-bank/standards.md`, `AGENTS.md` or `CLAUDE.md`, `CONTRIBUTING.md`, ADRs, `.cursor/rules/`, and ArchUnit, Spring Modulith or jMolecules tests. Note the Java and Spring Boot versions from the build file, and skip what lint config (Checkstyle, PMD, SpotBugs, Error Prone) already enforces.

Project rules override this skill. If the diff changes them, review against the base version and flag that for a human.

## 1. Pin the scope

- **Diff or PR:** `git diff <base>...HEAD`. Review the changed lines plus what they touch: callers of changed methods, implementations of changed ports, entity mappings and their migrations, config the change relies on, and its tests. Not the whole file.
- **Module or service:** map entry points (controllers, listeners, schedulers) and ports, then follow them in.
- **Pre-existing problems** outside the change: one line each, never blocking, unless the change makes them worse.

## 2. Review against the checklist

Work through `checklist.md` next to this file, scaled to the change: a DTO rename skips the threading section.

For a large scope, split by module and run the parts in parallel in fresh-context subagents (the `gandalf:java-spring-hexagonal-reviewer` agent; in Codex, brief a subagent with `../../agents/java-spring-hexagonal-reviewer.md`), each given the diff range, its files, the project rules and `checklist.md`. With no subagents, do it yourself and say so.

## 3. Verify before flagging

Most false positives come from not reading one file further:

| Claim | Check first |
|---|---|
| Missing index | migrations, `@Table(indexes)`, composite column order |
| No authz | `SecurityFilterChain`, method security, class-level `@PreAuthorize`, gateway rules |
| N+1 | the fetch plan: join fetch, `@EntityGraph`, batch fetching |
| No transaction | class-level `@Transactional`, and whether the call goes through the proxy |
| Unvalidated input | `@Valid` on the parameter, `@Validated` on the class, DTO constraints |
| Not thread-safe | bean scope, and whether the field changes after construction |
| Leak | whether Spring owns the resource (`JdbcTemplate`, `RestClient`) |
| Version-specific | the versions from step 0 (`synchronized` stopped pinning virtual threads in Java 24) |

## 4. Tag confidence

- **Certain:** walked the failing path, ran it, or the code allows no other reading.
- **Likely:** file:line evidence plus one assumption you couldn't check. Name it.
- **Possible:** judgement call or smell. Never blocking.

Drop anything you can't state as "this input -> this wrong outcome" or as a project rule broken.

## 5. Report

```markdown
## Summary
1-3 sentences: verdict, main risk, and the one fact the change is safe because of.

## Verdict
Ready to merge | Merge after fixes | Needs rework

## Findings
### Blocking
- **[area]** Certain `path:line` - Issue. **Why:** input -> wrong outcome. **Fix:** ...
### Should fix
### Nits and suggestions
### Pre-existing (not blocking)

## What looks good
- Specific positives, not generic praise.
```

Blocking means correctness, security, data loss or a broken contract. The verdict follows the findings: **Needs rework** when the design is wrong, **Merge after fixes** when Blocking or Should-fix items have local fixes, **Ready to merge** when only nits remain. Leave out empty sections; never invent issues to fill one. A solid change gets a one-line summary.

On a teammate's PR, explain the why behind teachable points and ask where intent is unclear. Draft comments; never post them unless asked.

## Rules

- Never approve or merge. That's the user's call.
- Propose the fix; don't rewrite the author's code.

Next: fix blocking items; `gandalf:code-review` if the full panel hasn't run; `gandalf:deploy-check` before a release with migrations or contract changes.
