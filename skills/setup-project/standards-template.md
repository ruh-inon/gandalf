# Engineering standards

The rules Gandalf's review and standards-check skills hold this repo to. They describe how this codebase is built today, not an ideal from elsewhere. Keep it short and specific; don't repeat what linters enforce. Mark guesses `(inferred - confirm)` and proposed new rules `(suggested - confirm)`.

## Stack
- Languages and versions:
- Frameworks:
- Build and gates: `<build>`, `<test>`, `<lint>`

## Architecture
- Style (what the code does today; per module if mixed): <!-- small, MVC, layered, ports and adapters (hexagonal/clean/onion), MVVM, feature modules, modular monolith or component UI -->
- Module boundaries and allowed dependency direction:
- Where business logic lives (and where it must not):
- Patterns in use (e.g. repository, CQRS, DDD aggregates, events):
- Enforced by (architecture tests, lint rules):

## Code
- Error handling:
- Validation (where and how):
- Transactions and remote calls:
- Config and secrets:
- Logging, metrics, tracing:
- Naming:

## APIs and data
- API style and versioning:
- Migrations (forward-only? expand/contract?):
- Money, time and precision rules:

## Testing
- Levels and what each covers:
- Naming and structure:
- Coverage expectations for critical paths:

## Security
- AuthN/AuthZ approach:
- Data classification and PII handling:
- Dependency policy:

## Baseline exceptions
Reviews also apply Gandalf's stack-agnostic baseline (clean code, errors, security, tests, observability). List only what this repo does differently on purpose, with the reason, so reviews stop flagging it.
-

## Definition of Done
The same list for every change; acceptance criteria live in the spec. Trim it to what this team means by done.
- [ ] Gates green: `<build>`, `<test>`, `<lint>`; floor guard clean or each finding justified
- [ ] Tests cover the new behaviour and its failure paths
- [ ] Reviewed; blocking findings fixed
- [ ] Errors handled and logged with context; no secrets in code, logs or fixtures
- [ ] Docs updated where behaviour changed (spec, ADR, runbook, API docs)
- [ ] Observable in production (logs or metrics show it working)
- [ ] Backwards compatible, or the migration and rollback are written
