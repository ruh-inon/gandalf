'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PHASES = ['start', 'shape', 'design', 'plan', 'build', 'review', 'qa', 'ship', 'communicate', 'learn'];

function fm(file) {
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  assert.ok(m, `${file}: missing frontmatter`);
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2];
  }
  return out;
}
const words = (f) => fs.readFileSync(f, 'utf8').split(/\s+/).filter(Boolean).length;

const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f)));

test('every manifest carries the same version', () => {
  const version = json('package.json').version;
  const found = {
    '.claude-plugin/plugin.json': json('.claude-plugin/plugin.json').version,
    '.claude-plugin/marketplace.json': json('.claude-plugin/marketplace.json').plugins.find((p) => p.name === 'gandalf').version,
    '.cursor-plugin/plugin.json': json('.cursor-plugin/plugin.json').version,
    '.codex-plugin/plugin.json': json('.codex-plugin/plugin.json').version,
    '.agents/plugins/marketplace.json': json('.agents/plugins/marketplace.json').plugins.find((p) => p.name === 'gandalf').version,
  };
  for (const [file, v] of Object.entries(found)) assert.strictEqual(v, version, `${file} has ${v}, package.json has ${version}`);
});

test('SECURITY.md supports the minor line package.json is on', () => {
  // Only the latest minor gets security fixes, so the table has to move with every minor bump.
  const [major, minor] = json('package.json').version.split('.');
  const policy = fs.readFileSync(path.join(ROOT, 'SECURITY.md'), 'utf8');
  const row = (cells) => new RegExp(`^\\| ${cells.join(' \\| ')} \\|$`, 'm');
  assert.match(policy, row([`${major}\\.${minor}\\.x`, 'Yes']), `SECURITY.md: the supported row should read "| ${major}.${minor}.x | Yes |"`);
  assert.match(policy, row([`< ${major}\\.${minor}`, 'No']), `SECURITY.md: the unsupported row should read "| < ${major}.${minor} | No |"`);
});

test('installing Gandalf pulls in superpowers', () => {
  const market = json('.claude-plugin/marketplace.json').plugins;
  const deps = json('.claude-plugin/plugin.json').dependencies;
  assert.ok(deps.includes('superpowers'), 'Claude Code installs superpowers only if plugin.json depends on it');
  assert.deepStrictEqual(market.find((p) => p.name === 'gandalf').dependencies, deps, 'plugin.json and the marketplace entry list the same dependencies');
  for (const d of deps) assert.ok(market.some((p) => p.name === d), `dependency ${d} has no entry in .claude-plugin/marketplace.json`);
  // Codex can't install dependencies, so its marketplace lists superpowers for a one-click install next to Gandalf.
  assert.ok(json('.agents/plugins/marketplace.json').plugins.some((p) => p.name === 'superpowers'), 'Codex marketplace lists superpowers');
});

test('superpowers is pinned to one reviewed commit in both marketplaces', () => {
  // Without a pin every install follows obra/superpowers' main branch, and its text is injected into each session.
  const files = ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json'];
  const [claude, codex] = files.map((f) => json(f).plugins.find((p) => p.name === 'superpowers').source);
  for (const [i, source] of [claude, codex].entries()) {
    assert.match(String(source.sha), /^[0-9a-f]{40}$/, `${files[i]}: "sha" is the full lowercase commit id`);
    assert.match(String(source.ref), /^v\d+\.\d+\.\d+$/, `${files[i]}: "ref" names the release tag that commit belongs to`);
  }
  assert.strictEqual(codex.sha, claude.sha, 'both marketplaces pin the same superpowers commit');
  assert.strictEqual(codex.ref, claude.ref, 'both marketplaces name the same superpowers tag');
});

test('team repos and the install commands follow the stable branch', () => {
  // main can hold merged work that isn't released yet. stable only moves to a tagged release.
  const source = json('skills/setup-project/project-settings.json').extraKnownMarketplaces.gandalf.source;
  assert.strictEqual(source.ref, 'stable', 'skills/setup-project/project-settings.json: the marketplace source sets "ref": "stable"');
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const installs = [...readme.matchAll(/(?:--marketplace|marketplace add) ruh-inon\/gandalf(@[\w./-]+)?/g)];
  assert.ok(installs.length >= 4, 'README.md has the Claude Code and Codex install commands');
  for (const [cmd, ref] of installs) assert.strictEqual(ref, '@stable', `README.md: "${cmd}" should end in @stable`);
  // A clone made before stable existed has never heard of the branch, so the switch has to fetch first.
  const cursorSwitch = readme.split('\n').find((line) => line.includes('switch stable'));
  assert.ok(cursorSwitch, 'README.md says how to move a Cursor local clone to stable');
  assert.match(cursorSwitch, /\bfetch\b.*\bswitch stable\b/, 'README.md: the Cursor switch runs `fetch` before `switch stable`');
});

