#!/usr/bin/env node
'use strict';
// standards-detect: reads a codebase and reports what it already does, so Gandalf suggests standards that
// fit the code instead of imposing a style. Per unit (one per stack in the repo): languages, frameworks,
// architecture evidence (folder and file-name roles, direction of internal imports, framework imports in
// the domain) and ranked candidate styles; plus the standards the repo already has.
// Usage: node standards-detect.js [--root <dir>] [--json | --brief] [--max-files <n>]
// Read-only: writes nothing, no network, no dependencies (Node 18+). Exit 0 = report printed, 2 = couldn't run.
// It gathers evidence, not a verdict: the skill confirms by reading files and asks before anything is saved.

const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set([
  '.git', '.hg', '.svn', 'node_modules', 'bower_components', 'vendor', 'build', 'dist', 'target', 'obj', '.gradle', '.idea', '.vscode', '.venv', 'venv', '__pycache__', 'pods', 'deriveddata', 'coverage',
  '.next', '.nuxt', '.svelte-kit', '.turbo', '.cache', 'tmp', 'generated', '.dart_tool',
  'third_party', '.terraform', 'memory-bank', '.pytest_cache', '.mypy_cache', '.angular',
]);

// Build output at a module root, but a package name inside a source tree (hexagonal adapter/out, port/out).
const OUTPUT_DIRS = new Set(['out', 'bin']);
const SOURCE_TREE = /(^|\/)(src|main|java|kotlin|app|lib|internal|pkg)(\/|$)/;

const LANGS = {
  '.java': 'Java', '.kt': 'Kotlin', '.scala': 'Scala', '.groovy': 'Groovy', '.cs': 'C#', '.fs': 'F#', '.vb': 'VB.NET',
  '.php': 'PHP', '.go': 'Go', '.py': 'Python', '.rb': 'Ruby', '.ts': 'TypeScript', '.tsx': 'TypeScript',
  '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript', '.vue': 'Vue',
  '.svelte': 'Svelte', '.swift': 'Swift', '.rs': 'Rust', '.dart': 'Dart', '.ex': 'Elixir', '.exs': 'Elixir',
};
const JS_LANGS = new Set(['TypeScript', 'JavaScript', 'Vue', 'Svelte']);
const TEMPLATE_EXT = /\.(erb|haml|slim|cshtml|razor|twig|jinja2?|j2|hbs|ejs|pug|jsp|ftl|mustache|liquid|heex|eex)$|\.blade\.php$/i;
const TEST_FILE = /(^|\/)(tests?|__tests__|spec|specs|androidTest|testFixtures|testing|mocks|__mocks__|fixtures|e2e|cypress|playwright|stories|\.storybook)\/|\.stories\.\w+$|[._-](test|spec)\.\w+$|Tests?\.(java|kt|cs|swift|scala)$|Spec\.(kt|scala|groovy)$|_test\.(go|py|exs)$|(^|\/)test_[^/]*\.py$|_spec\.rb$/;

