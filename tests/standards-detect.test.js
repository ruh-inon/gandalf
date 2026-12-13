'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, '..', 'skills', 'standards-detect', 'standards-detect.js');
const { detect, format, suffixRole, parseImports } = require(SCRIPT);

const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

function repo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'standards-detect-'));
  made.push(dir);
  for (const [file, text] of Object.entries(files)) {
    const full = path.join(dir, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  }
  return dir;
}
// Every path under dir with its size and mtime, without following links.
function snapshot(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const p = path.join(rel, e.name);
    const st = fs.lstatSync(path.join(dir, p));
    out.push(`${p} ${st.size} ${st.mtimeMs}`);
    if (e.isDirectory()) out.push(...snapshot(dir, p));
  }
  return out.sort();
}
const run = (dir, args = []) => spawnSync('node', [SCRIPT, '--root', dir, ...args], { encoding: 'utf8' });
const lead = (unit) => unit.styles[0];
const styles = (unit) => unit.styles.map((s) => s.style);
const java = (pkg, imports = [], body = 'class X {}') => `package ${pkg};\n\n${imports.map((i) => `import ${i};`).join('\n')}\n\n${body}\n`;

const SPRING_POM = '<project><dependencies><dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency></dependencies></project>\n';
const J = 'src/main/java/com/acme/shop';

const LAYERED = {
  'pom.xml': SPRING_POM,
  [`${J}/ShopApplication.java`]: java('com.acme.shop', ['org.springframework.boot.autoconfigure.SpringBootApplication']),
  [`${J}/controller/OrderController.java`]: java('com.acme.shop.controller', ['com.acme.shop.service.OrderService', 'com.acme.shop.model.Order', 'org.springframework.web.bind.annotation.RestController']),
  [`${J}/controller/CustomerController.java`]: java('com.acme.shop.controller', ['com.acme.shop.service.CustomerService', 'com.acme.shop.model.Customer']),
  [`${J}/service/OrderService.java`]: java('com.acme.shop.service', ['com.acme.shop.repository.OrderRepository', 'com.acme.shop.model.Order', 'org.springframework.stereotype.Service']),
  [`${J}/service/CustomerService.java`]: java('com.acme.shop.service', ['com.acme.shop.repository.CustomerRepository', 'com.acme.shop.model.Customer']),
  [`${J}/repository/OrderRepository.java`]: java('com.acme.shop.repository', ['com.acme.shop.model.Order', 'org.springframework.data.jpa.repository.JpaRepository']),
  [`${J}/repository/CustomerRepository.java`]: java('com.acme.shop.repository', ['com.acme.shop.model.Customer']),
  [`${J}/model/Order.java`]: java('com.acme.shop.model', ['jakarta.persistence.Entity']),
  [`${J}/model/Customer.java`]: java('com.acme.shop.model', ['jakarta.persistence.Entity']),
  'src/test/java/com/acme/shop/service/OrderServiceTest.java': java('com.acme.shop.service', ['org.junit.jupiter.api.Test']),
};

const H = 'src/main/java/com/acme/order';
const HEXAGONAL = {
  'pom.xml': SPRING_POM,
  [`${H}/domain/model/Order.java`]: java('com.acme.order.domain.model'),
  [`${H}/domain/model/OrderId.java`]: java('com.acme.order.domain.model'),
  [`${H}/domain/model/Money.java`]: java('com.acme.order.domain.model', ['java.math.BigDecimal']),
  [`${H}/application/port/in/PlaceOrderUseCase.java`]: java('com.acme.order.application.port.in', ['com.acme.order.domain.model.Order']),
  [`${H}/application/port/out/LoadOrderPort.java`]: java('com.acme.order.application.port.out', ['com.acme.order.domain.model.Order']),
  [`${H}/application/port/out/SaveOrderPort.java`]: java('com.acme.order.application.port.out', ['com.acme.order.domain.model.Order']),
  [`${H}/application/service/PlaceOrderService.java`]: java('com.acme.order.application.service', ['com.acme.order.application.port.in.PlaceOrderUseCase', 'com.acme.order.application.port.out.LoadOrderPort', 'com.acme.order.domain.model.Order']),
  [`${H}/adapter/in/web/OrderController.java`]: java('com.acme.order.adapter.in.web', ['com.acme.order.application.port.in.PlaceOrderUseCase', 'org.springframework.web.bind.annotation.RestController']),
  [`${H}/adapter/out/persistence/OrderPersistenceAdapter.java`]: java('com.acme.order.adapter.out.persistence', ['com.acme.order.application.port.out.LoadOrderPort', 'com.acme.order.domain.model.Order']),
  [`${H}/adapter/out/persistence/OrderJpaEntity.java`]: java('com.acme.order.adapter.out.persistence', ['jakarta.persistence.Entity']),
};