test('Cursor and Codex manifests point at real paths inside the plugin', () => {
  const cursor = json('.cursor-plugin/plugin.json');
  const codex = json('.codex-plugin/plugin.json');
  const allowed = ['name', 'displayName', 'description', 'version', 'author', 'publisher', 'homepage', 'repository', 'license', 'logo', 'keywords', 'category', 'tags', 'commands', 'agents', 'skills', 'rules', 'hooks', 'mcpServers', 'variables', 'minClientVersions'];
  for (const k of Object.keys(cursor)) assert.ok(allowed.includes(k), `Cursor rejects unknown key ${k}`);
  for (const [tool, m, keys] of [['cursor', cursor, ['skills', 'agents', 'rules', 'hooks']], ['codex', codex, ['skills', 'hooks']]]) {
    assert.strictEqual(m.name, 'gandalf');
    for (const k of keys) {
      assert.match(m[k], /^\.\/(?!.*\.\.)/, `${tool} ${k} must start with ./ and stay inside the plugin`);
      assert.ok(fs.existsSync(path.join(ROOT, m[k])), `${tool} ${k}: ${m[k]} missing`);
    }
  }
  assert.strictEqual(cursor.hooks, './hooks/hooks-cursor.json');
  assert.strictEqual(codex.hooks, './hooks/hooks-codex.json', 'without it Codex would load the Claude hooks.json');
});

