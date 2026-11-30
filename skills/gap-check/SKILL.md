---
name: gap-check
description: Find implementation gaps between a spec and the code - trace every acceptance criterion and non-functional requirement to code and tests, and flag what is missing, partial, untested or built beyond scope. Use before calling a feature done, at the end of a ticket set, or before QA handoff.
phase: review
---

# Gap check

Output: a traceability table in the reply. Save it to `memory-bank/qa/<slug>-gap-check.md` if the user wants it kept.

## Steps

1. **Load the contract.** The spec's ACs (`AC-n`) and non-functional requirements, plus any ADR consequences ("we now must...").
2. **Trace each item.** For each AC or NFR, find:
   - the code that implements it (file:line);
   - the test that proves it (test name), and whether that test would fail if the behaviour broke;
   - for NFRs, the evidence: a benchmark, config, alert, migration or doc.
   Use subagents in parallel for large specs, one per group of ACs.
3. **Classify each:** `Done` (code + meaningful test), `Untested` (code, no proof), `Partial` (some paths missing, e.g. error or empty states), `Missing`, or `Diverged` (built differently from the spec).
4. **Look the other way:** behaviour in the diff that no AC asks for (scope creep, hidden features, debug endpoints left in).
5. **Report:**

| ID | Requirement | Status | Code | Test | Note |
|---|---|---|---|---|---|

   Then a short list of what must happen before "done", and spec questions to take back to PM or PO.

## Rules

- A test that only runs the code without asserting the behaviour doesn't count as proof.
- "Diverged" isn't automatically wrong: say whether the spec or the code should change, and who decides.

Next: fix gaps (`superpowers:test-driven-development`), then `gandalf:qa-test-plan` for QA.