test('a Spring Boot app built in layers is layered, and hexagonal rules do not apply', () => {
  const r = detect(repo(LAYERED));
  assert.strictEqual(r.units.length, 1);
  const u = r.units[0];
  assert.deepStrictEqual(u.frameworks, ['Spring Boot']);
  assert.strictEqual(lead(u).style, 'layered', JSON.stringify(u.styles));
  assert.strictEqual(lead(u).confidence, 'high');
  assert.ok(!styles(u).includes('ports-and-adapters'), 'no ports, adapters or domain: never call it hexagonal');
  assert.strictEqual(u.hexagonalRules, 'no');
  assert.ok(u.edges['controller>service'] >= 2 && u.edges['service>repository'] >= 2, JSON.stringify(u.edges));
  assert.strictEqual(u.testFiles, 1);
});

test('a Spring Boot app with ports and adapters is hexagonal, with imports pointing inward', () => {
  const u = detect(repo(HEXAGONAL)).units[0];
  assert.strictEqual(lead(u).style, 'ports-and-adapters', JSON.stringify(u.styles));
  assert.strictEqual(lead(u).confidence, 'high');
  assert.match(lead(u).label, /hexagonal/);
  assert.ok(lead(u).evidence.some((e) => /imports point inward/.test(e)), lead(u).evidence.join('\n'));
  assert.ok(lead(u).evidence.some((e) => /domain is framework-free/.test(e)));
  assert.strictEqual(u.hexagonalRules, 'yes');
});

test('a domain that imports outer layers counts against ports and adapters', () => {
  const leaky = { ...HEXAGONAL };
  for (const f of ['Order', 'OrderId', 'Money']) {
    leaky[`${H}/domain/model/${f}.java`] = java('com.acme.order.domain.model', ['com.acme.order.adapter.out.persistence.OrderJpaEntity', 'com.acme.order.adapter.in.web.OrderController', 'jakarta.persistence.Entity']);
  }
  const u = detect(repo(leaky)).units[0];
  const pa = u.styles.find((s) => s.style === 'ports-and-adapters');
  assert.ok(pa.evidence.some((e) => /import a framework/.test(e)), pa.evidence.join('\n'));
  assert.ok(pa.score < detect(repo(HEXAGONAL)).units[0].styles[0].score);
});

test('a codebase moving from layers to hexagonal shows both, with where each lives', () => {
  const mixed = { ...LAYERED, ...HEXAGONAL };
  const u = detect(repo(mixed)).units[0];
  assert.ok(styles(u).includes('layered') && styles(u).includes('ports-and-adapters'), JSON.stringify(u.styles));
  const pa = u.styles.find((s) => s.style === 'ports-and-adapters');
  assert.ok(pa.evidence.some((e) => e.includes('order/')), 'evidence names the folders, so the skill can record a style per module');
  assert.strictEqual(u.mixed, true);
  assert.strictEqual(u.hexagonalRules, 'some', 'hexagonal rules only for the hexagonal folders');
});

