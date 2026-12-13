---
name: security-review
description: Security analysis in two modes - threat-model a design or new data flow (STRIDE, plus OWASP LLM and agent risks for AI features), or audit code (a diff, module or service) for authn/z, injection, secrets, data exposure, crypto and supply-chain issues with verified findings. Use before shipping anything that touches trust boundaries.
phase: review
---

# Security review

Pick the mode from the request: **threat-model** for a design or a new flow, **audit** for code. Read `memory-bank/standards.md` for the project's security rules first.

## Threat-model mode

1. Draw the flow in text: actors, entry points, components, data stores, trust boundaries, and the sensitive data that crosses them.
2. Walk STRIDE per boundary: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.
   **An AI feature** (a model call, retrieval, a tool-calling agent) adds its own threats; walk the OWASP Top 10 for LLM Applications (2026) and, for agents, the OWASP Top 10 for Agentic Applications: prompt injection from users, documents, web pages, images or tool output; sensitive data and hidden instructions leaking in answers; excessive agency (tools that act without a person's yes, wider permissions than the task needs); model output used unchecked (in SQL, a shell, HTML); poisoned data or memory; unbounded cost; confident wrong answers where they matter.
3. For each real threat give likelihood, impact, and the mitigation (prefer a control that is enforced, such as a type, middleware or DB role, over a convention).
4. Output a short table and the mitigations that must land before release. Add them to the spec's non-functional requirements or as tickets.

## Audit mode

1. **Scope.** For a diff: `git diff <base>...HEAD`. For a module or service: map its entry points first.
2. **Dispatch** the security reviewer in a fresh-context subagent (the `gandalf:security-reviewer` agent; in Codex, brief a subagent with `../../agents/security-reviewer.md`) with the scope and the file list. For a large scope, split by area and run them in parallel.
3. **Check at least:**
   - Authentication and authorization on every entry point. Authz checked server-side, per object (IDOR).
   - Input handling: injection (SQL, command, template, path), deserialization, SSRF, file upload.
   - Secrets: none in code, logs, URLs, errors, fixtures or images. Rotation possible.
   - Data exposure: PII in logs, over-broad API responses, missing encryption in transit or at rest.
   - Crypto: no home-made crypto, safe defaults, constant-time comparison for secrets.
   - Dependencies and supply chain: new or unpinned dependencies, risky install scripts, CI permissions.
   - Abuse: rate limits, resource exhaustion, unbounded queries.
   - AI features: untrusted text reaching a prompt, model output treated as trusted, tools an agent can call without a person's yes, token and cost limits.
4. **Verify every finding** before reporting and rank its evidence: file:line < walked the path < ran it < reproduced it. Each must read "this input -> this wrong outcome" with file:line at least. Drop anything weaker.
5. **Report** by severity (Critical, High, Medium, Low), each with a concrete fix, and the level each maps to in `../code-review/severity.md` (Critical and High block a merge). Say what you did not cover.

## Rules

- Never exploit against shared or production systems. Reason from code and local tests.
- Never print real secrets you find; name the file and line and recommend rotation.

Next: fix Critical and High findings, then re-run on the fix. `gandalf:deploy-check` before release.
