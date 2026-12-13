---
name: qa-fix
description: Fix a bug reported by QA or production end to end - triage severity, reproduce, find the root cause, write a failing test, fix, verify, write the note back to QA, and a blameless postmortem after an S1, S2 or rollback. Use when given a bug report, failing QA case or production defect.
phase: qa
---

# QA fix

## Steps

1. **Triage.** Restate the report: expected vs actual, environment, build, steps, affected users. Set severity (S1 data loss or security, S2 major feature broken, S3 workaround exists, S4 cosmetic); `../code-review/severity.md` maps it to the review levels, so S1 and S2 block a release. For S1 in production, say so at once and suggest containment (feature flag, rollback) before the fix.
2. **Check it's a bug.** Compare against the spec's ACs. If the spec is silent or the report contradicts it, flag it for PM or PO instead of "fixing" product behaviour.
3. **Reproduce** locally or in a test. If it won't reproduce, list what's missing (data, config, version) and ask QA for exactly that.
4. **Root cause** with `superpowers:systematic-debugging`. No fix before the cause is understood; say why the bug escaped (missing test, wrong assumption, environment difference).
5. **Failing test first** that captures the bug at the highest sensible level (`superpowers:test-driven-development`).
6. **Fix** the cause, not the symptom. Keep the change minimal. Search for the same pattern elsewhere and list other instances.
7. **Verify** with `superpowers:verification-before-completion`: the new test, the suite, and the original repro steps.
8. **Write the QA note:** root cause in one paragraph, what changed, retest steps, regression areas to re-check, and the build or PR that contains the fix. Save it as `memory-bank/qa/YYYY-MM-DD-<slug>.md` and track the fix as a patch item that links it (`gandalf:memory`'s `new patch`). Other instances you found become their own patches.

9. **Postmortem** after an S1 or S2 in production, or any rollback: a blameless write-up in `memory-bank/postmortems/YYYY-MM-DD-<slug>.md` from `postmortem-template.md` next to this file, linked from the patch item. Every action item names the check that would have caught it (a test, an alert, a gate, a guard rule) and becomes a patch with an owner. Draft it and let the team review it; it describes what the system allowed, never who slipped.

## Rules

- Never weaken or delete a test to make a fix pass.
- If the fix touches data already written incorrectly, plan a data repair and get approval before running it.

Next: `gandalf:code-review` on the fix, then QA retest.