test('Laravel is MVC', () => {
  const u = detect(repo({
    'composer.json': '{"require": {"laravel/framework": "^11.0"}, "autoload": {"psr-4": {"App\\\\": "app/"}}}\n',
    'app/Http/Controllers/OrderController.php': '<?php\nnamespace App\\Http\\Controllers;\n\nuse App\\Models\\Order;\nuse App\\Http\\Requests\\StoreOrderRequest;\n',
    'app/Http/Controllers/CustomerController.php': '<?php\nnamespace App\\Http\\Controllers;\n\nuse App\\Models\\Customer;\n',
    'app/Http/Requests/StoreOrderRequest.php': '<?php\nnamespace App\\Http\\Requests;\n',
    'app/Models/Order.php': '<?php\nnamespace App\\Models;\n\nuse Illuminate\\Database\\Eloquent\\Model;\n',
    'app/Models/Customer.php': '<?php\nnamespace App\\Models;\n',
    'resources/views/orders/index.blade.php': '<h1>Orders</h1>\n',
    'resources/views/orders/show.blade.php': '<h1>Order</h1>\n',
    'routes/web.php': '<?php\n',
    'tests/Feature/OrderTest.php': '<?php\n',
  })).units[0];
  assert.strictEqual(u.primary, 'PHP');
  assert.deepStrictEqual(u.frameworks, ['Laravel']);
  assert.strictEqual(lead(u).style, 'mvc', JSON.stringify(u.styles));
  assert.strictEqual(lead(u).confidence, 'high');
  assert.strictEqual(u.hexagonalRules, 'no');
});

test('Django apps are MVC with feature modules', () => {
  const app = (name) => ({
    [`${name}/models.py`]: 'from django.db import models\n',
    [`${name}/views.py`]: `from django.shortcuts import render\nfrom ${name}.models import Thing\n`,
    [`${name}/urls.py`]: `from ${name} import views\n`,
  });
  const u = detect(repo({
    'requirements.txt': 'Django==5.1\n', 'manage.py': 'import django\n',
    ...app('orders'), ...app('customers'), ...app('billing'),
    'templates/orders/list.html': '<ul></ul>\n',
  })).units[0];
  assert.strictEqual(lead(u).style, 'mvc', JSON.stringify(u.styles));
  assert.ok(styles(u).includes('feature-modules'));
});

test('an Android app in Kotlin is MVVM with UI and data layers', () => {
  const K = 'app/src/main/java/com/acme/notes';
  const kt = (pkg, imports = []) => `package ${pkg}\n\n${imports.map((i) => `import ${i}`).join('\n')}\n`;
  const u = detect(repo({
    'settings.gradle.kts': 'include(":app")\n',
    'app/build.gradle.kts': 'plugins { id("com.android.application") }\ndependencies { implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.0") }\n',
    'app/src/main/AndroidManifest.xml': '<manifest/>\n',
    [`${K}/ui/notes/NotesScreen.kt`]: kt('com.acme.notes.ui.notes', ['androidx.compose.runtime.Composable']),
    [`${K}/ui/notes/NotesViewModel.kt`]: kt('com.acme.notes.ui.notes', ['com.acme.notes.data.repository.NotesRepository', 'androidx.lifecycle.ViewModel']),
    [`${K}/ui/detail/DetailScreen.kt`]: kt('com.acme.notes.ui.detail'),
    [`${K}/ui/detail/DetailViewModel.kt`]: kt('com.acme.notes.ui.detail', ['com.acme.notes.data.repository.NotesRepository']),
    [`${K}/data/repository/NotesRepository.kt`]: kt('com.acme.notes.data.repository', ['com.acme.notes.data.local.NoteDao']),
    [`${K}/data/local/NoteDao.kt`]: kt('com.acme.notes.data.local'),
    [`${K}/data/local/NoteEntity.kt`]: kt('com.acme.notes.data.local'),
    'app/src/test/java/com/acme/notes/ui/notes/NotesViewModelTest.kt': kt('com.acme.notes.ui.notes'),
  })).units[0];
  assert.strictEqual(u.primary, 'Kotlin');
  assert.ok(u.frameworks.includes('Android'));
  assert.strictEqual(lead(u).style, 'mvvm', JSON.stringify(u.styles));
  assert.strictEqual(lead(u).confidence, 'high');
  assert.ok(!styles(u).includes('ports-and-adapters'));
});

