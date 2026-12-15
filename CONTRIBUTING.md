# Contributing to Gandalf

Thanks for helping. Gandalf stays useful by staying small, so the most valuable contributions are often fixes, sharper wording and real-world reports, not new skills.

## Ways to help

- **Report a bug.** A hook that blocks something it shouldn't (or misses something it should), a skill that misfires, an install step that doesn't work. Use the bug report template.
- **Try it in Cursor or Codex** and tell us what breaks. Claude Code gets the most use; the other two adapters need more eyes.
- **Fix docs.** If the README or [GUIDE.md](GUIDE.md) confused you, a PR that fixes it is very welcome.
- **Propose a skill or rule.** Read the bar below first.

Found a security issue? Don't open an issue. See [SECURITY.md](SECURITY.md).

## The bar for new skills

A new skill needs an **observed failure from a real session**: what the agent did wrong, and why an existing skill, a rule line or a hook doesn't fix it. Fix things at the highest level that works: a hook or check first, then a line in an existing skill, and only then a new skill.

A new skill also needs a routing case in `evals/`: a prompt a user would really type, and a grader that checks the skill loaded (copy one of the cases there). A test fails if a skill has none.

Before proposing one, check the rejected list in [ADR 0001](docs/adr/0001-borrow-practices-not-packs.md). Open an issue with the skill proposal template before writing code, so we can agree on the fix level first.

## Set up

You need Node 18 or newer and git. There are no dependencies to install.

```bash
git clone https://github.com/ruh-inon/gandalf.git
cd gandalf
npm run check    # regenerated files are current + all tests pass
```

Try your working copy in a real tool:

```bash
claude --plugin-dir .                                                      # Claude Code
ln -s "$PWD" ~/.cursor/plugins/local/gandalf                               # Cursor, then Developer: Reload Window
codex plugin marketplace add "$PWD"                                        # Codex, then install from /plugins and trust with /hooks
```

## Rules that keep Gandalf lean

[CLAUDE.md](CLAUDE.md) is the full list (it's also what your coding agent reads in this repo). The ones people trip on most:

- **Word limits.** A skill is under 700 words (aim for 500), a description under 350 characters, an agent under 400 words. Tests enforce the skill and description limits.
- **Don't duplicate superpowers.** If [obra/superpowers](https://github.com/obra/superpowers) covers it, point to `superpowers:<skill>`. It's pinned to one release in both marketplace files; to move the pin, read its release notes and change `ref` and `sha` together.
- **Project-agnostic and tool-neutral.** No project names or paths. The core holds no stack rules; stack-specific standards go in a stack pack, only for a stack the team ships, with an owner and tests (see [ADR 0003](docs/adr/0003-stack-packs.md) and "Adding a stack pack" in [CLAUDE.md](CLAUDE.md)). No tool-specific variables or tool names in skill text.
- **Hooks fail open, stay fast and never touch the network.** Every hook rule has a test for each tool format. A new rule that asks or blocks ships as a warning for one minor version first. A command goes on the lists in `hooks/scripts/shell-text.js` (text the shell rules skip) only if it never runs what it is given, with a test both ways.
- **Plain wording.** No shouted emphasis in skills, agents or rules; a test checks. A rule that can't bend goes in a hook or the deny list, not in stronger words.
- **Generated files.** Never edit `SKILLS.md` or `rules/gandalf.mdc` by hand. Edit the skill or `hooks/rules.md`, then run `npm run index`.

## Making a change

1. Branch from `main`. Keep one concern per PR.
2. Write the test first when you touch a hook or script (`tests/*.test.js`, plain `node --test`).
3. Use [Conventional Commits](https://www.conventionalcommits.org/): `feat(skill/<name>): ...`, `fix(hooks): ...`, `docs: ...`.
4. Add a line to [CHANGELOG.md](CHANGELOG.md). If the change needs a version bump, bump all five manifests and `package.json` together (a test checks they match): new skill, agent or hook rule is minor; wording fix is patch; rename or removal is major. If the change touches a file `setup-project` copies into repos (`agents-md-block.md`, `standards-template.md`, `project-settings.json`, `project-permissions.json`), add a `### Per-repo refresh` section to the entry.
5. Run `npm run check` until it's green, then open the PR and fill in the template.
6. For a release, after you change a skill's `description`, and whenever the default model changes, run the routing evals: Actions > evals > Run workflow (it needs the `ANTHROPIC_API_KEY` secret and costs a few dollars), or locally `claude plugin eval . --tag routing --ablation none --runs 1` for a quick look. A case passes when its skill loads in two of three runs.
7. For a release, and whenever the default model changes, run `/doctor prompt-audit` in Claude Code from this repo (`claude --plugin-dir .`). It reports dated wording, dead paths and contradictions in the skills, agents and rules, and only proposes a diff. Fix what holds up in the same release.
8. To release, tag the merged commit on `main` as `vX.Y.Z`, then move `stable` to that tag with the command in the README's [maintainer note](README.md#updating). Installs and team repos follow `stable`, so nothing reaches them before that push. The tag push publishes the GitHub release from its CHANGELOG entry, and the `stable` push marks it Latest; check the release workflow went green.

Running `floor-guard.js` on this repo flags its own patterns and test fixtures. That's expected; there's no ignore marker on purpose.

## AI-assisted contributions

Welcome, and fitting for this repo. You're still the author: read the whole diff, run the checks yourself, and say in the PR which tool helped.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE), the same as the rest of Gandalf.

Everyone taking part follows our [Code of Conduct](CODE_OF_CONDUCT.md).
