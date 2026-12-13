# Baseline: good engineering in any language

The floor under every Gandalf review, for any stack (.NET, Kotlin, PHP, Go, Java, Python, TypeScript...). It says *what* good looks like; the stack's own idiom says *how* (name the framework's built-in way when you suggest a fix). Read by `standards-detect`, `code-review`, `standards-check` and the reviewers.

**Precedence:** the project's own rules (`memory-bank/standards.md`, `AGENTS.md`, ADRs, lint and architecture tests) > a stack pack > the recorded style in `architecture-styles.md` > this baseline > consistency with the surrounding code. A project that deliberately does otherwise records it under "Baseline exceptions" in its `standards.md`, and reviews stop flagging it.

**How to use it:** check the items the change touches, not the whole list. Cite the ID (`E3`). A finding still needs file:line and "this input -> this wrong outcome". Severity: security, data loss or corruption, and broken contracts are Blocking; correctness and operability gaps are Should fix; readability is a Nit; smells are Possible, never Blocking.

## D. Design and boundaries

- **D1** New code follows the recorded architecture style and the module's existing layout. Moving to another style is a design decision with an ADR, never a drive-by.
- **D2** Dependencies point one way between modules and layers; no import cycles.
- **D3** Each business rule lives in one place. The same rule in two layers drifts apart.
- **D4** I/O (database, network, files, clock, randomness, env) sits at the edges, so the logic can be tested without it.
- **D5** Complexity fits the problem: no speculative abstraction, generic framework or extension point without a second real use.
- **D6** A change leaves the code healthier or the same, never worse ("Don't accept CLs that degrade the code health of the system").

## C. Clean code

- **C1** Names say what a thing is or does in the domain's words; no abbreviations only the author knows.
- **C2** A function does one job at one level of abstraction; nesting stays shallow (early returns over pyramids).
- **C3** No duplicated knowledge: copy-paste of a rule or calculation is a bug waiting to diverge. Similar-looking code that changes for different reasons may stay separate.
- **C4** Magic numbers and strings become named constants or enums; flag parameters become two functions or an option type.
- **C5** Values with rules (money, IDs, email, quantities) get a type that enforces them instead of a bare primitive.
- **C6** Comments say why, not what. No commented-out code or dead code; version control remembers.
- **C7** The smallest public surface that works: private by default, immutable by default where the language allows.
- **C8** Formatting and style follow the project's formatter and linter; style changes go in their own commit.

## E. Errors

- **E1** Errors are never swallowed: no empty catch, no log-and-continue that leaves bad state. Handle, wrap with context, or let it propagate.
- **E2** Errors become user-facing responses in one place (middleware, exception handler, error boundary), not in every handler.
- **E3** What a caller sees is safe: no stack traces, SQL, internal IDs or secrets. HTTP APIs return a consistent error shape (RFC 9457 problem details where JSON).
- **E4** Expected failures (not found, validation, conflict) are distinguishable from bugs, by type or code.
- **E5** Every remote call has a timeout. Retries are only for idempotent operations, with backoff, jitter and a cap.
- **E6** Resources are released on every path: try-with-resources, `using`, `defer`, `finally`, context managers.
- **E7** Failure paths fail closed: an error in an auth, payment or permission check denies, never allows.

## I. Input and data

- **I1** All external input is validated at the boundary against an allow-list (type, length, range, format), then parsed into trusted types.
- **I2** The database enforces invariants too: NOT NULL, UNIQUE, foreign keys, CHECK. Application checks alone race.
- **I3** Read-modify-write on shared values (balances, stock, counters, status) is atomic: a conditional update, optimistic locking or a lock.
- **I4** Related writes commit together or not at all. An event that must not be lost is written in the same transaction (outbox).
- **I5** Money uses a decimal type or integer minor units, never floating point; rounding is explicit.
- **I6** Time is stored and compared in UTC, with the zone at the edges; the clock is injected where logic depends on it.
- **I7** Schema migrations are forward-only and safe on a live system: add, backfill, switch, then remove (expand and contract).

## A. APIs and contracts

- **A1** Changes to a published API, event or schema are backwards compatible (additive), or versioned with a migration path.
- **A2** Writes that clients may retry are idempotent (idempotency key or natural key).
- **A3** Lists are paginated or capped; no unbounded responses.
- **A4** The contract is written down where the project keeps it (OpenAPI, protobuf, GraphQL schema, event schema) and matches the code.

## S. Security (OWASP Top 10:2025, ASVS 5.0)

