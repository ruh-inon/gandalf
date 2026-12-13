# Review modes

`code-review` picks a mode from the risk tier. Say which one ran in the verdict.

## Light (low tier, or a small standard change)

The diff touches 2 files or fewer, under 50 changed lines, and nothing in auth, payments, data access, migrations, config or CI. Review every axis yourself in one pass, and verify the findings yourself. Reviewers: CI is enough for docs and comments only; otherwise one person.

## Full panel (standard tier)

The four reviewers in parallel, plus the stack pack when its files change, and the fresh verifier, as `SKILL.md` lays out. Reviewers: one person.

## Full panel plus the high-stakes round (high tier)

For auth, payments, secrets, migrations, data deletes, infrastructure, CI, and anything costly to reverse:

1. **Try to break it.** One more fresh-context subagent gets only the diff and the spec, and is told to prove the change unsafe. Stop after two rounds or once it finds nothing new. With the user's OK, also run it through another vendor's model.
2. **Test the tests.** Where the project has a mutation tester (PIT for Java, Stryker for JavaScript, TypeScript and C#, mutmut for Python, cargo-mutants for Rust, Infection for PHP, or what its standards name), run it on the changed files only and report the mutants that survived in changed lines. A surviving mutant is a test gap, so it goes under Gaps. Where there's no mutation tester, say so and don't install one without a yes; the test reviewer's read stands in.
3. **Name the approvers.** Two people, with the `CODEOWNERS` entries for the changed paths among them, and anyone the project's rules add for this kind of change. Gandalf never approves, so a high-tier PR always waits for people.

## Coaching (a teammate's PR)

Same findings, but separate **blocking** from **teachable**, and explain the why behind each teachable point, linking the standard or an example. Ask where the intent is unclear. Match depth to their level. Draft the comments; post them only if the user asks.
