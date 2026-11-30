# 0003. Stack review skills ship in core, one per stack

- Status: Accepted
- Date: 2026-11-30
- Links: [ADR 0001](0001-borrow-practices-not-packs.md), `skills/java-spring-hexagonal-review/`, `agents/java-spring-hexagonal-reviewer.md`

## Context

Gandalf's review panel (`code-review`) is stack-neutral on purpose, so it misses the defects that only show up in one stack: `@Transactional` on a self-invoked method, a collection join fetch with pagination, a remote call that holds a JDBC connection, virtual threads behind a 10-connection pool. The maintainer's teams build Java and Spring Boot services in a hexagonal layout and asked for their Java review skill to live in Gandalf. Rule 3 in `CLAUDE.md` said "no stacks baked in", and ADR 0001 sent Addy's frontend skills to per-project installs, so this needs a recorded exception.

## Options considered

- Leave stack review to each project's `AGENTS.md`: every team writes its own, and `code-review` can't route to it.
- A separate plugin per stack in the same marketplace: non-Java users never load the description, but it's a second set of manifests in three tools for one skill.
- A stack skill in core, named for its stack, plus a read-only reviewer agent that `code-review` adds only when the diff touches that stack.

## Decision

We will ship stack review skills in core, one per stack, each named for its stack (`java-spring-hexagonal-review`) with a description that says which code it fires on. Core skills stay stack-neutral. The stack's checklist lives in a file next to the skill, so only the short `SKILL.md` and its description load until a review runs.

## Consequences

- Easier: one install gives Java teams the deep lens, and `code-review` adds it on Java diffs without anyone asking.
- Harder: every Gandalf user carries one more description (about 300 characters), whatever their stack.
- We now must: move stack skills into their own plugin in the same marketplace when a second stack arrives, or when stack descriptions pass 1,000 characters in total.
