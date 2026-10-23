import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const cache = join(root, '.next', 'bootstrap-tests');
const names = ['@heroui-pro/react', '@heroui/react', '@heroui/styles'];
const link = (from, to) => symlinkSync(from, to, process.platform === 'win32' ? 'junction' : 'dir');
mkdirSync(cache, { recursive: true });

function fixture(t) {
  const dir = mkdtempSync(join(cache, 'case-'));
  t.after(() => {
    assert.ok(resolve(dir).startsWith(resolve(cache) + sep));
    rmSync(dir, { recursive: true, force: true });
  });
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'node_modules'));
  copyFileSync(join(root, 'scripts/bootstrap-local-packages.mjs'), join(dir, 'scripts/bootstrap-local-packages.mjs'));
  const pkg = { dependencies: {} }, lock = { packages: {} };
  for (const name of names) {
    const local = `heroui_pro/node_modules/${name}`;
    mkdirSync(join(dir, local), { recursive: true });
    writeFileSync(join(dir, local, 'package.json'), JSON.stringify({ name, version: '1.0.0' }));
    writeFileSync(join(dir, local, 'patch.txt'), 'preserve this tracked patch\n');
    pkg.dependencies[name] = `file:${local}`;
    lock.packages[local] = { version: '1.0.0' };
  }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(lock));
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' };
  for (const args of [['init', '-q'], ['add', '-f', '.'], ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture', '--no-gpg-sign']]) {
    const result = spawnSync('git', args, { cwd: dir, env, encoding: 'utf8', windowsHide: true });
    assert.equal(result.status, 0, result.stderr);
  }
  return {
    dir,
    source: name => join(dir, 'heroui_pro/node_modules', name),
    target: name => join(dir, 'node_modules', name),
    run: (...args) => spawnSync(process.execPath, [join(dir, 'scripts/bootstrap-local-packages.mjs'), ...args], { cwd: dir, env, encoding: 'utf8', windowsHide: true }),
  };
}

test('missing links are explicit; bootstrap links verified local packages and is idempotent', (t) => {
  const f = fixture(t);
  assert.equal(f.run('--check').status, 1);
  assert.equal(existsSync(f.target(names[0])), false);
  const first = f.run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stdout.match(/ linked/g)?.length, 3);
  for (const name of names) {
    assert.equal(realpathSync(f.target(name)), f.source(name));
    assert.equal(readFileSync(join(f.source(name), 'patch.txt'), 'utf8'), 'preserve this tracked patch\n');
  }
  const second = f.run();
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout.match(/ verified/g)?.length, 3);
  assert.equal(f.run('--check').status, 0);
});

test('wrong source version fails before any link is created', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.source(names[2]), 'package.json'), JSON.stringify({ name: names[2], version: '2.0.0' }));
  const result = f.run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /does not match lockfile/);
  assert.equal(existsSync(f.target(names[0])), false);
});

test('unreviewed package byte changes are refused', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.source(names[0]), 'patch.txt'), 'changed patch');
  const result = f.run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /differs from HEAD/);
  assert.equal(existsSync(f.target(names[0])), false);
});

test('an existing ordinary package is never replaced', (t) => {
  const f = fixture(t);
  mkdirSync(f.target(names[2]), { recursive: true });
  writeFileSync(join(f.target(names[2]), 'sentinel'), 'original');
  assert.equal(f.run().status, 1);
  assert.equal(readFileSync(join(f.target(names[2]), 'sentinel'), 'utf8'), 'original');
  assert.equal(existsSync(f.target(names[0])), false);
});

test('an existing foreign or dangling link is never replaced', (t) => {
  const f = fixture(t);
  mkdirSync(dirname(f.target(names[0])), { recursive: true });
  const foreign = join(f.dir, 'foreign');
  mkdirSync(foreign);
  link(foreign, f.target(names[0]));
  assert.equal(f.run().status, 1);
  assert.equal(realpathSync(f.target(names[0])), foreign);
  rmSync(foreign, { recursive: true });
  assert.equal(f.run().status, 1);
  assert.equal(lstatSync(f.target(names[0])).isSymbolicLink(), true);
});

for (const scope of ['', '@heroui']) {
  test(`shared dependency directory is refused: ${scope || 'node_modules'}`, (t) => {
    const f = fixture(t);
    const foreign = join(f.dir, 'shared');
    mkdirSync(foreign);
    const target = join(f.dir, 'node_modules', scope);
    if (!scope) rmSync(target, { recursive: true });
    link(foreign, target);
    assert.equal(f.run().status, 1);
    assert.equal(realpathSync(target), foreign);
    assert.equal(existsSync(join(foreign, '@heroui-pro')), false);
    rmSync(foreign, { recursive: true });
    assert.equal(f.run().status, 1, 'Dangling shared directories must also fail before any link is created');
    assert.equal(lstatSync(target).isSymbolicLink(), true);
    assert.equal(existsSync(f.target(names[0])), false);
  });
}