// Build files name a unit's ecosystem. Matched on the file name.
const MANIFESTS = [
  [/^pom\.xml$/, 'jvm'], [/^(build|settings)\.gradle(\.kts)?$/, 'jvm'], [/\.(csproj|fsproj|vbproj|sln|slnx)$/, 'dotnet'],
  [/^composer\.json$/, 'php'], [/^go\.mod$/, 'go'], [/^package\.json$/, 'node'],
  [/^(pyproject\.toml|requirements\.txt|setup\.py|Pipfile)$/, 'python'], [/^Gemfile$/, 'ruby'], [/^Cargo\.toml$/, 'rust'],
  [/^Package\.swift$/, 'swift'], [/^pubspec\.yaml$/, 'dart'], [/^mix\.exs$/, 'elixir'],
];
// Ecosystems that build one solution from many project files (a Maven or Gradle build, a .NET solution, a Cargo
// workspace, a Swift package): their build files make one unit, at the folder they all share. In every other ecosystem
// each build file is a package of its own, so a full-stack repo's backend/ and frontend/ are two units.
const SOLUTION_ECOS = new Set(['jvm', 'dotnet', 'rust', 'swift']);
// A package.json that names no package, dependencies or workspaces only marks a folder ({"type": "module"}).
function declaresPackage(text) {
  try {
    const j = JSON.parse(text);
    return Boolean(j && typeof j === 'object' && (j.name || j.dependencies || j.devDependencies || j.workspaces));
  } catch {
    return /"(name|dependencies|devDependencies|workspaces)"\s*:/.test(text);
  }
}
// Frameworks, from what a manifest declares.
const FRAMEWORKS = [
  ['Spring Boot', 'jvm', /spring-boot/], ['Android', 'jvm', /com\.android\.(application|library)|androidx\./],
  ['Ktor', 'jvm', /io\.ktor/], ['Quarkus', 'jvm', /quarkus/], ['Micronaut', 'jvm', /micronaut/],
  ['ASP.NET Core', 'dotnet', /Microsoft\.NET\.Sdk\.Web|Microsoft\.AspNetCore/], ['Entity Framework Core', 'dotnet', /Microsoft\.EntityFrameworkCore/],
  ['.NET MAUI', 'dotnet', /<UseMaui>\s*true/i], ['WPF', 'dotnet', /<UseWPF>\s*true/i],
  ['Laravel', 'php', /"laravel\/framework"/], ['Symfony', 'php', /"symfony\/framework-bundle"/],
  ['Gin', 'go', /gin-gonic\/gin/], ['Echo', 'go', /labstack\/echo/], ['Chi', 'go', /go-chi\/chi/], ['Fiber', 'go', /gofiber\/fiber/], ['gRPC', 'go', /google\.golang\.org\/grpc/],
  ['Django', 'python', /\bdjango\b/i], ['FastAPI', 'python', /\bfastapi\b/i], ['Flask', 'python', /\bflask\b/i],
  ['Rails', 'ruby', /gem\s+['"]rails['"]/], ['Express', 'node', /"express"\s*:/], ['NestJS', 'node', /"@nestjs\/core"/],
  ['Next.js', 'node', /"next"\s*:/], ['React', 'node', /"react"\s*:/], ['Angular', 'node', /"@angular\/core"/], ['Vue', 'node', /"vue"\s*:/],
  ['Svelte', 'node', /"svelte"\s*:/], ['React Native', 'node', /"react-native"\s*:/], ['Flutter', 'dart', /\bflutter\s*:/], ['Phoenix', 'elixir', /:phoenix\b/],
  ['Axum', 'rust', /\baxum\b/], ['Actix', 'rust', /actix-web/],
];
const MVC_FRAMEWORKS = new Set(['Rails', 'Laravel', 'Django', 'Symfony', 'Phoenix']);
const UI_FRAMEWORKS = new Set(['Android', '.NET MAUI', 'WPF', 'Flutter', 'React Native']);
const WEB_UI_FRAMEWORKS = new Set(['React', 'Next.js', 'Angular', 'Vue', 'Svelte']);

// Folder names that say what a layer is, compared lower-case without - and _.
const DIR_ROLES = {
  controller: ['controller', 'controllers', 'handler', 'handlers', 'http', 'web', 'api', 'rest', 'endpoint', 'endpoints', 'routes', 'route', 'router', 'routers'],
  view: ['view', 'views', 'template', 'templates', 'layouts'],
  ui: ['ui', 'screen', 'screens', 'fragment', 'fragments', 'activity', 'activities'],
  viewmodel: ['viewmodel', 'viewmodels'],
  presentation: ['presentation'],
  model: ['model', 'models', 'entity', 'entities'],
  service: ['service', 'services', 'logic', 'business', 'bll'],
  repository: ['repository', 'repositories', 'repo', 'repos', 'dao', 'daos', 'store', 'stores', 'storage', 'persistence', 'db', 'database', 'dal'],
  data: ['data', 'datasource', 'datasources'],
  domain: ['domain'],
  application: ['application', 'applicationcore', 'usecase', 'usecases', 'interactor', 'interactors'],
  infrastructure: ['infrastructure', 'infra'],
  port: ['port', 'ports'],
  adapter: ['adapter', 'adapters', 'inbound', 'outbound', 'driving', 'driven'],
  feature: ['feature', 'features', 'module', 'modules', 'slice', 'slices'],
  component: ['component', 'components', 'widgets'],
  hook: ['hooks', 'composables'],
  state: ['state', 'redux'],
  aggregate: ['aggregate', 'aggregates'],
  valueobject: ['valueobject', 'valueobjects'],
  command: ['command', 'commands'],
  query: ['query', 'queries'],
  event: ['event', 'events', 'listener', 'listeners', 'consumer', 'consumers', 'subscriber', 'subscribers'],
};
const DIR_ROLE = new Map();
for (const [role, names] of Object.entries(DIR_ROLES)) for (const n of names) DIR_ROLE.set(n, role);

// The last word (or two) of a file or class name: OrderController, order_handler.go, PlaceOrderUseCase.
const SUFFIX_ROLES = new Map(Object.entries({
  viewmodel: 'viewmodel', usecase: 'application', valueobject: 'valueobject',
  controller: 'controller', handler: 'controller', resource: 'controller', urls: 'controller',
  service: 'service', repository: 'repository', repo: 'repository', dao: 'repository', store: 'repository',
  interactor: 'application', port: 'port', adapter: 'adapter', gateway: 'adapter',
  entity: 'model', model: 'model', models: 'model', view: 'view', views: 'view',
  activity: 'ui', fragment: 'ui', screen: 'ui', component: 'component',
  aggregate: 'aggregate', command: 'command', query: 'query', listener: 'event', consumer: 'event', subscriber: 'event',
}));

const SUFFIX_LABEL = {
  viewmodel: 'ViewModel', application: 'UseCase', controller: 'Controller or *Handler', repository: 'Repository',
  model: 'Model or *Entity', service: 'Service', port: 'Port', adapter: 'Adapter', ui: 'Screen, *Activity or *Fragment',
  component: 'Component', view: 'View',
};

// Imports that tie code to a framework or to I/O. In a ports-and-adapters domain these are drift.
const FRAMEWORK_IMPORT = /^(org\.springframework|jakarta\.(persistence|ws|servlet)|javax\.(persistence|ws|servlet)|com\.fasterxml\.jackson|org\.hibernate|Microsoft\.AspNetCore|Microsoft\.EntityFrameworkCore|System\.Data|System\.Net\.Http|Illuminate\\|Doctrine\\|Symfony\\Component\\Http|android\.|androidx\.|io\.ktor|django|flask|fastapi|sqlalchemy|express$|@nestjs\/|net\/http$|database\/sql$|gorm\.io|github\.com\/gin-gonic|github\.com\/labstack\/echo|github\.com\/jackc\/pgx)/;

const DOC_FILES = [
  'memory-bank/standards.md', 'AGENTS.md', 'CLAUDE.md', 'GEMINI.md', 'CONTRIBUTING.md', '.github/CONTRIBUTING.md', 'ARCHITECTURE.md',
  'docs/ARCHITECTURE.md', 'docs/architecture.md', 'STYLEGUIDE.md', 'CODING_STANDARDS.md', 'docs/CODING_STANDARDS.md',
  '.github/copilot-instructions.md', '.cursorrules', '.windsurfrules', '.clinerules', '.specify/memory/constitution.md',
  'CODEOWNERS', '.github/CODEOWNERS', 'docs/CODEOWNERS',
];
const DOC_DIRS = ['.cursor/rules', '.github/instructions', '.kiro/steering', '.clinerules', '.windsurf/rules', '.roo'];
const ADR_DIR = /(^|\/)(adr|adrs|decisions|architecture-decisions)$/i;
const LINT_FILE = /^(\.editorconfig|\.eslintrc(\.\w+)?|eslint\.config\.\w+|\.prettierrc(\.\w+)?|prettier\.config\.\w+|biome\.jsonc?|checkstyle[\w.-]*\.xml|pmd[\w.-]*\.xml|spotbugs[\w.-]*\.xml|detekt[\w.-]*\.ya?ml|phpcs\.xml(\.dist)?|\.php-cs-fixer(\.dist)?\.php|phpstan\.neon(\.dist)?|psalm\.xml|pint\.json|rector\.php|\.golangci\.(ya?ml|toml|json)|\.rubocop\.yml|\.?ruff\.toml|\.flake8|mypy\.ini|\.pylintrc|stylecop\.json|\.globalconfig|Directory\.Build\.props|\.swiftlint\.yml|\.?rustfmt\.toml|clippy\.toml|analysis_options\.yaml|\.credo\.exs|sonar-project\.properties|\.pre-commit-config\.yaml|lefthook\.ya?ml)$/;
const CI_FILE = /^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.ya?ml|bitbucket-pipelines\.yml|\.circleci\/config\.yml|\.buildkite\/[^/]+\.ya?ml)$/;
// Architecture tests and dependency rules: a project that has one has already written its architecture down.
const ARCH_TOOLS = [
  ['ArchUnit', /com\.tngtech\.archunit|archunit-junit/], ['Spring Modulith', /spring-modulith|org\.springframework\.modulith/],
  ['jMolecules', /org\.jmolecules/], ['Konsist', /com\.lemonappdev[:.]konsist/], ['NetArchTest', /NetArchTest/],
  ['ArchUnitNET', /ArchUnitNET/], ['Deptrac', /deptrac/i], ['PHPArkitect', /phparkitect/i], ['import-linter', /import-?linter/i],
  ['eslint-plugin-boundaries', /eslint-plugin-boundaries/], ['Nx module boundaries', /enforce-module-boundaries/],
  ['Sheriff', /@softarc\/sheriff/], ['depguard', /depguard/],
];
const ARCH_FILES = [
  [/^\.go-arch-lint\.ya?ml$/, 'go-arch-lint'], [/^arch-go\.ya?ml$/, 'arch-go'], [/^(deptrac|depfile)\.ya?ml$/, 'Deptrac'],
  [/^\.dependency-cruiser\.(c?js|mjs|json)$/, 'dependency-cruiser'], [/^\.importlinter$/, 'import-linter'],
  [/^packwerk\.yml$/, 'Packwerk'], [/^phparkitect\.php$/, 'PHPArkitect'],
];

const COMPOSITION_ROOT = /^(main|program|startup|bootstrap|wire|wire_gen|di|container|composition_?root|\w*Application)$/i;
const norm = (s) => s.toLowerCase().replace(/[-_ ]/g, '');
const words = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  .split(/[\s._-]+/).filter(Boolean).map((w) => w.toLowerCase());

function suffixRole(name) {
  const w = words(name);
  if (!w.length) return null;
  const two = w.length >= 2 ? w[w.length - 2] + w[w.length - 1] : null;
  return (two && SUFFIX_ROLES.get(two)) || SUFFIX_ROLES.get(w[w.length - 1]) || null;
}
// In a front end, a store is state, routes and pages are screens, and api/ is the client that calls the back end.
const FRONTEND_ROLE = { store: 'state', stores: 'state', slice: 'state', slices: 'state', routes: 'page', route: 'page', router: 'page', pages: 'page', api: 'data' };
function segRole(seg, frontend) {
  const n = norm(seg);
  return (frontend && FRONTEND_ROLE[n]) || DIR_ROLE.get(n) || (n === 'pages' ? 'page' : undefined);
}
function dirRoles(segments, frontend) {
  const roles = new Set();
  for (const seg of segments) {
    const role = segRole(seg, frontend);
    if (role) roles.add(role);
  }
  return roles;
}
// Where a role's folder sits, in the repo's own spelling: src/Shop.Domain/, internal/handler/.
function roleDir(relDir, role, frontend) {
  const parts = relDir.split('/');
  const i = parts.findIndex((p) => p.split('.').some((x) => segRole(x, frontend) === role));
  return i < 0 ? null : `${parts.slice(0, i + 1).join('/')}/`;
}
// Folder segments, with .NET-style project names split (Shop.Domain -> Shop, Domain).
const dirSegments = (relDir) => (relDir ? relDir.split('/').flatMap((s) => s.split('.')).filter(Boolean) : []);

function readHead(full, bytes = 16384) {
  let fd;
  try {
    fd = fs.openSync(full, 'r');
    const buf = Buffer.alloc(bytes);
    const n = fs.readSync(fd, buf, 0, bytes, 0);
    return buf.subarray(0, n).toString('utf8');
  } catch {
    return '';
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* ignore */ }
  }
}

