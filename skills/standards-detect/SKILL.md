---
name: standards-detect
description: Read a codebase before setting its standards - detect its real architecture (MVC, layered, hexagonal, MVVM, feature modules...) and the rules it already has, then draft memory-bank/standards.md to match, saved only on a yes. Use when setting up a repo, when standards.md is missing or stale, or before holding code to a style.
phase: start
---

# Detect a codebase's standards

Goal: standards that describe how this codebase already works, plus the few gaps worth closing. Never a style it doesn't use.

## 1. Gather evidence

From the repo root, run `node <this skill's folder>/standards-detect.js` (`standards-detect.js` sits next to this file; add `--json` for detail). It's read-only. Per unit (each app, package or solution in the repo) it prints languages, frameworks, the likely architecture style with its evidence and confidence, whether hexagonal rules apply, and the standards the repo already has: docs, agent rule files, ADRs, lint config, architecture tests, CI. Exit 2 means it couldn't run: say so and map the tree yourself.

## 2. Confirm by reading code

Folder names lie. Per unit, read 3-5 files from each layer the report names, plus one path from an entry point down to storage, and note:

- Which way imports really point, and what the core imports (framework, ORM, HTTP types?).
- Where business rules live: controllers, models, services, use cases, view models.
- How errors, validation, transactions, config, logging and tests are actually done: the usual pattern, and how often it's broken.
- With two styles in one unit: nested (layers inside features, a hexagonal app's web adapter) or in different modules (a legacy package next to a new one)? Different modules get a style each.

Then read the standards it found: `memory-bank/standards.md`, `AGENTS.md`, `CONTRIBUTING.md`, agent rule files, ADRs, lint and architecture-test config. Note where they and the code disagree.

## 3. Draft

Start from `../setup-project/standards-template.md` and fill it with:

- **What the code does:** the `Style:` line (a style from `architecture-styles.md` next to this file, per module when mixed), dependency direction, where logic lives, patterns in use. Write each as the rule the code already keeps, with a file as the example. Take the style's rules from `architecture-styles.md`, only those the code keeps.
- **What already enforces it:** link the docs, lint and architecture tests; don't copy them.
- **Gaps:** compare with `best-practices.md` next to this file. Where the code has no consistent answer (errors, validation, logging, tests...), suggest the baseline rule in this stack's own idiom (the framework's built-in way), marked `(suggested - confirm)`. At most five, highest risk first.
- **Baseline exceptions:** what the code does differently on purpose and consistently, with the reason, so reviews stop flagging it.

Mark guesses `(inferred - confirm)`. Leave out what lint enforces. Keep it under 150 lines.

Never suggest another architecture as a standard. Moving styles is `gandalf:design` plus an ADR, the user's call, module by module.

## 4. Ask, then save

Show this card filled in, then the draft (for an existing file, only the lines you'd add or change):

> I read the code. Here's how it's built today:
> - Architecture: <style, confidence> (e.g. "layered: controller -> service -> repository")
> - Already enforced by: <lint, architecture tests, docs> or "nothing yet"
> - Worth a rule: <top 1-3 gaps>
> - Differs from your standards.md: <one line, only if the file exists>
>
> I recommend saving this as `memory-bank/standards.md`, so reviews hold new code to your style, not a generic one. Reply **save**, **change <what>**, or **not now**.

Save only on a clear yes. Never overwrite: merge into an existing file and show the diff. No `memory-bank/`: offer `gandalf:setup-project` once; if they decline, leave the draft in the chat. After saving, list the `(suggested - confirm)` items still open.

## Rules

- Read-only until the user says yes. The script never writes.
- What the code does consistently is the standard. One-off deviations are drift for `gandalf:standards-check`, not rules.
- Precedence everywhere: the project's own rules > a stack pack > the style's rules > the baseline > consistency with surrounding code.

Next: `gandalf:standards-check` for drift against the saved standards, or `gandalf:workflow`.
