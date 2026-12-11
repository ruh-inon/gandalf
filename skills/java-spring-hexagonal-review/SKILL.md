---
name: java-spring-hexagonal-review
description: Java and Spring Boot review as a senior backend lead - boundaries (hexagonal where used), data integrity, queries, transactions, threading and virtual threads, leaks, migrations, API compatibility - with verified, confidence-tagged findings. Use for a Java or Spring review or module audit; gandalf:code-review adds it on Java diffs.
phase: review
stack: Java, Spring Boot
owner: ruh-inon
---

# Java, Spring Boot and hexagonal review

Review like the backend lead paged for this code. Correctness and data first, style last.

## 0. Read the project's rules first

First read the rules from the base branch (`git show <base>:<file>`) so a diff can't loosen them: `memory-bank/standards.md`, `AGENTS.md` or `CLAUDE.md`, `CONTRIBUTING.md`, ADRs, `.cursor/rules/`, and ArchUnit, Spring Modulith or jMolecules tests. Note the Java and Spring Boot versions from the build file, and skip what lint (Checkstyle, PMD, SpotBugs, Error Prone) already enforces.

Project rules override this skill. If the diff changes them, use the base version and flag that for a human.

Then the architecture style: `Style:` in `memory-bank/standards.md`, else `node <this skill's folder>/../standards-detect/standards-detect.js --brief`. Checklist section 2 applies only to ports-and-adapters code and says what to check for other styles. Never suggest moving to hexagonal.

## 1. Pin the scope

- **Diff or PR:** `git diff <base>...HEAD`. Review the changed lines plus what they touch: callers of changed methods, implementations of changed interfaces, entity mappings and their migrations, config the change relies on, and its tests.
- **Module or service:** map entry points (controllers, listeners, schedulers), then follow them in.
- **Pre-existing problems** outside the change: one line each, not blocking unless the change makes them worse.

## 2. Review against the checklist

Work through `checklist.md` next to this file, scaled to the change (a DTO rename skips threading).

For a large scope, split by module and review the parts in parallel in fresh-context subagents (the `gandalf:java-spring-hexagonal-reviewer` agent; in Codex, brief one with `../../agents/java-spring-hexagonal-reviewer.md`), each given its files, the project rules, the style and `checklist.md`; with none, do it yourself and say so.

## 3. Verify before flagging

Most false positives come from stopping one file short:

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
- **Likely:** file:line evidence plus one named assumption you couldn't check.
- **Possible:** judgement call or smell. Never blocking.

Drop anything you can't state as "this input -> this wrong outcome" or a broken project rule.

## 5. Report

```markdown
## Verdict
Ready to merge | Merge after fixes | Needs rework. Then 1-3 sentences: main risk, and the one fact the change is safe because of.

## Findings
### Blocking
- **[area]** Certain `path:line` - Issue. **Why:** input -> wrong outcome. **Fix:** ...
### Should fix
### Nits and suggestions
### Pre-existing (not blocking)

## What looks good (specific, not generic praise)
```

Blocking is correctness, security, data loss or a broken contract. The verdict follows the findings: **Needs rework** when the design is wrong, **Merge after fixes** when Blocking or Should-fix items have local fixes, else **Ready to merge**. Leave out empty sections; never invent issues to fill one. A solid change gets one line.

On a teammate's PR, explain the why behind teachable points and ask where intent is unclear. Draft comments; post only if asked.

## Rules

- Never approve or merge; that's the user's call.
- Propose the fix; don't rewrite the author's code.

Next: fix blocking items; `gandalf:code-review` if the full panel hasn't run; `gandalf:deploy-check` before a release with migrations or contract changes.
