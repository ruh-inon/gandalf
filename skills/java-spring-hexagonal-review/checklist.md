# Java, Spring Boot and hexagonal checklist

Read by `SKILL.md` next to this file and by the `java-spring-hexagonal-reviewer` agent. Project rules win where they differ. Scale it to the change, and verify each finding before you report it. Section 2 is for hexagonal, clean or onion code only; every other section applies to any Java and Spring Boot code.

## 1. Intent and design

A clean diff that solves the wrong problem is still wrong.

- Does what the ticket or spec asks, and nothing it doesn't.
- Null, empty, zero, max-size, duplicate and time-zone cases are explicit. Moments are `Instant` or `OffsetDateTime` at the boundaries, not `LocalDateTime`.
- Errors are mapped, not swallowed: no `catch (Exception e)` that logs and carries on. Exceptions map to HTTP status in one place (`@RestControllerAdvice`, `ProblemDetail`).

## 2. Hexagonal boundaries

Only where the project's recorded style (`Style:` in `memory-bank/standards.md`, or the `standards-detect` script's "hexagonal rules apply") is ports and adapters, and only in those modules. For MVC, layered, feature modules or any other style, skip this section: check boundaries against that style in `../standards-detect/architecture-styles.md` (for a layered Spring app: controller -> service -> repository, no HTTP types in services, entities mapped to DTOs before the API, transactions on the service), and never flag code for not being hexagonal.

Boundaries let you swap a database, client or framework version without touching business rules. They erode one import at a time.

- The domain imports no `org.springframework`, `jakarta.persistence`, Jackson or web types, unless a project rule allows one (some allow `jakarta.validation`).
- Dependencies point inward: adapters -> application -> domain. The domain and application never import an adapter.
- Ports speak domain types: no JPA entity, DTO, `ResponseEntity` or Spring Data `Page` in a port signature.
- Inbound adapters (controllers, listeners, schedulers) only map and delegate: request DTO -> command -> use case -> response DTO. No business rules, no repository calls.
- Outbound adapters implement a port and map domain <-> persistence or client types at the edge. Adapters don't call each other.
- JPA entities stay in the persistence adapter, unless the project chose entity-as-domain; even then they never reach the API.
- Transactions sit on the use case (application service), not on controllers.
- Business rules live in the domain model, not spread across services and adapters (anemic model, feature envy).
- New packages follow the existing layout, by feature or by layer.
- ArchUnit, Spring Modulith or jMolecules rules, if present, are the source of truth. Flag a change that loosens them.

## 3. Clean code and Spring idioms

Possible unless a project rule says otherwise.

- Small methods, clear names, one job per class, shallow nesting.
- No god class, shotgun surgery or logic copied across layers. Primitives with rules become value objects (`Money`, `OrderId`); long parameter lists a command object; boolean flag parameters two methods or a strategy; magic values constants or enums. `Optional` is a return type, never a field or parameter.
- Constructor injection with `final` fields; no field `@Autowired` in new code.
- `@Transactional`, `@Async` and `@Cacheable` do nothing on `private` methods or on calls from the same class (the proxy is bypassed), unless the project weaves with AspectJ.
- Controllers return DTOs, never entities. No static mutable state or hidden singletons.

## 4. Data integrity

Bad code gets fixed next release. Corrupt data outlives it.

- Invariants are enforced by the database (NOT NULL, UNIQUE, FK, CHECK), not only in Java.
- No read-modify-write races on balances, stock, counters or status: conditional `UPDATE ... WHERE`, `@Version`, or `@Lock(PESSIMISTIC_WRITE)`.
- Related writes share one transaction; a failure leaves no orphaned or half-written rows.
- Status transitions are validated (no CANCELLED -> PAID). Enums are stored as `EnumType.STRING`, never `ORDINAL`.
- Anything that must not double-apply (payments, webhooks, at-least-once consumers) has an idempotency key or unique constraint.
- Money is `BigDecimal` with explicit scale and `RoundingMode`, compared with `compareTo`, not `equals`.
- Soft delete still works with unique keys and FKs (a deleted row can block a unique value).
- An event that must not be lost goes through an outbox row in the same transaction as the domain change.

## 5. Queries

Every new repository method or `@Query` runs on production volumes, not test fixtures.

- No N+1: no lazy collection touched in a loop. Use join fetch, `@EntityGraph` or batch fetching.
- Lists are paginated or capped; no unbounded `findAll()` on a growing table. Deep pages use keyset, not `OFFSET`.
- Filter, join and sort columns are indexed (check the migrations). `lower(email)` in a filter needs an expression index.
- No cartesian product: at most one `List` (bag) join fetch, and no collection join fetch with pagination (Hibernate pages it in memory).
- Read-heavy endpoints use projections, not full entity graphs. Read paths are `@Transactional(readOnly = true)`.
- Native and dynamic SQL uses bind parameters; `IN` lists are bounded; user-supplied sort fields are whitelisted.
- Bulk work is batched or set-based, not save-per-row (`IDENTITY` ids disable insert batching). `@Modifying` queries clear or flush the persistence context when entities are reused after.
- No slow work while holding row locks.

## 6. Transactions and remote calls

A slow remote call holding a DB connection is the most common way a Spring service falls over.

- No HTTP call, message send or long computation inside `@Transactional` while it holds a connection. Call out, then write, or use an outbox.
- Messages go out after commit (`@TransactionalEventListener(phase = AFTER_COMMIT)` or an outbox), so a rollback can't announce data that never existed.
- `REQUIRES_NEW` is deliberate: it takes a second connection, and nested use can exhaust the pool.
- Checked exceptions don't roll back by default; `rollbackFor` is set where they should.
- Every remote call has connect and read timeouts. Retries only on idempotent operations, with backoff and a cap. Circuit breakers where the project uses them.