test('the Claude manifest carries what the plugin directory lists', () => {
  // Claude's plugin directory builds the listing from these fields. Claude Code itself ignores them.
  const m = json('.claude-plugin/plugin.json');
  assert.strictEqual(m.displayName, 'Gandalf');
  for (const k of ['homepage', 'documentationUrl', 'supportUrl']) {
    assert.match(String(m[k]), /^https:\/\/github\.com\/ruh-inon\/gandalf(?:[/#]|$)/, `plugin.json ${k} is an https link into this repo`);
  }
  const doc = String(m.documentationUrl).match(/\/blob\/stable\/(.+)$/);
  assert.ok(doc && fs.existsSync(path.join(ROOT, doc[1])), 'documentationUrl points at a file that ships on the stable branch');
  // The directory takes the icon once, on the first save. A later release can't swap it, so it has to be right.
  assert.match(String(m.icon), /^\.\/(?!.*\.\.)/, 'icon must start with ./ and stay inside the plugin');
  const png = fs.readFileSync(path.join(ROOT, m.icon));
  assert.strictEqual(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'icon is a PNG (the directory takes no SVG or WebP)');
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  assert.strictEqual(width, height, 'icon is square');
  assert.ok(width >= 512 && width <= 2048, `icon is 512 to 2048 px a side, got ${width}`);
  assert.ok(png.length < 2 * 1024 * 1024, 'icon is under 2 MB');
});

test("Gandalf's own scripts reach no network host, as the manifest declares", () => {
  // The README and the directory listing both promise it. The manifest says it with an empty host list.
  assert.deepStrictEqual(json('.claude-plugin/plugin.json').network, { hosts: [] }, 'plugin.json: "network.hosts" stays empty');
  const offline = ['fs', 'path', 'os', 'crypto', 'child_process'];
  const scripts = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(dir, e.name));
      else if (e.name.endsWith('.js')) scripts.push(path.join(dir, e.name));
    }
  };
  ['hooks', 'scripts', 'skills'].forEach(walk);
  assert.ok(scripts.length >= 10, 'the hook, skill and build scripts were found');
  for (const file of scripts) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const [, mod] of src.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      assert.ok(mod.startsWith('.') || offline.includes(mod.replace(/^node:/, '')), `${file} loads ${mod}, which is not on the offline list`);
    }
    assert.doesNotMatch(src, /\bfetch\(|\bimport\(/, `${file} must not fetch, or load code at run time`);
    for (const [, program] of src.matchAll(/\b(?:execFileSync|execFile|spawnSync|spawn)\(\s*['"]([^'"]+)['"]/g)) {
      assert.strictEqual(program, 'git', `${file} starts ${program}; git is the only program these scripts start`);
    }
  }
});

test('user-invoked skills are user-invoked in every tool', () => {
  for (const dir of fs.readdirSync(path.join(ROOT, 'skills'))) {
    const manual = fm(path.join(ROOT, 'skills', dir, 'SKILL.md'))['disable-model-invocation'] === 'true';
    const yaml = path.join(ROOT, 'skills', dir, 'agents', 'openai.yaml');
    const codexManual = fs.existsSync(yaml) && /allow_implicit_invocation:\s*false/.test(fs.readFileSync(yaml, 'utf8'));
    assert.strictEqual(codexManual, manual, `${dir}: disable-model-invocation and agents/openai.yaml must agree`);
  }
});

for (const dir of fs.readdirSync(path.join(ROOT, 'skills'))) {
  test(`skill ${dir}`, () => {
    const file = path.join(ROOT, 'skills', dir, 'SKILL.md');
    const meta = fm(file);
    assert.strictEqual(meta.name, dir, 'name must equal folder name');
    assert.match(meta.name, /^[a-z0-9-]+$/, 'kebab-case name');
    assert.ok(meta.description && meta.description.length <= 350, 'description present and <= 350 chars');
    assert.ok(PHASES.includes(meta.phase), `phase must be one of ${PHASES.join(', ')}`);
    assert.ok(words(file) <= 700, `skill under 700 words (has ${words(file)})`);
    const body = fs.readFileSync(file, 'utf8');
    assert.ok(!/CLAUDE_PLUGIN_ROOT|templates\//.test(body), 'skill text must be tool-neutral: refer to files next to SKILL.md');
    const skillDir = path.join(ROOT, 'skills', dir);
    // Files a skill names (`x-template.md`, `x.js`, `../other/x`) must exist next to it.
    for (const [, ref] of body.matchAll(/`([^`\s<>]+)`/g)) {
      const local = !ref.includes('/') && /(-template\.md|-block\.md|\.js|\.json|\.ya?ml)$/.test(ref);
      if (local || ref.startsWith('../')) {
        assert.ok(fs.existsSync(path.join(skillDir, ref)), `${dir} names missing file ${ref}`);
      }
    }
    // And every file shipped in the skill folder is named by it (no orphans).
    for (const f of fs.readdirSync(skillDir).filter((f) => f !== 'SKILL.md' && f !== 'agents')) {
      assert.ok(body.includes(f), `${dir}/${f} is never referenced by its SKILL.md`);
    }
  });
}

test('always-on rules stay short', () => {
  const n = words(path.join(ROOT, 'hooks', 'rules.md'));
  assert.ok(n <= 250, `hooks/rules.md loads in every session; keep it under 250 words (has ${n})`);
});

test('skills referenced as gandalf:<name> exist', () => {
  const skills = new Set(fs.readdirSync(path.join(ROOT, 'skills')));
  const agents = new Set(fs.readdirSync(path.join(ROOT, 'agents')).map((f) => f.replace(/\.md$/, '')));
  const files = [
    ...fs.readdirSync(path.join(ROOT, 'skills')).map((d) => path.join(ROOT, 'skills', d, 'SKILL.md')),
    ...fs.readdirSync(path.join(ROOT, 'agents')).map((f) => path.join(ROOT, 'agents', f)),
    path.join(ROOT, 'hooks', 'rules.md'),
    path.join(ROOT, 'README.md'),
    path.join(ROOT, 'GUIDE.md'),
  ];
  for (const f of files) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/gandalf:([a-z0-9-]+)/g)) {
      assert.ok(skills.has(m[1]) || agents.has(m[1]), `${path.relative(ROOT, f)} references unknown gandalf:${m[1]}`);
    }
  }
});

for (const f of fs.readdirSync(path.join(ROOT, 'agents'))) {
  test(`agent ${f}`, () => {
    const meta = fm(path.join(ROOT, 'agents', f));
    assert.strictEqual(meta.name, f.replace(/\.md$/, ''));
    assert.ok(meta.description && meta.description.length <= 350);
    assert.ok(!/\b(Write|Edit)\b/.test(meta.tools || ''), 'reviewer agents are read-only');
    assert.strictEqual(meta.readonly, 'true', 'readonly: true (Cursor has no tools: field)');
    const file = path.join(ROOT, 'agents', f);
    assert.ok(words(file) <= 400, `agent under 400 words (has ${words(file)})`);
    // An agent no skill dispatches never runs.
    const skillsDir = path.join(ROOT, 'skills');
    const dispatched = fs.readdirSync(skillsDir).some((d) =>
      fs.readFileSync(path.join(skillsDir, d, 'SKILL.md'), 'utf8').includes(`gandalf:${meta.name}\``));
    assert.ok(dispatched, `no skill dispatches gandalf:${meta.name}`);
  });
}