// Import targets and the file's own package or namespace, per language.
function parseImports(lang, text) {
  const out = [];
  let pkg = null;
  const all = (re) => { for (const m of text.matchAll(re)) out.push(m[1]); };
  if (['Java', 'Kotlin', 'Scala', 'Groovy'].includes(lang)) {
    all(/^\s*import\s+(?:static\s+)?([\w.]+)/gm);
    pkg = (text.match(/^\s*package\s+([\w.]+)/m) || [])[1] || null;
  } else if (lang === 'C#') {
    all(/^\s*(?:global\s+)?using\s+(?:static\s+)?([\w.]+)\s*;/gm);
    pkg = (text.match(/^\s*namespace\s+([\w.]+)/m) || [])[1] || null;
  } else if (lang === 'F#') {
    all(/^\s*open\s+([\w.]+)/gm);
  } else if (lang === 'PHP') {
    all(/^\s*use\s+(?:function\s+|const\s+)?\\?([\w\\]+)/gm);
    pkg = (text.match(/^\s*namespace\s+([\w\\]+)\s*;/m) || [])[1] || null;
  } else if (lang === 'Go') {
    for (const block of text.matchAll(/^import\s*\(([\s\S]*?)\)/gm)) for (const m of block[1].matchAll(/"([^"]+)"/g)) out.push(m[1]);
    all(/^import\s+(?:[\w.]+\s+)?"([^"]+)"/gm);
  } else if (lang === 'Python') {
    all(/^\s*from\s+([.\w]+)\s+import\b/gm);
    all(/^\s*import\s+([\w.]+)/gm);
  } else if (JS_LANGS.has(lang)) {
    all(/\bfrom\s+['"]([^'"]+)['"]/g);
    all(/^\s*import\s+['"]([^'"]+)['"]/gm);
    all(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g);
    all(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g);
  } else if (lang === 'Ruby') {
    all(/^\s*require_relative\s+['"]([^'"]+)['"]/gm);
  } else if (lang === 'Rust') {
    all(/^\s*(?:pub\s+)?use\s+((?:crate|super|self)::[\w:]+)/gm);
  } else if (lang === 'Dart') {
    all(/^\s*import\s+['"]([^'"]+)['"]/gm);
  } else if (lang === 'Elixir') {
    all(/^\s*(?:alias|import)\s+([\w.]+)/gm);
  }
  return { imports: out, pkg };
}
const importSegments = (target) => target.split(/[./\\:]+/).filter((s) => s && s !== '..');

