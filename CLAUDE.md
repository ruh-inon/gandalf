# CLAUDE.md - gandalf

This repo is a Claude Code plugin (skills, agents, hooks). Each template lives in the skill folder that uses it. No application code. Many project repos consume it, so names must be plain and obvious to any reader or model.

## What must stay true

1. **Lean.** A skill is under 700 words (aim for 500), a description under 350 characters, an agent under 400 words. Descriptions load in every session; write them as "what it does + when to use it".
2. **Don't duplicate superpowers.** If superpowers covers it, reference `superpowers:<skill>` instead of writing our own.
3. **Project-agnostic.** No project names, stacks or paths baked in. Project specifics live in each project's `docs/standards.md` and `CLAUDE.md`.
4. **Plain names.** kebab-case, verb or noun that says what it does (`code-review`, `gap-check`). Folder name equals `name:`. Every skill has a `phase:`.
5. **Hooks fail open and stay fast.** Any error exits 0; no network; every rule has a test in `tests/hooks.test.js`.
6. **Tool-neutral skill text.** Never write `${CLAUDE_PLUGIN_ROOT}` or a tool-specific tool name in a skill. Refer to files "next to this file" and to reviewers as fresh-context subagents, with the Codex fallback (`../../agents/<name>.md` as the brief).
7. **SKILLS.md is generated.** Never edit it by hand; run `npm run index`.
8. **Versioned.** `plugin.json`, `marketplace.json` and `package.json` carry the same version, with a `CHANGELOG.md` entry. New skill/agent/hook rule = minor; wording fix = patch; rename or removal = major.

## Commands

```bash
npm run index    # regenerate SKILLS.md
npm test         # structure + hook tests
npm run check    # both, as CI runs them
claude --plugin-dir .   # try the working copy
```

## Adding a skill

**The bar:** a new skill needs an observed failure from a real session (what went wrong, and why an existing skill, a rule line or a hook doesn't fix it). Fix it at the highest level that works: a hook or check, then a line in an existing skill, then a new skill. Check the rejected list in `docs/adr/0001-borrow-practices-not-packs.md` first; if you reject a new idea, add it there.

1. `skills/<name>/SKILL.md` with `name`, `description`, `phase` frontmatter.
2. End it with a `Next:` line naming the following skill.
3. Add it to the table in `skills/workflow/SKILL.md` and `README.md`.
4. `npm run check`, then commit `feat(skill/<name>): ...`.