test('stack packs have an owner, a checklist and a reviewer code-review dispatches', () => {
  // ADR 0003: the core stays stack-agnostic; stack standards live in packs with a fixed shape.
  const skillsDir = path.join(ROOT, 'skills');
  const packs = fs.readdirSync(skillsDir).filter((d) => fm(path.join(skillsDir, d, 'SKILL.md')).stack);
  assert.ok(packs.length <= 2, `${packs.length} stack packs: at three, move them into separate installs (ADR 0003)`);
  const review = fs.readFileSync(path.join(skillsDir, 'code-review', 'SKILL.md'), 'utf8');
  for (const pack of packs) {
    const meta = fm(path.join(skillsDir, pack, 'SKILL.md'));
    assert.match(meta.owner || '', /^[A-Za-z0-9-]+$/, `${pack}: a stack pack needs owner: <GitHub login>`);
    assert.ok(fs.existsSync(path.join(skillsDir, pack, 'checklist.md')), `${pack}: a stack pack needs checklist.md next to SKILL.md`);
    const reviewer = `${pack}er`;
    assert.ok(fs.existsSync(path.join(ROOT, 'agents', `${reviewer}.md`)), `${pack}: a stack pack needs agents/${reviewer}.md`);
    const row = review.split('\n').find((l) => l.includes(`gandalf:${reviewer}\``));
    assert.ok(row, `code-review's panel has no row for gandalf:${reviewer}`);
    assert.ok(row.includes(`../${pack}/checklist.md`), `code-review's ${reviewer} row must hand it ../${pack}/checklist.md`);
  }
});

test('README counts and lists every skill', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const skills = fs.readdirSync(path.join(ROOT, 'skills'));
  const count = readme.match(/\| Skills \| (\d+) Gandalf/);
  assert.ok(count, 'README.md has a Skills row');
  assert.strictEqual(Number(count[1]), skills.length, 'README.md skill count is stale');
  const workflow = fs.readFileSync(path.join(ROOT, 'skills', 'workflow', 'SKILL.md'), 'utf8');
  for (const s of skills.filter((n) => !['workflow', 'setup-project'].includes(n))) {
    assert.ok(readme.includes(`gandalf:${s}`), `README.md workflow table never lists gandalf:${s}`);
    assert.ok(workflow.includes(`gandalf:${s}`), `workflow skill never routes to gandalf:${s}`);
  }
});

