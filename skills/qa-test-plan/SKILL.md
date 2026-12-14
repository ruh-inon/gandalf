---
name: qa-test-plan
description: Turn a spec into a QA test plan - risk-ranked test cases traced to acceptance criteria, edge and negative cases, entry and exit criteria, non-functional checks, regression areas, exploratory charters, and what to automate. Saves to memory-bank/qa/. Use when handing a feature to QA or planning testing.
phase: qa
---

# QA test plan

Output: `memory-bank/qa/<slug>-test-plan.md` from `test-plan-template.md` next to this file.

## Steps

1. **Read** the spec (ACs and NFRs), the design note, and the diff or ticket list so you know what changed. Set **entry criteria** (what must be true before testing starts: a build deployed, data loaded, blockers closed) and **exit criteria** (when it's done: every high-risk case passed, no open S1 or S2, known issues accepted by the PO).
2. **Write cases per AC.** IDs `TC-n`, each linked to its `AC-n`. Steps a tester can follow without reading code, plus the expected result. Give each a **risk**, high, medium or low (how likely it breaks times how much it hurts), and order the run by it, so the riskiest cases run first when time is short.
3. **Add what specs forget:**
   - negative and boundary cases (empty, max length, invalid, duplicates, concurrent edits);
   - permissions: each role, plus a user who should be refused;
   - states: loading, empty, error, partial data, slow network, offline where relevant;
   - data: migrations on existing data, time zones, locales, decimal precision;
   - accessibility basics for UI changes.
4. **Non-functional checks** that apply: performance budget, security checks from the threat model, observability (does the failure show up in logs and alerts?).
5. **Regression areas:** what else touches the changed code, found by searching callers and shared modules.
6. **Test data and environments** needed, with no real customer data.
7. **Automation split:** which cases belong in unit, integration or end-to-end tests, and which stay manual.
8. **Exploratory charters** for what scripted cases miss: "Explore <area> with <resources> to discover <risk>", each time-boxed (60 to 90 minutes), with notes on what was found. When the spec's `preview:` line says approved, one charter walks the build through that preview path by path and lists every difference; the spec decides which side is right.

## Rules

- Every AC has at least one case. List any AC that can't be tested as written; that's a spec bug.
- Keep it executable by someone new to the feature.

Next: QA runs it; bugs go to `gandalf:qa-fix`.