test('a Go REST service in cmd/ and internal/ is layered; main.go wiring does not count as a skipped layer', () => {
  const go = (pkg, imports) => `package ${pkg}\n\nimport (\n${imports.map((i) => `\t"${i}"`).join('\n')}\n)\n`;
  const M = 'github.com/acme/shop/internal';
  const u = detect(repo({
    'go.mod': 'module github.com/acme/shop\n\ngo 1.23\n\nrequire github.com/go-chi/chi/v5 v5.1.0\n',
    'cmd/api/main.go': go('main', [`${M}/handler`, `${M}/service`, `${M}/store`]),
    'internal/handler/order.go': go('handler', ['net/http', `${M}/service`]),
    'internal/handler/customer.go': go('handler', ['net/http', `${M}/service`]),
    'internal/service/order.go': go('service', [`${M}/store`]),
    'internal/service/customer.go': go('service', [`${M}/store`]),
    'internal/store/order.go': go('store', ['database/sql']),
    'internal/store/customer.go': go('store', ['database/sql']),
    'internal/handler/order_test.go': go('handler', ['testing']),
  })).units[0];
  assert.strictEqual(u.primary, 'Go');
  assert.deepStrictEqual(u.frameworks, ['Chi']);
  assert.strictEqual(lead(u).style, 'layered', JSON.stringify(u.styles));
  assert.ok(!lead(u).evidence.some((e) => /skips the service layer/.test(e)), lead(u).evidence.join('\n'));
});

test('a .NET solution with Domain, Application, Infrastructure and Api projects is clean architecture', () => {
  const cs = (ns, usings = []) => `${usings.map((u) => `using ${u};`).join('\n')}\n\nnamespace ${ns};\n\npublic class X {}\n`;
  const u = detect(repo({
    'Shop.sln': 'Microsoft Visual Studio Solution File\n',
    'src/Shop.Domain/Shop.Domain.csproj': '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
    'src/Shop.Domain/Orders/Order.cs': cs('Shop.Domain.Orders', ['System']),
    'src/Shop.Domain/Orders/OrderLine.cs': cs('Shop.Domain.Orders'),
    'src/Shop.Domain/Orders/IOrderRepository.cs': cs('Shop.Domain.Orders'),
    'src/Shop.Application/Shop.Application.csproj': '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
    'src/Shop.Application/Orders/PlaceOrderHandler.cs': cs('Shop.Application.Orders', ['Shop.Domain.Orders']),
    'src/Shop.Application/Orders/GetOrderQuery.cs': cs('Shop.Application.Orders', ['Shop.Domain.Orders']),
    'src/Shop.Infrastructure/Shop.Infrastructure.csproj': '<Project Sdk="Microsoft.NET.Sdk"><ItemGroup><PackageReference Include="Microsoft.EntityFrameworkCore" /></ItemGroup></Project>\n',
    'src/Shop.Infrastructure/Persistence/OrderRepository.cs': cs('Shop.Infrastructure.Persistence', ['Shop.Domain.Orders', 'Microsoft.EntityFrameworkCore']),
    'src/Shop.Infrastructure/Persistence/ShopDbContext.cs': cs('Shop.Infrastructure.Persistence', ['Microsoft.EntityFrameworkCore']),
    'src/Shop.Api/Shop.Api.csproj': '<Project Sdk="Microsoft.NET.Sdk.Web"></Project>\n',
    'src/Shop.Api/Controllers/OrdersController.cs': cs('Shop.Api.Controllers', ['Shop.Application.Orders']),
    'src/Shop.Api/Program.cs': cs('Shop.Api', ['Shop.Infrastructure.Persistence', 'Shop.Application.Orders']),
  }));
  assert.strictEqual(u.units.length, 1, 'one solution, one unit');
  const unit = u.units[0];
  assert.ok(unit.frameworks.includes('ASP.NET Core') && unit.frameworks.includes('Entity Framework Core'));
  assert.strictEqual(lead(unit).style, 'ports-and-adapters', JSON.stringify(unit.styles));
  assert.match(lead(unit).label, /clean or onion/);
  assert.ok(lead(unit).evidence.some((e) => /imports point inward/.test(e)), lead(unit).evidence.join('\n'));
});

