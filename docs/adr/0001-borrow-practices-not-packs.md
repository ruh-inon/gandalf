# 0001. Borrow practices, not skill packs

- Status: Accepted. The size figures under Consequences no longer hold: the skills were past 6,000 words by the time 0.2.0 reached main and total about 9,600 at 0.8.0, and 18 descriptions load in every session. Tests hold each skill and description to the limits in [CLAUDE.md](../../CLAUDE.md) rule 1; nothing limits the total. The rest stands.
- Date: 2026-11-29
- Links: [CHANGELOG 0.2.0](../../CHANGELOG.md#020---2026-11-29)

## Context

addyosmani/agent-skills (26 skills), mattpocock/skills (27) and cursor/plugins pstack (59) are all good, and all overlap with each other and with superpowers. Installing everything puts about 142 skills and 8,000 tokens of descriptions in every session, gives you four names for the same thing (`code-review`, `tdd`, `teach`, `test-driven-development`) and leaves several routers fighting over each task. Most of that ceremony costs more than it saves on a small change. Gandalf also has to run in Claude Code, Cursor and Codex now, not just Claude Code.

## Options considered

- Install one of the packs next to Gandalf: two routers, duplicate skills, roughly triple the always-on description load.
- Replace Gandalf with one of the packs: loses the docs/ contract, the review panel and the guard hooks the team already uses.
- Copy their skills into Gandalf: same bloat, plus a fork to maintain.

## Decision

We will keep Gandalf's shape (a lean router on top of superpowers) and adopt the engineering practices behind those packs, not the skills themselves: encode lessons as checks (`retro`), guard the quality floor (`weakened-check` rule and `floor-guard.js`), size review to blast radius, rank evidence, run a fresh-context adversarial pass on high-stakes changes, keep a Definition of Done separate from acceptance criteria, check official docs for new framework versions, and split user-invoked skills from model-invoked ones. One shared core runs in all three tools through thin adapters.

## Rejected for now (don't re-propose without an observed failure)

| Idea | From | Why not |
|---|---|---|
| The full agent-skills pack | Addy | Overlaps superpowers and adds a second router |
| Anti-rationalization tables in every skill | Addy | superpowers already has them for the build loop; would triple skill size |
| Behaviour evals (did the skill do its job well) | Addy | Add when a skill misbehaves in a real session. Routing evals were taken up in [ADR 0008](0008-routing-evals.md) |
| Frontend, web perf, a11y, DevTools skills | Addy | Per project: `npx skills add addyosmani/agent-skills --skill <name>` |
| Wayfinder, triage, setup wizard | Matt | Tied to an issue tracker; Gandalf keeps tickets in git |
| Glossary and domain-modeling skills | Matt | Candidate for DDD-heavy repos only |
| poteto-mode, the principle skills, model panels, formal verification | pstack | One person's high-autonomy style; three frontier models per review |
| Handoff, pause, session pickup | all three | This is the memory bank, designed separately |
| The gru-minion plugin, or a model-routing skill | DreamRunnerMoshi/gru_minion | Its CLI gives a cheap model an unsandboxed shell and sends code to OpenRouter vendors; its own data shows higher total cost in 2 of 3 model pairs; superpowers already picks a model per task. Its doctrine lives on in `delegate` |
| A stack pack per language (.NET, Kotlin Android, PHP, Go...) | Considered in ADR 0006 | ADR 0006: detect the code's architecture and use one stack-agnostic baseline instead. A pack still needs a stack the team ships and an owner (ADR 0003) |
| PR-side agents: auto-fix on push, policy-based auto-approval (Claude Ship, Nov 2026) | Anthropic | They run server-side against GitHub rules; a local plugin can't hold that gate. Approval stays with people. Use Claude Ship itself if a team wants it |
| A mockup or diagram skill, or a bundled diagram tool such as Archify (Dec 2026) | Flow-preview discussion | A flow preview is an offer inside `scope`, with a guide that loads only on a yes. Mermaid and one plain HTML file need no tool. A team that wants a diagram tool uses it as it is |

## Consequences

- Easier: Gandalf stays under 6,000 words and 16 always-on descriptions; one place to change a rule for all three tools.
- Harder: every new idea must clear the bar in `CLAUDE.md` (an observed failure) before it becomes a skill.
- We now must: keep the hook engine's three output formats tested, and keep all manifest versions in sync.