## 7. Threading, async and virtual threads

Threading bugs show up as timeouts and pool exhaustion under load, never in unit tests.

- No blocking (`Future.get()`, `join()`, `Thread.sleep`, blocking JDBC or HTTP) on a request thread without a timeout, and none on a reactive event loop.
- `@Async` and custom executors have a bounded pool and queue, a rejection policy and an exception handler. No cached thread pool or `new Thread()` per request.
- `CompletableFuture.supplyAsync` without an executor runs on the shared common pool; blocking work gets its own executor.
- Transactions, the Hibernate session, the security context and MDC are bound to one thread. They don't follow work into `@Async`, a `CompletableFuture` or a reactive chain. No entity crosses threads; no lazy loading after the hop.
- A `@Transactional` method that blocks on a future or a reactive chain holds its DB connection the whole time.
- No `parallelStream()` for I/O or in request handling.
- Shared mutable state in singletons is immutable, confined or synchronized. Check-then-act on a concurrent map uses `computeIfAbsent` or `merge`.
- Virtual threads (Java 21+, `spring.threads.virtual.enabled`):
  - Java 21-23: blocking inside `synchronized` pins the carrier thread; prefer `ReentrantLock` on hot paths. From Java 24 (JEP 491) `synchronized` no longer pins; native calls and class initializers still do. Check the version first.
  - Never pool virtual threads; limit concurrency with a `Semaphore`. The DB pool becomes the real limit: thousands of virtual threads on 10 connections look like timeouts.
  - `ThreadLocal` caches stop working (threads aren't reused), and large values multiply by the thread count. Pass state explicitly, or use `ScopedValue` (final in Java 25).

## 8. Memory and resources

Leaks show up after days under load, not in tests.

- Streams, readers, response bodies, JDBC objects you open yourself, and Spring Data `Stream` results are closed with try-with-resources.
- `ThreadLocal` and MDC are cleared in `finally` (filters, interceptors).
- Caches, maps, registries and listeners have a size bound or TTL. No static collection or per-key map that only grows. Singletons don't collect per-request data.
- Exports and reports stream or page instead of loading whole tables into the heap.
- HTTP clients and pools are built once and reused.

## 9. Migrations (Flyway, Liquibase)

In a rolling deploy, old and new code share one schema, and a locking DDL on a big table is an outage.

- A migration that has run anywhere is never edited. Add a new one.
- Expand, then contract: add the column or table, ship code that handles both, backfill, add constraints, and drop or rename the old column in a later release. Doing it in one release breaks the old instances still running.
- Big tables don't lock: PostgreSQL `CREATE INDEX CONCURRENTLY` (it can't run in a transaction, so check how the tool runs that script), constraints added `NOT VALID` then validated, a `lock_timeout`, MySQL online DDL. Type changes and volatile defaults rewrite the table.
- Backfills run in batches, not one giant `UPDATE` in the migration.
- Hibernate `ddl-auto` is `validate` or `none` outside local development.
- Schema ships before the code that needs it. Rollback is planned: a forward fix or a tested Liquibase rollback (Flyway's free edition has no undo).

## 10. API and event compatibility

You can redeploy the server in minutes. You can't redeploy every client.

- No removed or renamed response field, changed type, or newly required request field without a new version or a deprecation window.
- Status codes, error body shape, date formats, default page size and sort order are contract too.
- A new enum value in a response can break strict clients; check the consumers. Requests tolerate unknown fields unless the project chose strict.
- Message and event schemas (Kafka, RabbitMQ) are contracts. Add fields; never repurpose one.
- The OpenAPI spec and contract tests (Spring Cloud Contract, Pact) change with the code.

## 11. Security

The Spring-specific checks. For a deep audit, use `gandalf:security-review`.

- Every new endpoint has authentication and per-object authorization (may this user touch this order?).
- Input is validated at the edge (`@Valid`, Bean Validation), with size limits on strings and collections.
- No SQL, JPQL or SpEL built from user input. No mass assignment: bind request DTOs, never entities.
- No Jackson polymorphic typing by class name, and no Java deserialization of untrusted data.
- No secrets in code, logs, responses or exception messages.
- Actuator exposes no more than health and info publicly. CORS and CSRF changes are deliberate.

## 12. Performance and caching

- Hot paths avoid synchronous remote calls and repeated setup (`Pattern.compile`, mapper creation per call).
- A cache is justified, bounded, has a TTL and is invalidated on write. Keys include the tenant or user when data is scoped, or one user sees another's data.

## 13. Logging and observability

Logs are for whoever is on call at 3 a.m. Noise hides the line that matters.

- No secrets, tokens, PII, full request bodies or entities in logs. Lombok `@Data` or `@ToString` on an entity can trigger lazy loading, infinite recursion and PII in logs.
- ERROR means someone must act; expected outcomes are INFO or DEBUG. Nothing is logged and rethrown (logged twice).
- Parameterized messages (`log.debug("order {}", id)`), no string building on hot paths.
- Trace IDs propagate where the project supports it. Each new failure path is logged once, counted or alerted.

## 14. Tests

- Risky persistence and HTTP boundaries have integration tests on the real database engine (Testcontainers), not H2, when queries are engine-specific.
- Locking and idempotency code has a test that runs concurrent calls.
- Tests assert outcomes, not mock interactions.