function walk(root, maxFiles) {
  const files = [];
  const dirs = [];
  let truncated = false;
  const stack = [''];
  while (stack.length) {
    const rel = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const e of entries) {
      const childRel = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) continue; // never follow links out of the repo or into loops
      if (e.isDirectory()) {
        const lower = e.name.toLowerCase();
        if (SKIP_DIRS.has(lower) || e.name.endsWith('.xcodeproj') || e.name.endsWith('.egg-info')) continue;
        if (OUTPUT_DIRS.has(lower) && !SOURCE_TREE.test(rel)) continue;
        if (lower === 'storage' && isLaravelStorage(path.join(root, childRel))) continue;
        dirs.push(childRel);
        stack.push(childRel);
      } else if (e.isFile()) {
        if (files.length >= maxFiles) { truncated = true; stack.length = 0; break; }
        files.push(childRel);
      }
    }
  }
  return { files, dirs, truncated };
}

// Laravel's storage/ holds caches, logs and sessions; a Go or Node storage/ package is code.
function isLaravelStorage(full) {
  return ['framework', 'logs'].some((d) => {
    try { return fs.statSync(path.join(full, d)).isDirectory(); } catch { return false; }
  });
}

function commonDir(paths) {
  if (!paths.length) return '';
  let parts = paths[0] ? paths[0].split('/') : [];
  for (const p of paths.slice(1)) {
    const q = p ? p.split('/') : [];
    let i = 0;
    while (i < parts.length && i < q.length && parts[i] === q[i]) i++;
    parts = parts.slice(0, i);
  }
  return parts.join('/');
}
const inside = (file, dir) => !dir || file === dir || file.startsWith(`${dir}/`);
const relTo = (file, dir) => (dir ? file.slice(dir.length + 1) : file);

function emptyUnit(dir) {
  return {
    path: dir || '.', dir, manifests: [], manifestText: '', frameworks: [], languages: {},
    sourceFiles: 0, testFiles: 0, templates: 0, presence: {}, suffix: {}, where: {}, edges: {}, featureDirs: 0,
    domain: { files: 0, withFramework: 0 }, internal: { packages: [], prefixes: new Set(), goModule: null, dirs: new Set() }, files: [],
  };
}
const inc = (obj, key, n = 1) => { obj[key] = (obj[key] || 0) + n; };

function analyseUnit(root, unit, budget) {
  const langs = Object.entries(unit.languages).sort((a, b) => b[1] - a[1]);
  unit.primary = langs.length ? langs[0][0] : null;
  const frontend = JS_LANGS.has(unit.primary) && unit.frameworks.some((f) => WEB_UI_FRAMEWORKS.has(f));
  const parsed = [];
  const byDir = new Map();
  for (const file of unit.files) {
    const rel = relTo(file, unit.dir);
    const relDir = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
    const base = path.posix.basename(rel).replace(/\.blade\.php$/, '').replace(/\.[^.]+$/, '');
    const segs = dirSegments(relDir);
    // The composition root (main, Program, cmd/) wires every layer together: it says nothing about layers or direction.
    const wiring = COMPOSITION_ROOT.test(base) || segs.some((x) => norm(x) === 'cmd');
    const roles = wiring ? new Set() : dirRoles(segs, frontend);
    for (const r of roles) {
      inc(unit.presence, r);
      unit.where[r] = unit.where[r] || {};
      inc(unit.where[r], roleDir(relDir, r, frontend) || './');
    }
    let sr = wiring ? null : suffixRole(base);
    // A command handler in application/ is not an HTTP handler.
    if (sr === 'controller' && /handler$/i.test(base) && roles.size && !roles.has('controller')) sr = null;
    if (sr) {
      inc(unit.suffix, sr);
      if (!byDir.has(relDir)) byDir.set(relDir, new Set());
      byDir.get(relDir).add(sr);
    }
    if (segs.length) unit.internal.dirs.add(norm(segs[0]));
    if (segs.length > 1 && norm(segs[0]) === 'src') unit.internal.dirs.add(norm(segs[1])); // src layout: import allocation, not src
    if (budget.reads <= 0) continue;
    budget.reads--;
    const lang = LANGS[path.posix.extname(file).toLowerCase()];
    const { imports, pkg } = parseImports(lang, readHead(path.join(root, file)));
    if (pkg) unit.internal.packages.push([pkg, lang === 'C#' || lang === 'PHP' ? 1 : 2]);
    const own = new Set(roles);
    if (sr) own.add(sr);
    if (!wiring) parsed.push({ lang, segs, own, sr, imports });
    if (own.has('domain')) {
      unit.domain.files++;
      if (imports.some((t) => FRAMEWORK_IMPORT.test(t) && !/validation/.test(t))) unit.domain.withFramework++;
    }
  }
  unit.internal.prefixes = ownPrefixes(unit.internal.packages);
  const childRoles = new Map();
  for (const file of unit.files) {
    const parts = path.posix.dirname(relTo(file, unit.dir)).split('/');
    for (let i = 1; i < parts.length; i++) {
      const role = parts[i].split('.').map((x) => segRole(x, frontend)).find(Boolean);
      if (!role) continue;
      const parent = parts.slice(0, i).join('/');
      if (!childRoles.has(parent)) childRoles.set(parent, new Set());
      childRoles.get(parent).add(role);
    }
  }
  // Folders whose subfolders play different roles (orders/controller + orders/service, features/x/api + x/components).
  // Count only the innermost, and only three or more: one app root holding controller/ and service/ is layers, not features.
  const roots = [...childRoles.entries()].filter(([, r]) => r.size >= 2).map(([d]) => d);
  const featureRoots = roots.filter((d) => !roots.some((o) => o !== d && o.startsWith(`${d}/`)));
  unit.featureDirs = Math.max([...byDir.values()].filter((x) => x.size >= 2).length, featureRoots.length >= 3 ? featureRoots.length : 0);
  for (const p of parsed) {
    if (!p.own.size) continue;
    const mine = new Set(p.segs.map(norm));
    for (const t of p.imports) {
      if (!isInternal(unit, p.lang, t)) continue;
      const tsegs = importSegments(t);
      // Folders both paths share (com/acme/shop, a feature name) are context, not a layer.
      const shared = new Set(tsegs.map(norm).filter((x) => mine.has(x)));
      const from = dirRoles(p.segs.filter((x) => !shared.has(norm(x))), frontend);
      if (p.sr) from.add(p.sr);
      const to = dirRoles(tsegs.slice(0, -1).filter((x) => !shared.has(norm(x))), frontend);
      const last = tsegs[tsegs.length - 1];
      if (last && !shared.has(norm(last))) {
        const lr = DIR_ROLE.get(norm(last)) || suffixRole(last);
        if (lr) to.add(lr);
      }
      for (const a of from) for (const b of to) if (a !== b && !from.has(b)) inc(unit.edges, `${a}>${b}`);
    }
  }
  delete unit.files;
}