test('an N-tier .NET app with a Domain folder of entities is not hexagonal, and no runner-up outranks the leader', () => {
  const cs = (ns, usings = []) => `${usings.map((u) => `using ${u};`).join('\n')}\n\nnamespace ${ns};\n\npublic class X {}\n`;
  const u = detect(repo({
    'Shop.sln': 'Microsoft Visual Studio Solution File\n',
    'src/Shop.Core/Shop.Core.csproj': '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
    'src/Shop.Core/Domain/Order.cs': cs('Shop.Core.Domain'),
    'src/Shop.Core/Domain/Customer.cs': cs('Shop.Core.Domain'),
    'src/Shop.Core/Domain/Product.cs': cs('Shop.Core.Domain'),
    'src/Shop.Core/Infrastructure/Engine.cs': cs('Shop.Core.Infrastructure', ['Shop.Core.Domain']),
    'src/Shop.Core/Infrastructure/TypeFinder.cs': cs('Shop.Core.Infrastructure', ['Shop.Core.Domain']),
    'src/Shop.Data/Shop.Data.csproj': '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
    'src/Shop.Data/EntityRepository.cs': cs('Shop.Data', ['Shop.Core.Domain']),
    'src/Shop.Data/OrderRepository.cs': cs('Shop.Data', ['Shop.Core.Domain']),
    'src/Shop.Services/Shop.Services.csproj': '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
    'src/Shop.Services/Orders/OrderService.cs': cs('Shop.Services.Orders', ['Shop.Core.Domain', 'Shop.Data']),
    'src/Shop.Services/Customers/CustomerService.cs': cs('Shop.Services.Customers', ['Shop.Core.Domain', 'Shop.Data']),
    'src/Shop.Web/Shop.Web.csproj': '<Project Sdk="Microsoft.NET.Sdk.Web"></Project>\n',
    'src/Shop.Web/Controllers/OrderController.cs': cs('Shop.Web.Controllers', ['Shop.Services.Orders', 'Shop.Core.Domain']),
    'src/Shop.Web/Controllers/CustomerController.cs': cs('Shop.Web.Controllers', ['Shop.Services.Customers', 'Shop.Core.Domain']),
    'src/Shop.Web/Models/OrderModel.cs': cs('Shop.Web.Models'),
    'src/Shop.Web/Views/Order/Index.cshtml': '<h1>Orders</h1>\n',
    'src/Shop.Web/Views/Customer/Index.cshtml': '<h1>Customers</h1>\n',
  })).units[0];
  assert.notStrictEqual(lead(u).style, 'ports-and-adapters', JSON.stringify(u.styles));
  assert.ok(styles(u).includes('ports-and-adapters'), 'the candidate is still reported as evidence');
  assert.strictEqual(u.hexagonalRules, 'no', 'a medium runner-up never switches hexagonal rules on');
  const rank = { low: 0, medium: 1, high: 2 };
  for (const c of u.styles.slice(1)) assert.ok(rank[c.confidence] <= rank[lead(u).confidence], `${c.style} ${c.confidence} vs leader ${lead(u).confidence}`);
});

test("a JVM unit's own packages are its longest shared prefix, so framework and shared-library imports aren't layers", () => {
  const files = { ...LAYERED };
  files[`${J}/controller/OrderController.java`] = java('com.acme.shop.controller', [
    'com.acme.shop.service.OrderService', 'com.acme.platform.domain.Money', 'com.acme.platform.data.repository.Paging',
  ]);
  const u = detect(repo(files)).units[0];
  assert.ok(!u.edges['controller>domain'] && !u.edges['controller>data'], JSON.stringify(u.edges));
  assert.ok(u.edges['controller>service'] > 0, 'its own imports still count');
});

test('a React front end is component UI', () => {
  const u = detect(repo({
    'package.json': '{"dependencies": {"react": "^19.0.0"}}\n',
    'src/components/Button.tsx': "import React from 'react';\n",
    'src/components/Card.tsx': "import { Button } from './Button';\n",
    'src/hooks/useOrders.ts': "import { api } from '../lib/api';\n",
    'src/features/orders/OrderList.tsx': "import { Card } from '../../components/Card';\nimport { useOrders } from '../../hooks/useOrders';\n",
    'src/store/orders.ts': '',
  })).units[0];
  assert.strictEqual(lead(u).style, 'component-ui', JSON.stringify(u.styles));
  assert.ok(!styles(u).includes('layered'), 'a Redux store folder is state, not a repository layer');
});

test('a few flat files are small: no layers to enforce', () => {
  const u = detect(repo({ 'pyproject.toml': '[project]\nname = "tool"\n', 'tool.py': 'import sys\n', 'utils.py': '', 'cli.py': 'import tool\n' })).units[0];
  assert.strictEqual(lead(u).style, 'small');
  assert.strictEqual(lead(u).confidence, 'high');
  assert.strictEqual(u.hexagonalRules, 'no');
});

