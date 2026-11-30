---
name: qa-test-plan
description: Turn a spec into a QA test plan - test cases traced to acceptance criteria, edge and negative cases, non-functional checks, regression areas, test data and environments, and what to automate. Saves to memory-bank/qa/. Use when handing a feature to QA or planning testing.
phase: qa
---

# QA test plan

Output: `memory-bank/qa/<slug>-test-plan.md` from `test-plan-template.md` next to this file.

## Steps

1. **Read** the spec (ACs and NFRs), the design note, and the diff or ticket list so you know what changed.
2. **Write cases per AC.** IDs `TC-n`, each linked to its `AC-n`. Steps a tester can follow without reading code, plus the expected result.
3. **Add what specs forget:**
   - negative and boundary cases (empty, max length, invalid, duplicates, concurrent edits);
   - permissions: each role, plus a user who should be refused;
   - states: loading, empty, error, partial data, slow network, offline where relevant;
   - data: migrations on existing data, time zones, locales, decimal precision;
   - accessibility basics for UI changes.
4. **Non-functional checks** that apply: performance budget, security checks from the threat model, observability (does the failure show up in logs and alerts?).
5. **Regression areas:** what else touches the changed code, found by searching callers and shared modules.
6. **Test data and environments** needed, with no real customer data.
7. **Automation split:** which cases belong in unit, integration or end-to-end tests, and which stay manual exploratory.

## Rules

- Every AC has at least one case. List any AC that can't be tested as written; that's a spec bug.
- Keep it executable by someone new to the feature.

Next: QA runs it; bugs go to `gandalf:qa-fix`.