// The unit's own package roots: per group of packages that share their first segments (two for the JVM, one for C# and
// PHP), the longest prefix they all share. org.springframework.samples.petclinic, not org.springframework, so the
// framework's own imports (org.springframework.data.domain) never count as the project's layers.
function ownPrefixes(packages) {
  const groups = new Map();
  for (const [pkg, min] of packages) {
    const segs = pkg.split(/[.\\]/);
    const key = segs.slice(0, min).join('.');
    if (!groups.has(key)) groups.set(key, { min, common: segs });
    const g = groups.get(key);
    let i = 0;
    while (i < g.common.length && i < segs.length && g.common[i] === segs[i]) i++;
    g.common = g.common.slice(0, Math.max(i, min));
  }
  return new Set([...groups.values()].map((g) => g.common.join('.')));
}

function isInternal(unit, lang, t) {
  if (/^\.{1,2}(\/|$)|^\.\w/.test(t) || /^(@|~|#)\//.test(t) || /^src\//.test(t)) return true;
  if (lang === 'Go') return Boolean(unit.internal.goModule && t.startsWith(unit.internal.goModule));
  if (lang === 'Rust') return true; // only crate::, super:: and self:: are collected
  if (lang === 'Ruby') return true; // only require_relative is collected
  if (lang === 'Dart') return Boolean(unit.dartName && t.startsWith(`package:${unit.dartName}/`));
  if (JS_LANGS.has(lang)) return false;
  if (lang === 'Python') return unit.internal.dirs.has(norm(t.split('.')[0]));
  for (const prefix of unit.internal.prefixes) {
    const p = lang === 'PHP' ? prefix.split('.').join('\\') : prefix;
    if (p && (t === p || t.startsWith(`${p}.`) || t.startsWith(`${p}\\`))) return true;
  }
  return false;
}

// The folder roles each style is recognised by; used to tell nested styles from styles in different modules.
const STYLE_ROLES = {
  'ports-and-adapters': ['port', 'adapter', 'domain', 'application', 'infrastructure'],
  mvc: ['controller', 'model', 'view'], layered: ['controller', 'service', 'repository'],
  'feature-modules': ['feature'],
  mvvm: ['viewmodel', 'ui', 'data'], 'component-ui': ['component', 'hook', 'state'],
};

// Two strong styles are "mixed" when most of the second one's folders sit outside the first one's home folder
// (a layered legacy package next to a hexagonal one), not inside it (a hexagonal app's web adapter has controllers).
function isMixed(strong) {
  if (strong.length < 2) return false;
  const homeDirs = Object.keys(strong[0].dirs).map((d) => d.replace(/\/$/, ''));
  if (!homeDirs.length) return false;
  const home = commonDir(homeDirs);
  return strong.slice(1).some((c) => {
    const entries = Object.entries(c.dirs);
    const total = entries.reduce((n, [, k]) => n + k, 0);
    const outside = entries.filter(([d]) => !inside(d.replace(/\/$/, ''), home)).reduce((n, [, k]) => n + k, 0);
    return total > 0 && outside / total >= 0.5;
  });
}

const edge = (u, from, to) => {
  let n = 0;
  for (const a of from) for (const b of to) n += u.edges[`${a}>${b}`] || 0;
  return n;
};
const has = (u, role, minSuffix = 2) => (u.presence[role] || 0) > 0 || (u.suffix[role] || 0) >= minSuffix;

// Scores each style from its evidence. Points, not probabilities: the skill reads the evidence lines.
function scoreStyles(u) {
  const out = [];
  const add = (style, label, score, evidence) => {
    if (score <= 0) return;
    const dirs = {};
    for (const role of STYLE_ROLES[style] || []) for (const [d, n] of Object.entries(u.where[role] || {})) dirs[d] = (dirs[d] || 0) + n;
    out.push({ style, label, score, evidence: evidence.filter(Boolean), dirs });
  };
  const top = (role) => {
    const w = Object.entries(u.where[role] || {}).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([d, n]) => `${d} ${n}`);
    return w.length ? w.join(', ') : `${u.suffix[role] || 0} files named *${SUFFIX_LABEL[role] || role}`;
  };

  // Ports and adapters: hexagonal, clean, onion.
  const portish = has(u, 'port') || has(u, 'adapter');
  const inner = has(u, 'domain', 99) || has(u, 'application');
  const outerish = portish || has(u, 'infrastructure', 99);
  const inward = edge(u, ['adapter', 'infrastructure', 'controller', 'presentation', 'repository'], ['domain', 'application', 'port']);
  const outward = edge(u, ['domain', 'application'], ['adapter', 'infrastructure', 'controller', 'presentation']);
  const inverted = inward > 0 && outward <= inward * 0.1;
  if (inner && outerish) {
    let s = 0;
    const ev = [];
    if (has(u, 'port')) { s += 3; ev.push(`ports: ${top('port')}`); }
    if (has(u, 'adapter')) { s += 3; ev.push(`adapters: ${top('adapter')}`); }
    if (has(u, 'domain', 99)) { s += 2; ev.push(`domain: ${top('domain')}`); }
    if (has(u, 'application')) { s += 2; ev.push(`application or use cases: ${top('application')}`); }
    if (has(u, 'infrastructure', 99)) { s += 2; ev.push(`infrastructure: ${top('infrastructure')}`); }
    if (inverted) { s += 3; ev.push(`imports point inward: outer -> domain/application ${inward}, domain/application -> outer ${outward}`); }
    else if (outward > inward) { s -= 3; ev.push(`imports point outward: domain/application -> outer ${outward}, outer -> inner ${inward}`); }
    if (u.domain.files >= 3) {
      if (u.domain.withFramework <= u.domain.files * 0.1) { s += 1; ev.push(`domain is framework-free (${u.domain.files} files)`); }
      else ev.push(`${u.domain.withFramework} of ${u.domain.files} domain files import a framework or I/O library`);
    }
    add('ports-and-adapters', portish ? 'hexagonal (ports and adapters)' : 'clean or onion (ports and adapters family)', s, ev);
  }

  // MVC.
  const views = (u.presence.view || 0) + (u.suffix.view || 0) + u.templates;
  const mvcFw = u.frameworks.filter((f) => MVC_FRAMEWORKS.has(f));
  if (has(u, 'controller') && (views > 0 || mvcFw.length)) {
    let s = 3;
    const ev = [`controllers: ${top('controller')}`];
    if (has(u, 'model')) { s += 3; ev.push(`models: ${top('model')}`); }
    if (views > 0) { s += 3; ev.push(`views or templates: ${views}`); }
    if (mvcFw.length) { s += 2; ev.push(`MVC framework: ${mvcFw.join(', ')}`); }
    if (edge(u, ['controller'], ['model']) > 0) s += 1;
    add('mvc', 'MVC', s, ev);
  }

  // Layered (N-tier): controller -> service -> repository.
  const middle = has(u, 'service') ? 'service' : !portish && !has(u, 'domain', 99) && has(u, 'application') ? 'application' : null;
  const layers = ['controller', middle, 'repository'].filter((r) => r && has(u, r));
  if (layers.length >= 2) {
    let s = layers.length * 3;
    const ev = layers.map((r) => `${r === 'application' ? 'use cases' : r}: ${top(r)}`);
    const mid = middle ? [middle] : [];
    const down = edge(u, ['controller'], mid) + edge(u, mid, ['repository']);
    const up = edge(u, ['repository'], [...mid, 'controller']) + edge(u, mid, ['controller']);
    const skip = edge(u, ['controller'], ['repository']);
    if (down > 0 && up <= down * 0.2) { s += 2; ev.push(`imports go down the layers ${down} times, up ${up}`); }
    else if (up > down) { s -= 2; ev.push(`imports go up as often as down (${up} up, ${down} down)`); }
    if (skip) ev.push(`controller -> repository ${skip} (skips the service layer)`);
    if (portish) s -= 3;
    if (has(u, 'domain', 99) && has(u, 'application') && has(u, 'infrastructure', 99) && inverted) s -= 3;
    add('layered', `layered (controller -> ${middle === 'application' ? 'use case' : 'service'} -> repository)`, s, ev);
  }

  // MVVM and UI layers (Android, MAUI, WPF, Flutter, React Native).
  if (has(u, 'viewmodel')) {
    let s = 4;
    const ev = [`view models: ${top('viewmodel')}`];
    if (has(u, 'ui')) { s += 2; ev.push(`UI: ${top('ui')}`); }
    if (has(u, 'data', 99) || has(u, 'repository')) { s += 2; ev.push(`data layer: ${has(u, 'data', 99) ? top('data') : top('repository')}`); }
    const fw = u.frameworks.filter((f) => UI_FRAMEWORKS.has(f));
    if (fw.length) { s += 1; ev.push(`UI framework: ${fw.join(', ')}`); }
    const down = edge(u, ['ui', 'viewmodel'], ['data', 'repository', 'application']);
    const up = edge(u, ['data', 'repository'], ['ui', 'viewmodel']);
    if (down > 0 && up <= down * 0.1) { s += 1; ev.push(`imports go UI -> data ${down}, back ${up}`); }
    if (has(u, 'application')) ev.push(`domain layer with use cases: ${top('application')}`);
    add('mvvm', 'MVVM with UI and data layers', s, ev);
  }

  // Feature modules and vertical slices.
  if (u.featureDirs >= 3 || (u.presence.feature || 0) > 0) {
    let s = 0;
    const ev = [];
    if (u.featureDirs >= 3) { s += 4; ev.push(`${u.featureDirs} folders each hold several layers or roles of their own`); }
    if ((u.presence.feature || 0) > 0) { s += 2; ev.push(`feature or module folders: ${top('feature')}`); }
    add('feature-modules', 'feature modules (package by feature, vertical slices)', s, ev);
  }

  // Modular monolith: module boundaries a tool enforces.
  const modTools = u.archTools.filter((t) => ['Spring Modulith', 'Packwerk', 'Nx module boundaries', 'Sheriff', 'eslint-plugin-boundaries'].includes(t));
  if (modTools.length) add('modular-monolith', 'modular monolith', 6 + (u.featureDirs >= 3 ? 2 : 0), [`module boundaries enforced by ${modTools.join(', ')}`]);

  // Component UI (React, Vue, Angular, Svelte front ends).
  const web = u.frameworks.filter((f) => WEB_UI_FRAMEWORKS.has(f));
  if (web.length && (has(u, 'component') || has(u, 'hook', 99))) {
    let s = 3;
    const ev = [`front-end framework: ${web.join(', ')}`];
    if (has(u, 'component')) { s += 3; ev.push(`components: ${top('component')}`); }
    if (has(u, 'hook', 99)) { s += 2; ev.push(`hooks or composables: ${top('hook')}`); }
    if (has(u, 'state', 99)) { s += 1; ev.push(`state store: ${top('state')}`); }
    if (has(u, 'page', 99)) ev.push(`pages or routes: ${top('page')}`);
    if (has(u, 'data', 99)) ev.push(`API clients: ${top('data')}`);
    add('component-ui', 'component UI', s, ev);
  }

  out.sort((a, b) => b.score - a.score);
  const best = out[0] ? out[0].score : 0;
  const second = out[1] ? out[1].score : 0;
  for (const c of out) {
    c.confidence = c.score >= 9 && (c !== out[0] || best >= second * 1.4) ? 'high' : c.score >= 6 ? 'medium' : 'low';
    if (c === out[0] && c.confidence === 'high' && second >= best * 0.8) c.confidence = 'medium';
  }
  // A runner-up is never more certain than the leader: when two styles score close, both are a judgement call.
  const RANK = { low: 0, medium: 1, high: 2 };
  for (const c of out.slice(1)) if (RANK[c.confidence] > RANK[out[0].confidence]) c.confidence = out[0].confidence;
  if (!out.length || best < 6) {
    const small = u.sourceFiles <= 30;
    out.unshift({
      style: 'small', label: small ? 'small or flat (no layers to enforce)' : 'no clear layering', score: 0,
      confidence: small ? 'high' : 'low',
      evidence: [`${u.sourceFiles} source files; no consistent layer folders or file roles`],
    });
  }
  return out.filter((c) => c.style === 'small' || c.score >= 4);
}

function patterns(u) {
  const p = [];
  if (has(u, 'aggregate') || has(u, 'valueobject')) p.push('DDD building blocks (aggregates, value objects)');
  if (has(u, 'command') && has(u, 'query')) p.push('CQRS (separate commands and queries)');
  if (has(u, 'event', 3)) p.push('events or messaging (listeners, consumers)');
  return p;
}

function detect(root, opts = {}) {
  const maxFiles = opts.maxFiles || 20000;
  const { files, dirs, truncated } = walk(root, maxFiles);
  const report = { root, files: files.length, truncated, units: [], standards: { docs: [], adrs: [], lint: [], archTests: [], ci: [] } };

  // Units. A solution ecosystem's build files make one unit at the folder they share; any other build file starts a
  // unit of its own, except one in a test or fixture folder (ignored), a package.json that only marks a folder, one
  // beside a solution's project file (an ASP.NET project's asset package.json), and one in src/ under a package of
  // the same ecosystem. Each file belongs to the deepest unit holding it.
  const dirOf = (f) => (path.posix.dirname(f) === '.' ? '' : path.posix.dirname(f));
  const manifestFiles = [];
  const manifestText = new Map();
  const solutionDirs = {};
  const packageDirs = {};
  for (const f of files) {
    const hit = MANIFESTS.find(([re]) => re.test(path.posix.basename(f)));
    if (!hit) continue;
    const eco = hit[1];
    if (SOLUTION_ECOS.has(eco)) (solutionDirs[eco] = solutionDirs[eco] || []).push(dirOf(f));
    else if (TEST_FILE.test(f)) continue;
    else {
      manifestText.set(f, readHead(path.join(root, f), 262144));
      if (eco !== 'node' || declaresPackage(manifestText.get(f))) (packageDirs[eco] = packageDirs[eco] || new Set()).add(dirOf(f));
    }
    manifestFiles.push([f, eco]);
  }
  const besideSolution = new Set(Object.values(solutionDirs).flat());
  const unitMap = new Map();
  const addUnit = (dir) => { if (!unitMap.has(dir)) unitMap.set(dir, emptyUnit(dir)); };
  for (const ds of Object.values(solutionDirs)) addUnit(commonDir(ds));
  for (const ds of Object.values(packageDirs)) {
    for (const d of ds) {
      if (besideSolution.has(d)) continue;
      if (path.posix.basename(d) === 'src' && ds.has(dirOf(d))) continue;
      addUnit(d);
    }
  }
  addUnit('');
  const unitDirs = [...unitMap.keys()].sort((a, b) => b.length - a.length);
  const unitOf = (f) => unitMap.get(unitDirs.find((d) => inside(f, d)));

  for (const [f, eco] of manifestFiles) {
    const u = unitOf(f);
    u.manifests.push(relTo(f, u.dir) || f);
    const text = manifestText.has(f) ? manifestText.get(f) : readHead(path.join(root, f), 262144);
    u.manifestText += `\n${text}`;
    for (const [name, e, re] of FRAMEWORKS) if (e === eco && re.test(text) && !u.frameworks.includes(name)) u.frameworks.push(name);
    if (eco === 'go') u.internal.goModule = u.internal.goModule || (text.match(/^module\s+(\S+)/m) || [])[1] || null;
    if (eco === 'dart') u.dartName = u.dartName || (text.match(/^name:\s*(\S+)/m) || [])[1] || null;
  }

  for (const f of files) {
    const name = path.posix.basename(f);
    const ext = path.posix.extname(f).toLowerCase();
    const u = unitOf(f);
    if (name === 'AndroidManifest.xml' && !u.frameworks.includes('Android')) u.frameworks.push('Android');
    if (TEMPLATE_EXT.test(name) || (ext === '.html' && dirRoles(dirSegments(path.posix.dirname(relTo(f, u.dir)))).has('view'))) u.templates++;
    const lang = LANGS[ext];
    if (!lang || /\.d\.ts$|\.min\.js$/.test(name) || TEMPLATE_EXT.test(name)) continue;
    inc(u.languages, lang);
    if (TEST_FILE.test(f)) { u.testFiles++; continue; }
    u.sourceFiles++;
    u.files.push(f);
  }

  // Existing standards.
  const fileSet = new Set(files);
  const dirSet = new Set(dirs);
  const s = report.standards;
  for (const d of DOC_FILES) if (fileSet.has(d)) s.docs.push(d);
  for (const d of DOC_DIRS) if (dirSet.has(d)) s.docs.push(`${d}/`);
  for (const d of dirs) {
    if (!ADR_DIR.test(d)) continue;
    const n = files.filter((f) => path.posix.dirname(f) === d && /\.md$/i.test(f)).length;
    if (n) s.adrs.push(`${d}/ (${n})`);
  }
  const archTools = new Set();
  for (const u of unitMap.values()) {
    for (const [tool, re] of ARCH_TOOLS) if (!['depguard', 'Nx module boundaries'].includes(tool) && re.test(u.manifestText)) archTools.add(tool);
  }
  for (const f of files) {
    const name = path.posix.basename(f);
    if (LINT_FILE.test(name)) s.lint.push(f);
    if (CI_FILE.test(f)) s.ci.push(f);
    for (const [re, tool] of ARCH_FILES) if (re.test(name)) archTools.add(tool);
    if (/^\.golangci\./.test(name) && /depguard/.test(readHead(path.join(root, f)))) archTools.add('depguard');
    if (/^(\.eslintrc|eslint\.config|nx\.json)/.test(name)) {
      const text = readHead(path.join(root, f));
      for (const [tool, re] of ARCH_TOOLS) if (re.test(text) && !['Deptrac', 'depguard'].includes(tool)) archTools.add(tool);
    }
    if (name === 'package.yml' && fileSet.has('packwerk.yml')) archTools.add('Packwerk');
  }
  s.archTests = [...archTools].sort();
  for (const u of unitMap.values()) u.archTools = s.archTests;
  s.lint = s.lint.slice(0, 12);

  const budget = { reads: opts.maxReads || 4000 };
  // Units with almost no code are noise, unless nothing bigger exists. So is a workspace root's own handful of scripts
  // once its packages are units of their own: a unit holding other units needs ten source files of its own.
  const all = [...unitMap.values()].sort((a, b) => b.sourceFiles - a.sourceFiles);
  const holdsUnits = (u) => unitDirs.some((d) => d !== u.dir && inside(d, u.dir));
  const units = all.filter((u) => u.sourceFiles >= (holdsUnits(u) ? 10 : 3));
  if (!units.length) units.push(all[0]);
  for (const u of units.slice(0, 6)) {
    analyseUnit(root, u, budget);
    u.styles = scoreStyles(u);
    u.patterns = patterns(u);
    // Hexagonal rules (the Java pack's section 2) apply to ports-and-adapters code only: everywhere, in some folders, or nowhere.
    const strong = u.styles.filter((c) => c.style !== 'small' && c.confidence !== 'low');
    const pa = strong.find((c) => c.style === 'ports-and-adapters');
    u.mixed = isMixed(strong);
    // A domain/ folder of entities in an N-tier or MVC app is not hexagonal: the rules apply where ports and adapters
    // lead, or in their own modules next to the leading style, never by default because the candidate scored medium.
    if (!pa) u.hexagonalRules = 'no';
    else if (pa === strong[0]) u.hexagonalRules = u.mixed ? 'some' : 'yes';
    else u.hexagonalRules = isMixed([strong[0], pa]) ? 'some' : 'no';
    report.units.push({
      path: u.path, primary: u.primary, languages: u.languages, frameworks: u.frameworks, manifests: u.manifests.slice(0, 8),
      sourceFiles: u.sourceFiles, testFiles: u.testFiles, styles: u.styles.map(({ dirs, ...c }) => c), patterns: u.patterns,
      mixed: u.mixed, hexagonalRules: u.hexagonalRules, edges: u.edges, presence: u.presence, suffix: u.suffix, domain: u.domain,
    });
  }
  report.omittedUnits = units.slice(6).map((u) => u.path);
  report.readsTruncated = budget.reads <= 0;
  return report;
}

function stackLine(u) {
  const langs = Object.entries(u.languages).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l]) => l);
  return [langs.join(', ') || 'no source', u.frameworks.join(', ')].filter(Boolean).join('; ');
}