test('each stack in a repo is its own unit', () => {
  const r = detect(repo({
    'api/go.mod': 'module github.com/acme/api\n',
    'api/internal/handler/a.go': 'package handler\n', 'api/internal/service/a.go': 'package service\n', 'api/internal/store/a.go': 'package store\n',
    'web/package.json': '{"dependencies": {"react": "^19.0.0"}}\n',
    'web/src/components/A.tsx': '', 'web/src/components/B.tsx': '', 'web/src/hooks/useA.ts': '',
  }));
  assert.deepStrictEqual(r.units.map((u) => u.path).sort(), ['api', 'web']);
  assert.strictEqual(r.units.find((u) => u.path === 'api').primary, 'Go');
});

test("a full-stack repo's backend and frontend are two units, not one at the root with both stacks", () => {
  const py = (imports) => imports.map((i) => `from ${i} import x`).join('\n') + '\n';
  const r = detect(repo({
    // Workspace roots at the top: tooling only, no code of their own beyond a script or two.
    'package.json': '{"name": "shop", "private": true, "workspaces": ["frontend", "packages/*"]}\n',
    'pyproject.toml': '[tool.uv.workspace]\nmembers = ["backend"]\n',
    'scripts/release.py': 'import sys\n',
    'backend/pyproject.toml': '[project]\nname = "app"\ndependencies = ["fastapi>=0.115"]\n',
    'backend/app/api/routes/orders.py': py(['app.services.orders']), 'backend/app/api/routes/users.py': py(['app.services.users']),
    'backend/app/services/orders.py': py(['app.repositories.orders']), 'backend/app/services/users.py': py(['app.repositories.users']),
    'backend/app/repositories/orders.py': py(['sqlmodel']), 'backend/app/repositories/users.py': py(['sqlmodel']),
    'frontend/package.json': '{"name": "frontend", "dependencies": {"react": "^19.0.0"}}\n',
    'frontend/src/components/Button.tsx': '', 'frontend/src/components/Card.tsx': '', 'frontend/src/hooks/useOrders.ts': '',
    // A marker package.json is not a package, and a fixture's build file is not the repo's.
    'frontend/src/esm/package.json': '{"type": "module"}\n',
    'backend/tests/fixtures/legacy/composer.json': '{"require": {"laravel/framework": "^11.0"}}\n',
  }));
  assert.deepStrictEqual(r.units.map((u) => u.path).sort(), ['backend', 'frontend']);
  const backend = r.units.find((u) => u.path === 'backend');
  const frontend = r.units.find((u) => u.path === 'frontend');
  assert.deepStrictEqual(backend.frameworks, ['FastAPI']);
  assert.strictEqual(lead(backend).style, 'layered', JSON.stringify(backend.styles));
  assert.deepStrictEqual(frontend.frameworks, ['React']);
  assert.strictEqual(lead(frontend).style, 'component-ui', JSON.stringify(frontend.styles));
});

test("an ASP.NET project's asset package.json stays in its solution's unit", () => {
  const cs = (ns) => `namespace ${ns};\n\npublic class X {}\n`;
  const r = detect(repo({
    'Shop.sln': 'Microsoft Visual Studio Solution File\n',
    'src/Shop.Core/Shop.Core.csproj': '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
    'src/Shop.Core/Orders/Order.cs': cs('Shop.Core.Orders'), 'src/Shop.Core/Orders/Customer.cs': cs('Shop.Core.Orders'),
    'src/Shop.Web/Shop.Web.csproj': '<Project Sdk="Microsoft.NET.Sdk.Web"></Project>\n',
    'src/Shop.Web/package.json': '{"name": "shop-web-assets", "devDependencies": {"gulp": "^5.0.0"}}\n',
    'src/Shop.Web/Controllers/OrderController.cs': cs('Shop.Web.Controllers'), 'src/Shop.Web/Controllers/HomeController.cs': cs('Shop.Web.Controllers'),
    'src/Shop.Web/wwwroot/js/site.js': '',
  }));
  assert.deepStrictEqual(r.units.map((u) => u.path), ['.']);
  assert.strictEqual(r.units[0].sourceFiles, 5);
  assert.ok(r.units[0].frameworks.includes('ASP.NET Core'));
});

