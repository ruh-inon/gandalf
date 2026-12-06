---
name: tickets
description: Break an agreed spec or plan into tickets an engineer can pick up - vertical slices with context, acceptance criteria, pitfalls and "ask if" triggers, sized to the assignee's level. Saves each as a to-do in memory-bank/todo/. Use when work is handed to people rather than built by Claude.
phase: plan
---

# Tickets

Output: each ticket is a to-do item. Create it with `gandalf:memory`'s `new todo "<title>" --owner <who>`, then fill the file it prints from `ticket-template.md` next to this file: add the template's extra front matter lines below the ones `new` wrote, and its sections as the body. Plus an ordered list with dependencies in the reply, linking each file.

## Steps

1. **Read the source.** The spec (AC IDs), design note, ADRs and plan. Don't invent requirements; if something is missing, list it as an open question.
2. **Slice vertically.** Each ticket delivers something testable end to end. Aim for one to three days. Separate risky or unknown work into a short spike ticket with a timebox and a question to answer.
3. **Write each ticket for a person who wasn't in the room:**
   - Why this matters, in two lines, linked to the spec.
   - Scope and the ACs it satisfies (by ID). What is out of scope.
   - Where to start: files and modules, the pattern to follow in `memory-bank/standards.md`, a similar existing example.
   - Pitfalls: security, data, performance or migration traps.
   - Done when: tests named, docs updated, gates green.
   - "Ask before you...": decisions the engineer should escalate.
4. **Size the guidance to the level** if the user names one: `junior` gets more scaffolding and a suggested approach; `senior` gets the goal and constraints; `staff` gets the problem and the trade-offs to own.
5. **Order and dependencies.** Show which tickets can run in parallel and which block others.

## Rules

- Every AC in the spec is covered by at least one ticket; list any that aren't.
- No secrets, credentials or personal data in tickets.

Next: engineers build; `gandalf:code-review` on each PR; `gandalf:gap-check` when the set is done.