const HEX = { yes: 'yes', some: 'only in its ports-and-adapters folders', no: 'no' };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function format(r) {
  const lines = [`standards-detect: ${r.files} files read-only${r.truncated ? ' (stopped at the file limit; pass --max-files)' : ''}`, ''];
  for (const u of r.units) {
    lines.push(`Unit ${u.path}: ${stackLine(u)} - ${plural(u.sourceFiles, 'source file')}, ${plural(u.testFiles, 'test file')}`);
    const [lead, ...rest] = u.styles;
    if (lead) {
      lines.push(`  Architecture: ${lead.label} - ${lead.confidence} confidence`);
      for (const e of lead.evidence) lines.push(`    - ${e}`);
    }
    for (const c of rest) lines.push(`  Also: ${c.label} - ${c.confidence}${c.evidence[0] ? ` (${c.evidence[0]})` : ''}`);
    if (u.mixed) lines.push('  More than one style: check whether they live in different modules (record a style per module) or nest (layers inside features).');
    if (u.patterns.length) lines.push(`  Patterns: ${u.patterns.join('; ')}`);
    lines.push(`  Hexagonal rules apply: ${HEX[u.hexagonalRules]}`);
    lines.push('');
  }
  if (r.omittedUnits.length) {
    const more = r.omittedUnits.length - 8;
    lines.push(`Not analysed (smaller units): ${r.omittedUnits.slice(0, 8).join(', ')}${more > 0 ? ` and ${more} more` : ''}`, '');
  }
  const s = r.standards;
  lines.push('Existing standards:');
  lines.push(`  Docs and agent rules: ${s.docs.join(', ') || 'none found'}`);
  lines.push(`  ADRs: ${s.adrs.join(', ') || 'none found'}`);
  lines.push(`  Lint and format: ${s.lint.join(', ') || 'none found'}`);
  lines.push(`  Architecture tests: ${s.archTests.join(', ') || 'none found'}`);
  lines.push(`  CI: ${s.ci.join(', ') || 'none found'}`);
  lines.push('', 'Evidence, not a verdict: read a few files per layer to confirm before drafting.');
  return lines.join('\n');
}

