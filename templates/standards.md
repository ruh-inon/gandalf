# Engineering standards

The rules Gandalf's review and standards-check skills hold this repo to. Keep it short and specific to this codebase; don't repeat what linters enforce. Mark guesses `(inferred - confirm)`.

## Stack
- Languages and versions:
- Frameworks:
- Build and gates: `<build>`, `<test>`, `<lint>`

## Architecture
- Module boundaries and allowed dependency direction:
- Where business logic lives (and where it must not):
- Patterns in use (e.g. hexagonal ports/adapters, CQRS, repository):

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