- **S1** Every request is authorised on the server, per object, deny by default (A01 Broken Access Control). Hiding a button is not access control.
- **S2** Secrets live in env or a secret store, never in code, config files, logs, URLs or fixtures (A02, A04).
- **S3** Queries and commands are built with parameters or safe APIs, never string concatenation; output is encoded for its context (A05 Injection).
- **S4** Dependencies come from a lockfile, are pinned, scanned in CI and justified when new (A03 Software Supply Chain Failures).
- **S5** Crypto, hashing and tokens use vetted libraries with current algorithms; passwords use a slow hash (argon2, bcrypt, scrypt).
- **S6** Authentication uses the framework's or provider's mechanism, with rate limits on login and reset (A07).
- **S7** Security-relevant events (login, permission denied, admin actions) are logged without secrets or personal data (A09).
- **S8** Least privilege for services, tokens and database users. Defaults are secure (A02 Security Misconfiguration).
- **S9** Unexpected conditions are handled explicitly; no fallback that skips a check (A10 Mishandling of Exceptional Conditions).

Deep audits and threat models: `security-review`.

## T. Tests

- **T1** New behaviour comes with tests that would fail without it; every bug fix comes with a test that reproduces the bug.
- **T2** Tests check behaviour through public interfaces, not implementation details, so refactoring doesn't break them.
- **T3** Mostly small, fast tests; fewer integration tests at real boundaries (database, HTTP); a few end-to-end tests for critical journeys (the test pyramid).
- **T4** Failure paths and edges are tested: empty, null, max size, duplicates, timeouts, permission denied.
- **T5** Tests are deterministic: no sleeps, real clocks, real network or order dependence. Flaky tests get fixed or removed, never retried into green.
- **T6** Prefer fakes for your own interfaces; don't mock what you don't own, test it at the boundary.
- **T7** A test reads as a specification: one behaviour per test, named for that behaviour, arrange-act-assert.
- **T8** Checks are never weakened to pass: no skipped tests, lowered thresholds or silenced linters without a written reason.

## O. Observability

- **O1** Logs are structured (key-value or JSON), at the right level, with the context to debug: operation, IDs, the trace or correlation ID.
- **O2** No secrets or personal data in logs, metrics or traces.
- **O3** A new endpoint, job or consumer is measurable by the four golden signals: latency, traffic, errors, saturation.
- **O4** Calls across services carry trace context (OpenTelemetry where the project uses it).
- **O5** Every new failure path is visible in production: an error log with context or a metric an alert can watch.
- **O6** Services expose health checks that reflect real readiness.

## P. Performance and resources

- **P1** No query or remote call inside a loop over a growing list (N+1); batch or join.
- **P2** Everything is bounded: result sets, queues, retries, payload sizes, concurrency, caches (size and TTL).
- **P3** No blocking calls on an event loop or UI thread.
- **P4** Indexes exist for new filters, joins and sorts on growing tables.
- **P5** Optimise with a measurement, not a hunch; record the number.

## K. Concurrency

- **K1** Shared mutable state is avoided, or guarded and documented.
- **K2** Background work is owned: errors are handled, cancellation propagates, shutdown drains it. No fire-and-forget.
- **K3** Message consumers and scheduled jobs are idempotent and safe to run twice or in parallel.

## R. Config, build and release

- **R1** Config comes from the environment, not code; the same build artifact runs in every environment (Twelve-Factor).
- **R2** Builds are reproducible: lockfiles committed, versions pinned, CI runs the same gates as local.
- **R3** Risky changes ship behind a flag or in reversible steps; each flag has an owner and a removal date.
- **R4** A change with a migration or contract change has a written rollback.

## X. Dependencies

- **X1** Prefer the standard library and the framework already in use; a new dependency needs a reason (maintained, licensed, small, secure).
- **X2** Wrap a third-party API at one seam when the project does so, so it can be replaced and faked.

## M. Docs

- **M1** Behaviour changes update their spec, API docs, runbook or README in the same change.
- **M2** A decision that's hard to reverse, surprising without context and a real trade-off gets an ADR.

## Sources

Google engineering practices, [what to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html) · [OWASP Top 10:2025](https://owasp.org/Top10/2025/) · [OWASP ASVS 5.0](https://owasp.org/www-project-application-security-verification-standard/) · [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) · [NIST SSDF, SP 800-218](https://csrc.nist.gov/projects/ssdf) · [RFC 9457 problem details](https://www.rfc-editor.org/rfc/rfc9457) · [The Twelve-Factor App](https://12factor.net/) · Google SRE book, [monitoring distributed systems](https://sre.google/sre-book/monitoring-distributed-systems/) · [OpenTelemetry](https://opentelemetry.io/docs/) · [The practical test pyramid](https://martinfowler.com/articles/practical-test-pyramid.html) · Fowler, *Refactoring* (code smells) · [Fitness functions](https://www.infoq.com/articles/fitness-functions-architecture/).