test('a src/ build file under a package of the same stack is one unit, and src/ imports are its own', () => {
  const u = detect(repo({
    'requirements.txt': 'flask==3.0\n',
    'src/setup.py': 'from setuptools import setup\nsetup(name="allocation")\n',
    'src/allocation/domain/model.py': 'from dataclasses import dataclass\n',
    'src/allocation/domain/events.py': 'from dataclasses import dataclass\n',
    'src/allocation/service_layer/services.py': 'from allocation.domain import model\n',
    'src/allocation/adapters/repository.py': 'from allocation.domain import model\n',
    'src/allocation/adapters/orm.py': 'from allocation.domain import model\n',
    'tests/unit/test_model.py': 'from allocation.domain import model\n',
  })).units;
  assert.deepStrictEqual(u.map((x) => x.path), ['.']);
  assert.strictEqual(u[0].testFiles, 1);
  assert.ok(lead(u[0]).evidence.some((e) => /imports point inward/.test(e)), lead(u[0]).evidence.join('\n'));
});

test("a Go storage package is read; Laravel's storage folder is not", () => {
  const go = (pkg, imports) => `package ${pkg}\n\nimport (\n${imports.map((i) => `\t"${i}"`).join('\n')}\n)\n`;
  const M = 'github.com/acme/shop/internal';
  const g = detect(repo({
    'go.mod': 'module github.com/acme/shop\n',
    'internal/handler/order.go': go('handler', [`${M}/service`]), 'internal/handler/user.go': go('handler', [`${M}/service`]),
    'internal/service/order.go': go('service', [`${M}/storage`]), 'internal/service/user.go': go('service', [`${M}/storage`]),
    'internal/storage/order.go': go('storage', ['database/sql']), 'internal/storage/user.go': go('storage', ['database/sql']),
  })).units[0];
  assert.strictEqual(g.sourceFiles, 6);
  assert.ok(lead(g).evidence.some((e) => /^repository: internal\/storage\//.test(e)), lead(g).evidence.join('\n'));
  const l = detect(repo({
    'composer.json': '{"require": {"laravel/framework": "^11.0"}}\n',
    'app/Http/Controllers/A.php': '<?php\n', 'app/Models/A.php': '<?php\n', 'resources/views/a.blade.php': '',
    'storage/framework/views/compiled.php': '<?php\n', 'storage/logs/.gitignore': '*\n',
  })).units[0];
  assert.strictEqual(l.sourceFiles, 2, 'compiled views in storage/framework are not source');
});

test('the report names at most eight units it did not analyse', () => {
  const files = {};
  for (let i = 1; i <= 16; i++) {
    files[`packages/p${String(i).padStart(2, '0')}/package.json`] = `{"name": "p${i}"}\n`;
    for (const f of ['a', 'b', 'c']) files[`packages/p${String(i).padStart(2, '0')}/src/${f}.ts`] = '';
  }
  const r = detect(repo(files));
  assert.strictEqual(r.units.length, 6);
  assert.strictEqual(r.omittedUnits.length, 10);
  assert.match(format(r), /Not analysed \(smaller units\): (packages\/p\d+, ){7}packages\/p\d+ and 2 more\n/);
});

test('lists the standards a repo already has: docs, agent rules, ADRs, lint, architecture tests, CI', () => {
  const r = detect(repo({
    ...LAYERED,
    'pom.xml': SPRING_POM.replace('</dependencies>', '<dependency><groupId>com.tngtech.archunit</groupId><artifactId>archunit-junit5</artifactId></dependency></dependencies>'),
    'AGENTS.md': '# Agents\n', 'CONTRIBUTING.md': '# Contributing\n', '.editorconfig': 'root = true\n',
    '.cursor/rules/backend.mdc': '---\n---\n', '.github/copilot-instructions.md': 'x\n',
    'docs/adr/0001-use-postgres.md': '# 1\n', 'docs/adr/0002-layers.md': '# 2\n',
    'config/checkstyle/checkstyle.xml': '<module/>\n', '.github/workflows/ci.yml': 'on: push\n',
  }));
  const s = r.standards;
  for (const d of ['AGENTS.md', 'CONTRIBUTING.md', '.github/copilot-instructions.md', '.cursor/rules/']) assert.ok(s.docs.includes(d), `${d} in ${s.docs}`);
  assert.deepStrictEqual(s.adrs, ['docs/adr/ (2)']);
  assert.ok(s.lint.includes('.editorconfig') && s.lint.includes('config/checkstyle/checkstyle.xml'), s.lint.join());
  assert.deepStrictEqual(s.archTests, ['ArchUnit']);
  assert.deepStrictEqual(s.ci, ['.github/workflows/ci.yml']);
});

test('skips dependency and build folders, never follows symlinks, and writes nothing', () => {
  const dir = repo({
    ...LAYERED,
    'node_modules/x/controllers/a.js': '', 'node_modules/x/views/b.js': '', 'target/classes/Junk.java': 'package junk;\n',
  });
  const outside = repo({ 'controllers/Elsewhere.java': 'package elsewhere;\n', 'services/More.java': 'package more;\n' });
  fs.symlinkSync(outside, path.join(dir, 'link-out'), 'dir');
  const before = snapshot(dir);
  const r = detect(dir);
  assert.strictEqual(r.units[0].languages.JavaScript, undefined, 'node_modules is skipped');
  assert.strictEqual(r.units[0].sourceFiles, 9, 'target/ and the symlinked folder are not read');
  assert.deepStrictEqual(snapshot(dir), before, 'detect wrote nothing');
});

test('stops at the file limit and says so', () => {
  const r = detect(repo(LAYERED), { maxFiles: 3 });
  assert.strictEqual(r.truncated, true);
});

test('CLI: report, brief line, JSON, and exit 2 when it cannot run', () => {
  const dir = repo(LAYERED);
  const text = run(dir);
  assert.strictEqual(text.status, 0, text.stderr);
  assert.match(text.stdout, /Architecture: layered/);
  assert.match(text.stdout, /Hexagonal rules apply: no/);
  assert.match(text.stdout, /Evidence, not a verdict/);
  const brief = run(dir, ['--brief']);
  assert.strictEqual(brief.stdout.trim().split('\n').length, 1);
  assert.match(brief.stdout, /^\. \(Java; Spring Boot\): layered .*high confidence; hexagonal rules apply: no$/m);
  assert.strictEqual(JSON.parse(run(dir, ['--json']).stdout).units[0].styles[0].style, 'layered');
  assert.strictEqual(run(path.join(dir, 'missing')).status, 2);
  assert.strictEqual(spawnSync('node', [SCRIPT, '--nope'], { encoding: 'utf8' }).status, 2);
});

test('file-name roles read whole words, not substrings', () => {
  assert.strictEqual(suffixRole('OrderController'), 'controller');
  assert.strictEqual(suffixRole('NotesViewModel'), 'viewmodel');
  assert.strictEqual(suffixRole('PlaceOrderUseCase'), 'application');
  assert.strictEqual(suffixRole('order_handler'), 'controller');
  assert.strictEqual(suffixRole('IOrderRepository'), 'repository');
  assert.strictEqual(suffixRole('Report'), null, 'Report is not a Port');
  assert.strictEqual(suffixRole('Transport'), null);
});

test('imports are read per language', () => {
  assert.deepStrictEqual(parseImports('Go', 'package x\n\nimport (\n\t"fmt"\n\tdb "github.com/a/b/store"\n)\n').imports, ['fmt', 'github.com/a/b/store']);
  assert.deepStrictEqual(parseImports('C#', 'using System;\nusing (var x = y) {}\nnamespace A.B;\n'), { imports: ['System'], pkg: 'A.B' });
  assert.deepStrictEqual(parseImports('Python', 'from ..services import a\nimport os.path\n').imports, ['..services', 'os.path']);
  assert.deepStrictEqual(parseImports('TypeScript', "import a from './a';\nconst b = require('../b');\n").imports, ['./a', '../b']);
  assert.strictEqual(parseImports('PHP', '<?php\nnamespace App\\Models;\nuse Illuminate\\Support\\Str;\n').pkg, 'App\\Models');
});
