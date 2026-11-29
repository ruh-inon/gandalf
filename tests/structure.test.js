'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PHASES = ['start', 'shape', 'design', 'plan', 'build', 'review', 'qa', 'ship', 'communicate'];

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

test('plugin and marketplace versions match', () => {
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json')));
  const market = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/marketplace.json')));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json')));
  const entry = market.plugins.find((p) => p.name === 'gandalf');
  assert.strictEqual(plugin.version, entry.version);
  assert.strictEqual(plugin.version, pkg.version);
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

test('skills referenced as gandalf:<name> exist', () => {
  const skills = new Set(fs.readdirSync(path.join(ROOT, 'skills')));
  const agents = new Set(fs.readdirSync(path.join(ROOT, 'agents')).map((f) => f.replace(/\.md$/, '')));
  const files = [
    ...fs.readdirSync(path.join(ROOT, 'skills')).map((d) => path.join(ROOT, 'skills', d, 'SKILL.md')),
    ...fs.readdirSync(path.join(ROOT, 'agents')).map((f) => path.join(ROOT, 'agents', f)),
    path.join(ROOT, 'hooks', 'rules.md'),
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
  });
}

test('hooks.json references existing scripts', () => {
  const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks/hooks.json')));
  for (const groups of Object.values(hooks.hooks)) {
    for (const g of groups) {
      for (const h of g.hooks) {
        const m = h.command.match(/hooks\/scripts\/([\w.-]+)/);
        assert.ok(m && fs.existsSync(path.join(ROOT, 'hooks/scripts', m[1])), h.command);
      }
    }
  }
});
