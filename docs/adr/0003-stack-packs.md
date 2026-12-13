# 0003. Core stays stack-agnostic; stack packs carry stack standards

- Status: Accepted, amended by [ADR 0006](0006-detect-architecture-before-standards.md) (a pack's architecture rules apply only where the code uses that architecture)
- Date: 2026-11-30
- Links: [ADR 0001](0001-borrow-practices-not-packs.md), `skills/java-spring-hexagonal-review/`, `agents/java-spring-hexagonal-reviewer.md`

## Context

Gandalf exists to help teams build better software, and generic rules only buy generic quality: "write clean code" never caught an N+1. The core (the workflow, reviews, guards, memory bank, delegate) is stack-agnostic on purpose, so its review panel misses defects that only exist in one stack: `@Transactional` on a self-invoked method, a collection join fetch with pagination, a remote call holding a JDBC connection, virtual threads queued behind a 10-connection pool. Rule 3 in `CLAUDE.md` banned stacks outright, and ADR 0001 sent Addy's frontend skills to per-project installs, so stack standards had no home.

## Options considered

- Keep stacks out and let each project write its own in `memory-bank/standards.md`: every team reinvents the same checklist, most never do, and `code-review` has nothing stack-specific to route to.
- Allow stack skills as one-off exceptions to rule 3: fine for one, but no shared shape, no owner, and nothing stops a pile of stale packs.
- Make stack packs a principle: the core stays stack-agnostic, every pack has the same shape, an owner and tests, and `code-review` adds a pack when the diff touches its files.

## Decision

We will keep the core stack-agnostic, holding the rules for how we work, and put what good looks like in one stack into a stack pack. A pack:

- goes in only for a stack the team ships, with a named owner (`stack:` and `owner:` in the skill's frontmatter);
- is a skill with `checklist.md` next to it, plus a read-only reviewer agent named after it (`<skill>er`);
- has a row in the `code-review` panel naming the files that trigger it, so it runs when a diff touches its stack and stays out otherwise;
- defers to the project: its `memory-bank/standards.md`, `AGENTS.md` and ADRs override the pack;
- is checked by the structure tests (owner, checklist, reviewer, `code-review` row).

At three packs they move out of core into separate installs in the same marketplace (for example `gandalf-java`), so each team opts in to its own stacks. The structure test fails at the third pack to force that move.

The first pack is Java and Spring Boot with hexagonal architecture (`java-spring-hexagonal-review`), owned by ruh-inon. It is the only one for now.

## Consequences

- Easier: Java teams get the deep review from one install, and `code-review` applies it without anyone asking. A new stack has a known shape to fill in.
- Harder: until packs move out, every Gandalf user carries each pack's description (about 330 characters) whatever their stack. A pack is code to maintain: an owner who stops shipping that stack hands it over or removes it.
- We now must: keep each checklist current with its stack's versions (Java, Spring Boot, Hibernate), and split packs into separate installs at the third one.
