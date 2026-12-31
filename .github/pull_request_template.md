## What and why

<!-- One concern per PR. Link the issue for a new skill or rule. -->

## Change type

- [ ] Fix or wording (patch)
- [ ] New skill, agent or hook rule (minor)
- [ ] Rename or removal (major)
- [ ] Docs, CI or repo only (no version bump)

## Checklist

- [ ] `npm run check` passes
- [ ] `CHANGELOG.md` has a line for this
- [ ] Version bumped in all five manifests and `package.json`, if the change type needs it
- [ ] `SKILLS.md` and `rules/gandalf.mdc` regenerated with `npm run index`, not edited by hand
- [ ] A new hook rule has a test for each tool format, and ships as a warning first
- [ ] No project names, private paths or secrets added; stack rules only in a stack pack with an owner and tests
- [ ] A new skill is in the workflow table, the README table and skill count, and `GUIDE.md`, with a routing case in `evals/` if the model can load it