test('GUIDE.md names every skill and every guard rule', () => {
  // The guide is what teammates read first; a new or renamed skill or rule must show up there.
  const guide = fs.readFileSync(path.join(ROOT, 'GUIDE.md'), 'utf8');
  for (const skill of fs.readdirSync(path.join(ROOT, 'skills'))) {
    assert.ok(guide.includes(`\`${skill}\``), `GUIDE.md never mentions the ${skill} skill`);
  }
  for (const script of ['guard-bash.js', 'guard-edit.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'hooks', 'scripts', script), 'utf8');
    for (const [, id] of src.matchAll(/\bid: '([a-z-]+)'/g)) {
      assert.ok(guide.includes(`\`${id}\``), `GUIDE.md never names the ${id} rule from ${script}`);
    }
  }
});

test('reviews hold code to its own architecture style, never one it does not use', () => {
  // ADR 0006: detect the style first; the Java pack's hexagonal section applies only to ports-and-adapters code.
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const review = read('skills/code-review/SKILL.md');
  for (const ref of ['standards-detect.js --brief', '../standards-detect/architecture-styles.md', '../standards-detect/best-practices.md']) {
    assert.ok(review.includes(ref), `code-review must use ${ref}`);
  }
  assert.match(read('skills/java-spring-hexagonal-review/SKILL.md'), /section 2 applies only to ports-and-adapters code[\s\S]*Never suggest moving to hexagonal/);
  assert.match(read('skills/java-spring-hexagonal-review/checklist.md'), /## 2\. Hexagonal boundaries\n\nOnly where the project's recorded style/);
  assert.match(read('agents/java-spring-hexagonal-reviewer.md'), /never flag code for not being hexagonal/);
  const reviewer = read('agents/standards-reviewer.md');
  assert.match(reviewer, /`Style:` line/);
  assert.match(reviewer, /best-practices\.md/);
  assert.match(reviewer, /Never flag code for not following a style the project doesn't use/);
  assert.match(read('skills/setup-project/standards-template.md'), /- Style \(what the code does today/);
  assert.match(read('skills/standards-check/SKILL.md'), /Never audit against a style the code doesn't use/);
});

test('Gandalf asks before it guesses, and every question carries options', () => {
  // Being sure what the user wants is a judgement no hook can make, so the always-on rule, the grill skill
  // and the workflow skill carry it. This keeps the three in step.
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const f of ['hooks/rules.md', 'rules/gandalf.mdc']) {
    const rule = read(f).split('\n').find((l) => l.includes('gandalf:grill'));
    assert.ok(rule, `${f}: an always-on rule sends unclear work to gandalf:grill`);
    assert.match(rule, /Before any task/, `${f}: the rule applies before any task`);
    assert.match(rule, /options/, `${f}: the rule asks for options on every question`);
    assert.match(rule, /in any skill/, `${f}: the rule holds inside other skills too`);
    assert.doesNotMatch(read(f), /state assumptions/, `${f}: stating an assumption and carrying on is not asking`);
  }

  // The description loads in every session, so it has to say when grill applies.
  const description = fm(path.join(ROOT, 'skills', 'grill', 'SKILL.md')).description;
  for (const cue of [/default way to ask/, /before any task/i, /options/, /recommended/]) {
    assert.match(description, cue, `grill's description should say ${cue}`);
  }

  const grill = read('skills/grill/SKILL.md');
  assert.match(grill, /a\) <option> \(recommended\)/, 'the question format lists options and marks the recommended one');
  assert.match(grill, /Two to four options/, 'a question has two to four options');
  assert.match(grill, /up to four of them a round/, 'a round stays short');
  assert.match(grill, /their own words/, 'the user can always answer in their own words');
  assert.match(grill, /act only on a yes/, 'a recommendation is never acted on without the user');
  assert.match(grill, /superpowers:brainstorming/, 'the format holds inside superpowers brainstorming too');

  const workflow = read('skills/workflow/SKILL.md');
  const check = workflow.indexOf('gandalf:grill');
  assert.ok(check > 0 && check < workflow.indexOf('| Phase |'), 'workflow checks what the user wants, with grill, before it picks a phase');
});

test('a flow preview is offered, made only on a yes, and the spec stays the source of truth', () => {
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const step = read('skills/scope/SKILL.md').split('\n').find((l) => l.includes('**Offer a flow preview**'));
  assert.ok(step, 'scope offers a flow preview');
  assert.match(step, /Build it only on a yes/);
  assert.match(step, /Never for a hotfix, tweak or patch/);
  assert.match(step, /set `preview: declined` in the spec and don't offer again/, 'a no is recorded, so it is never asked twice');
  assert.match(fm(path.join(ROOT, 'skills', 'scope', 'SKILL.md')).description, /flow preview/, "scope's description routes flow walk-throughs");
  assert.match(read('skills/scope/spec-template.md'), /^preview: +# .*approved by <name> YYYY-MM-DD.*declined/m, 'the spec records the preview state');

  // The details load only on a yes, so they can't grow the always-loaded text; keep them short too.
  const n = words(path.join(ROOT, 'skills', 'scope', 'flow-preview.md'));
  assert.ok(n <= 450, `flow-preview.md: keep it under 450 words (has ${n})`);
  const guide = read('skills/scope/flow-preview.md');
  for (const [cue, why] of [
    [/the spec wins/, 'the spec is the source of truth'],
    [/goes into the spec, as an AC, in the same step/, 'a change found in the preview updates the spec'],
    [/only after that person says yes to it\. Never approve a preview yourself/, 'only a person approves'],
    [/obvious placeholders/, "sample data doesn't trip the secret guard"],
    [/Nothing loads, links or sends over the network/, 'self-contained'],
    [/\.preview\.html/, 'named after the spec, so archive moves it with the spec'],
    [/sequenceDiagram[\s\S]*stateDiagram-v2/, 'backend, event and state flows get Mermaid'],
    [/is a starting point/, 'the trigger numbers are tunable'],
  ]) assert.match(guide, cue, why);

  assert.ok(read('skills/design/SKILL.md').includes('../scope/flow-preview.md'), 'a flow found in design gets the same offer');
  assert.match(read('skills/qa-test-plan/SKILL.md'), /walks the build through that preview/, 'QA checks the build against the approved preview');
});

test('drift comes up only when the build contradicts the agreed spec, and a restart keeps the old branch', () => {
  // Asking "has it drifted?" at every checkpoint would nag, so the rule fires only on a contradiction.
  const rule = fs.readFileSync(path.join(ROOT, 'skills', 'workflow', 'SKILL.md'), 'utf8').split('\n').find((l) => /drift/i.test(l));
  assert.ok(rule, 'workflow has a drift rule');
  assert.match(rule, /^- If the build contradicts the agreed spec/, 'raised on a contradiction, not at every checkpoint');
  assert.match(rule, /the spec on the user's yes/, "the spec changes only on the user's yes");
  assert.match(rule, /new branch, keeping the old one/, 'a restart keeps the old branch');
});

test('every hook entry sets a short timeout, so a stall fails open in seconds', () => {
  // Claude Code waits 600 s for a command hook by default; Cursor and Codex have their own defaults.
  for (const file of ['hooks.json', 'hooks-cursor.json', 'hooks-codex.json']) {
    const cfg = json(`hooks/${file}`);
    for (const groups of Object.values(cfg.hooks)) {
      for (const g of groups) {
        for (const h of g.hooks || [g]) {
          assert.ok(Number.isFinite(h.timeout) && h.timeout > 0 && h.timeout <= 10, `${file}: ${h.command} needs "timeout" of 10 s or less`);
        }
      }
    }
  }
});

// Claude Code Read rules use gitignore syntax; a leading / anchors at the project root in project settings.
function readRuleMatches(rule, file) {
  const m = rule.match(/^Read\(\/(.+)\)$/);
  if (!m) return false;
  const re = m[1]
    .split('**/')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*'))
    .join('(?:.*/)?');
  return new RegExp(`^${re}$`).test(file);
}

// Bash rules: `*` stands for any text, and a trailing " *" (the only wildcard) also matches the bare command.
function bashRuleMatches(rule, command) {
  const m = rule.match(/^Bash\((.+)\)$/);
  if (!m) return false;
  const body = m[1];
  const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${body.split('*').map(esc).join('.*')}$`);
  const bare = body.endsWith(' *') && body.indexOf('*') === body.length - 1 && command === body.slice(0, -2);
  return bare || re.test(command);
}

test('the deny list setup-project offers blocks secrets, sign-ins and force-push, and nothing a team needs', () => {
  const cfg = json('skills/setup-project/project-permissions.json');
  assert.deepStrictEqual(Object.keys(cfg), ['permissions'], 'the deny list file holds permissions only');
  assert.deepStrictEqual(Object.keys(cfg.permissions), ['deny'], 'a file merged into every repo must never add allow or ask rules');
  const deny = cfg.permissions.deny;
  assert.ok(deny.length <= 40, `keep the enforced set small (has ${deny.length})`);
  for (const r of deny) assert.match(r, /^(Read\((\/|~\/)|Bash\(git push |Bash\(gh auth token \*\)$)/, `unexpected rule shape: ${r}`);

  const reads = deny.filter((r) => r.startsWith('Read(/'));
  const blocked = (f) => reads.some((r) => readRuleMatches(r, f));
  for (const f of ['.env', '.env.local', 'apps/web/.env', 'apps/web/.env.development.local', '.env.production', 'certs/server.pem', 'deploy/tls.key', 'id_rsa', 'keys/id_ed25519']) {
    assert.ok(blocked(f), `${f} should be denied`);
  }
  for (const f of ['.env.example', 'apps/api/.env.sample', '.env.template', 'src/env.ts', 'docs/environment.md', 'id_rsa.pub', 'keys.json']) {
    assert.ok(!blocked(f), `${f} must stay readable`);
  }
  // CLI sign-ins in the home folder (0.12.0): the same paths the credential-read shell rule warns on.
  const homes = ['~/.ssh/**', '~/.aws/**', '~/.config/gh/**', '~/.git-credentials', '~/.netrc', '~/.docker/config.json', '~/.kube/**', '~/.npmrc', '~/.pypirc', '~/.gnupg/**', '~/.config/gcloud/**', '~/.azure/**', '~/.claude/.credentials.json', '~/.codex/auth.json',
    '~/.config/op/**', '~/.config/hub', '~/.pgpass', '~/.my.cnf', '~/.vault-token', '~/.gem/credentials', '~/.cargo/credentials', '~/.cargo/credentials.toml', '~/.terraform.d/credentials.tfrc.json'];
  for (const home of homes) assert.ok(deny.includes(`Read(${home})`), `Read(${home}) missing`);

  const bash = deny.filter((r) => r.startsWith('Bash('));
  const stops = (c) => bash.some((r) => bashRuleMatches(r, c));
  for (const c of ['git push --force', 'git push --force origin main', 'git push origin main --force', 'git push origin --force main', 'git push -f', 'git push -f origin feat', 'git push origin feat -f']) {
    assert.ok(stops(c), `should deny: ${c}`);
  }
  for (const c of ['gh auth token', 'gh auth token --hostname github.com']) assert.ok(stops(c), `should deny: ${c}`);
  for (const c of ['git push', 'git push origin feat', 'git push --force-with-lease origin feat', 'git push origin feat --force-with-lease', 'git push --follow-tags', 'gh auth status', 'gh auth login']) {
    assert.ok(!stops(c), `must not deny: ${c}`);
  }
});

test('skills, agents and always-on rules are worded plainly, never shouted', () => {
  // Current models over-apply shouted rules; a rule that can't bend belongs in a hook or deny rule.
  const files = [path.join(ROOT, 'hooks', 'rules.md')];
  for (const dir of ['skills', 'agents']) {
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (p.endsWith('.md')) files.push(p);
      }
    };
    walk(path.join(ROOT, dir));
  }
  const shout = /\b(IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS|ABSOLUTELY|MANDATORY)\b|EXTREMELY[-_ ]IMPORTANT|YOU (MUST|DO NOT|SHOULD)/;
  for (const f of files) {
    const hit = fs.readFileSync(f, 'utf8').match(shout);
    assert.ok(!hit, `${path.relative(ROOT, f)} shouts "${hit && hit[0]}"; say it plainly, or enforce it with a hook or deny rule`);
  }
});

test('the sandbox profile setup-project offers is strict and lists only plain hosts', () => {
  const cfg = json('skills/setup-project/project-sandbox.json');
  assert.deepStrictEqual(Object.keys(cfg), ['sandbox'], 'the sandbox file holds sandbox settings only');
  const sb = cfg.sandbox;
  assert.strictEqual(sb.enabled, true);
  assert.strictEqual(sb.allowUnsandboxedCommands, false, 'strict: a blocked command cannot quietly rerun outside the sandbox');
  for (const key of ['excludedCommands', 'autoAllowBashIfSandboxed', 'failIfUnavailable']) {
    assert.ok(!(key in sb), `${key} is each team's call, not a default`);
  }
  assert.ok(!sb.filesystem, 'no extra write paths by default');
  const host = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/;
  const domains = json('skills/setup-project/sandbox-domains.json');
  const detected = fs.readFileSync(path.join(ROOT, 'skills/standards-detect/standards-detect.js'), 'utf8');
  for (const [stack, list] of Object.entries(domains)) {
    assert.ok(detected.includes(`'${stack}'`), `${stack} is not a stack standards-detect reports`);
    for (const d of list) assert.match(d, host, `${stack}: ${d}`);
  }
  for (const d of sb.network.allowedDomains) {
    assert.match(d, host, d);
    assert.ok(!d.startsWith('*.'), `${d}: name the host, a wildcard lets a whole domain in`);
  }
});

test('the CI checks setup-project offers pin every action by commit and read nothing they need not', () => {
  // A tag can be moved to other code; a full sha can't. The file is copied into many repos, so a loose pin spreads.
  const text = fs.readFileSync(path.join(ROOT, 'skills/setup-project/ci-checks.yml'), 'utf8');
  const uses = [...text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/gm)];
  assert.ok(uses.length >= 4, 'the checkout, scan and setup steps are there');
  for (const [, ref, rest] of uses) {
    assert.match(ref, /@[0-9a-f]{40}$/, `${ref}: pin to a full commit sha`);
    assert.match(rest, /#\s*v\d+\.\d+\.\d+/, `${ref}: name the release in a comment`);
  }
  assert.match(text, /^permissions:\n {2}contents: read\n/m, 'the workflow reads the repo and nothing more');
  assert.doesNotMatch(text, /pull_request_target|secrets\.|write-all|: write\b/, 'no write tokens, secrets or pull_request_target');
  assert.match(text, /SHA256: [0-9a-f]{64}\n/, 'the downloaded scanner is checked against its published checksum');
  assert.match(text, /sha256sum --check --strict/);
  for (const job of ['secret-scan', 'dependency-scan', 'floor-guard']) assert.match(text, new RegExp(`^ {2}${job}:$`, 'm'), job);
  assert.match(text, /floor-guard\.js --base/);
});

test('routing evals: every model-invoked skill has a case, and every case is well formed', () => {
  const evalsDir = path.join(ROOT, 'evals');
  const skills = fs.readdirSync(path.join(ROOT, 'skills'));
  const invoked = skills.filter((s) => fm(path.join(ROOT, 'skills', s, 'SKILL.md'))['disable-model-invocation'] !== 'true');
  const PROMPT_KEYS = new Set(['schema_version', 'name', 'description', 'tags', 'plugins', 'runs', 'expected_outcome', 'model', 'max_turns', 'timeout_seconds', 'allowed_tools', 'disallowed_tools', 'append_system_prompt', 'env']);
  const GRADER_TYPES = new Set(['regex', 'tool_used', 'tool_order', 'file_exists', 'llm', 'baseline']);
  const keysOf = (text) => [...(text.match(/^---\n([\s\S]*?)\n---/) || ['', ''])[1].matchAll(/^([\w-]+):/gm)].map((m) => m[1]);
  const covered = new Set();
  const cases = fs.readdirSync(evalsDir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'results' && e.name !== 'mocks');
  assert.ok(cases.length >= invoked.length, 'evals/ has fewer cases than skills');
  for (const c of cases) {
    const dir = path.join(evalsDir, c.name);
    const prompt = fs.readFileSync(path.join(dir, 'prompt.md'), 'utf8');
    for (const k of keysOf(prompt)) assert.ok(PROMPT_KEYS.has(k), `${c.name}: unknown prompt.md key ${k}`);
    assert.match(prompt, /^tags: \[routing/m, `${c.name}: tag it routing so the workflow runs it`);
    assert.doesNotMatch(prompt, /gandalf:/, `${c.name}: a prompt names no skill; it's phrased the way a user would type it`);
    const graders = fs.readdirSync(path.join(dir, 'graders')).filter((f) => f.endsWith('.md'));
    assert.ok(graders.length > 0, `${c.name}: no grader`);
    for (const g of graders) {
      const text = fs.readFileSync(path.join(dir, 'graders', g), 'utf8');
      const type = (text.match(/^type: (\S+)/m) || [])[1];
      assert.ok(GRADER_TYPES.has(type), `${c.name}/${g}: unknown grader type ${type}`);
      assert.notStrictEqual(type, 'llm', `${c.name}/${g}: routing cases use free graders only (ADR 0008)`);
      const match = (text.match(/^input_match: '(.*)'$/m) || [])[1];
      if (!match || /^max: 0$/m.test(text)) continue;
      const names = match.match(/\(\?:gandalf:\)\?(?:\(\?:)?([\w|-]+)\)?"/)[1].split('|');
      for (const n of names) {
        assert.ok(invoked.includes(n), `${c.name}: grader names ${n}, which isn't a model-invoked skill`);
        covered.add(n);
      }
    }
  }
  for (const s of invoked) assert.ok(covered.has(s), `skill ${s} has no routing case in evals/`);
  assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^evals\/results\/$/m);
});

test('the evals workflow is manual, read-only, pinned and capped', () => {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/evals.yml'), 'utf8');
  const on = wf.match(/^on:\n([\s\S]*?)^\S/m)[1];
  assert.match(on, /^ {2}workflow_dispatch:/m);
  assert.doesNotMatch(on, /^ {2}(push|pull_request|pull_request_target|schedule):/m, 'evals bill a real key; run them by hand only');
  assert.match(wf, /^permissions:\n {2}contents: read$/m);
  for (const [, ref] of wf.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/, 'pin actions by commit');
  assert.match(wf, /@anthropic-ai\/claude-code@\d+\.\d+\.\d+\b/, 'pin the Claude Code version');
  for (const flag of ['--trust-plugin', '--max-cost-usd', '--no-publish', '--model', '--ablation none']) assert.ok(wf.includes(flag), `evals workflow lacks ${flag}`);
  assert.strictEqual((wf.match(/secrets\./g) || []).length, 1, 'the key reaches one step only');
});

test('the release workflow runs only on version tags, stable or by hand, pinned, with no secrets', () => {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');
  const on = wf.match(/^on:\n([\s\S]*?)^\S/m)[1];
  assert.strictEqual(on, "  push:\n    tags: ['v*.*.*']\n    branches: [stable]\n  workflow_dispatch:\n", 'only a maintainer push to a version tag or stable, or a maintainer by hand, publishes');
  assert.match(wf, /^permissions:\n {2}contents: write\n\S/m, 'it may write releases and nothing else');
  for (const [, ref] of wf.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/, 'pin actions by commit');
  assert.doesNotMatch(wf, /secrets\./, 'the job token is enough');
  for (const [, run] of wf.matchAll(/^ {8}run: \|\n((?: {10}.*\n?)+)/gm)) {
    assert.doesNotMatch(run, /\$\{\{/, 'ref names reach the shell through env, never pasted into the script');
  }
  assert.match(wf, /node scripts\/release-notes\.js/, 'the notes come from CHANGELOG.md');
  assert.match(wf, /--latest=false/, 'a new release never takes Latest on its own');
  assert.match(wf, /--points-at refs\/remotes\/origin\/stable\b[\s\S]*gh release edit "\$latest" --latest/, 'Latest follows stable');
});