function brief(r) {
  return r.units.map((u) => {
    const lead = u.styles[0];
    return `${u.path} (${stackLine(u)}): ${lead ? `${lead.label}, ${lead.confidence} confidence` : 'unknown'}${u.mixed ? ', mixed' : ''}; hexagonal rules apply: ${HEX[u.hexagonalRules]}`;
  }).join('\n');
}

function main(argv) {
  let root = process.cwd();
  let mode = 'text';
  let maxFiles;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') root = path.resolve(argv[++i] || '');
    else if (argv[i] === '--json') mode = 'json';
    else if (argv[i] === '--brief') mode = 'brief';
    else if (argv[i] === '--max-files') maxFiles = Number(argv[++i]);
    else { process.stderr.write(`standards-detect: unknown argument ${argv[i]}\n`); return 2; }
  }
  try {
    if (!fs.statSync(root).isDirectory()) throw new Error('not a directory');
  } catch (e) {
    process.stderr.write(`standards-detect: can't read ${root}: ${e.message}\n`);
    return 2;
  }
  try {
    const r = detect(root, { maxFiles: Number.isFinite(maxFiles) && maxFiles > 0 ? maxFiles : undefined });
    process.stdout.write(`${mode === 'json' ? JSON.stringify(r, null, 2) : mode === 'brief' ? brief(r) : format(r)}\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`standards-detect: couldn't run: ${e.message}\n`);
    return 2;
  }
}

module.exports = { detect, format, brief, parseImports, suffixRole, words };

if (require.main === module) process.exit(main(process.argv.slice(2)));
