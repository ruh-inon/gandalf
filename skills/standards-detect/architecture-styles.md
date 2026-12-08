# Architecture styles

Read by `standards-detect`, `standards-check`, `code-review` and its reviewers. Each style is legitimate when it fits the codebase. Hold code to the style it already uses, never to another one. A project's own `memory-bank/standards.md`, ADRs and architecture tests win over anything here.

For each style: how to recognise it, the rules worth writing down, the drift worth flagging, and the check that keeps it true. Suggest only the rules the code already keeps; a rule it doesn't keep yet is `(suggested - confirm)`.

## Small or flat

**Signals:** a few dozen files, no layer folders, often a CLI, script, lambda or small library.

**Rules:** keep I/O (files, network, env, clock) at the edges, in `main` or a thin wrapper, and the logic in plain functions that are easy to test. One module per job. Split into layers only when a second entry point or a second team needs it.

**Drift:** business logic mixed into argument parsing or HTTP glue; global mutable state; a file past a few hundred lines doing several jobs.

**Don't:** suggest layers, ports or folders it doesn't need. Microsoft's .NET guide: "If you can't deliver independent feature slices of the application, separating it only adds complexity."

## MVC

**Signals:** `controllers/`, `models/`, `views/` or templates; Rails, Laravel, Django (models, views as controllers, templates), ASP.NET MVC, Spring MVC with templates, Symfony, Phoenix.

**Rules:**
- Controllers stay thin: parse and validate input, authorise, call one model or service method, pick the response or view. No queries or business rules in them.
- Business rules live where the project already puts them: in models (fat models) or in service classes. Pick the one in use and say so; don't mix both for the same kind of rule.
- Validation uses the framework's own place for it: form requests (Laravel), strong params plus model validations (Rails), forms or serializers (Django), model binding with validation attributes (ASP.NET), `@Valid` DTOs (Spring).
- Views render; they don't query. Load what a view needs in the controller with eager loading, so a list doesn't run one query per row.
- Follow the framework's naming and folder conventions; convention over configuration is the point of the framework.

**Drift:** fat controllers; queries in views or templates; the same rule in a controller and a model; mass assignment without an allow-list; callbacks with side effects nobody can find.

## Layered (N-tier)

**Signals:** `controller/` (or handlers, api, web), `service/` (or use cases), `repository/` (or dao, store); imports point down. Typical in Spring Boot, ASP.NET Core N-layer, Go `internal/handler|service|store`, NestJS, Express.

**Rules:**
- Dependencies go one way: controller -> service -> repository. A lower layer never imports a higher one.
- Say whether a controller may call a repository directly for plain reads. Most projects say no; if the code says yes, record it.
- The web layer maps requests to calls and results to responses. HTTP types (request, context, status codes) stop at the controller; services take and return plain types or DTOs.
- ORM entities don't leak into API responses: map to response DTOs at the edge.
- Transactions sit on the service method that owns the unit of work, not on controllers or repositories.
- Repositories hold data access only, no business decisions.

**Drift:** a service importing a web type; a repository calling a service; business rules in controllers or SQL; one "god service" every feature touches; entities returned as JSON.

## Ports and adapters (hexagonal, clean, onion)

The same idea under four names: business rules at the centre, everything else plugged in through interfaces the centre owns.

**Signals:** `domain/`, `application/` or `usecases/`, `ports/`, `adapters/` or `infrastructure/`; in .NET, `*.Domain`, `*.Application`, `*.Infrastructure`, `*.Api` projects; imports point inward and the domain imports no framework.

**Rules:**
- The domain imports no framework, ORM, HTTP or messaging types (the project may allow a few, such as validation annotations; record which).
- Dependencies point inward: adapters -> application -> domain. The inner layers never import an adapter.
- Ports are interfaces in domain terms, owned by the inside. Adapters implement them and map at the edge.
- Use cases (application services) orchestrate one business action each, and own the transaction.
- Inbound adapters (controllers, listeners, schedulers) map and delegate; outbound adapters (persistence, clients) hold no business rules.
- Don't add a port where there is one implementation and no test seam needed, unless the project does it on principle.

**Drift:** a framework import in the domain; persistence entities used as the domain model when the project chose separate ones; business rules in adapters; adapters calling each other; a use case calling another use case's adapter directly.

Java and Spring Boot specifics: the `java-spring-hexagonal-review` pack.

## MVVM and UI layers

**Signals:** `*ViewModel`, `ui/` with screens, `data/` with repositories, optional `domain/` with use cases; Android, iOS (SwiftUI), .NET MAUI, WPF, Flutter, React Native.

**Rules** (Android's guide, which other platforms mirror):
- UI -> (optional domain) -> data. The data layer never imports the UI.
- Screens render state and send events; they don't fetch or decide.
- A view model exposes one immutable UI state stream and takes actions as method calls (unidirectional data flow). It holds no platform UI types (no `Context`, `Activity`, `Resources`), so it tests without a device.
- Repositories are the single source of truth for each kind of data, even with one data source; UI code never calls a data source directly.
- The domain layer is optional: add use cases only to share logic between view models or to slim a heavy one. Don't suggest it for an app that doesn't need it.
- Long work runs off the main thread with structured concurrency, cancelled with the screen's lifecycle.

**Drift:** network or database calls from a screen; mutable state exposed from a view model; a view model holding a context or view; two sources of truth for the same data.

## Feature modules and vertical slices

**Signals:** top-level folders named after business features (`orders/`, `billing/`, `features/x/`), each holding its own controller, service and data access, or its own components, hooks and API client. Often layered inside each feature.

**Rules:**
- A feature owns its code end to end. Other features use its public entry point (an exported API, facade or index file), never its internals.
- No import cycles between features. Shared code goes in a small `shared/` or `common/` that imports no feature.
- Prefer a little duplication between slices to a premature shared abstraction.
- Inside a feature, follow the style the rest of the codebase uses (layers, MVVM, components).

**Drift:** reaching into another feature's internals or tables; `shared/` growing into a second app; a feature that can't be deleted without touching five others.

## Modular monolith

**Signals:** one deployable with modules a tool enforces (Spring Modulith, Packwerk, Nx module boundaries, eslint-plugin-boundaries, Sheriff, .NET project references), or modules with their own schema and public API.

**Rules:** modules talk through public APIs or events, never through each other's tables or internals; each module owns its data; cross-module calls are explicit and few; the enforcement tool's config is the source of truth.

**Drift:** a join across modules' tables; a new dependency that bypasses the public API; loosening the boundary config to make a build pass.

## Component UI

**Signals:** React, Vue, Angular or Svelte with `components/`, `hooks/` or composables, `pages/` or routes, a state store, often `features/`.

**Rules:**
- Components render and handle events. Data fetching lives in hooks, composables, services or loaders, not inline in deep components.
- One source of truth per piece of state: server state in a query cache, UI state local, shared app state in the store.
- Imports go one way: shared components and utilities -> features -> app and routes. Features don't import each other's internals.
- Props are typed; components stay small and focused; side effects are explicit and cleaned up.
- Accessible by default: semantic elements, labels, keyboard use.

**Drift:** fetch calls scattered in components; prop drilling through many levels; duplicated server state in the store; giant components mixing data, layout and logic.

## Overlays (combine with any style)

- **DDD building blocks** (aggregates, value objects, domain events): invariants are enforced inside the aggregate; one aggregate changes per transaction; aggregates reference each other by ID; value objects are immutable and compared by value; the domain's words match the business's.
- **CQRS** (separate commands and queries): commands change state and return little; queries never change state; read models can be shaped for the screen.
- **Events and messaging** (listeners, consumers): consumers are idempotent; events are versioned and backwards compatible; an event that must not be lost is written in the same transaction as the change (outbox).

## Mixed or moving between styles

A codebase halfway through a move is normal. Record a style per module (`Style: layered in legacy/, hexagonal in billing/`). New code in a module follows that module's style, unless an ADR says new modules use the target style. Don't flag the old module for not being the new style; flag only new drift in either.

## Checks that keep a style true

An architecture rule that matters becomes a test the build runs (a fitness function). Suggest the one the ecosystem already uses:

| Ecosystem | Architecture tests and dependency rules |
|---|---|
| Java | ArchUnit, Spring Modulith, jMolecules |
| Kotlin and Android | Konsist, ArchUnit, Gradle module dependencies |
| .NET | NetArchTest, ArchUnitNET, project references |
| PHP | Deptrac, PHPArkitect |
| Go | go-arch-lint, depguard (golangci-lint), `internal/` packages |
| Python | import-linter |
| JavaScript and TypeScript | dependency-cruiser, eslint-plugin-boundaries, Nx module boundaries, Sheriff |
| Ruby | Packwerk |
