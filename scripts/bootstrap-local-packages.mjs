// Repair only the three file: dependencies. Never install or replace packages.
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const names = ['@heroui-pro/react', '@heroui/react', '@heroui/styles'];
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'));
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) throw new Error('Usage: npm run bootstrap:local [-- --check]');
  const checkOnly = args[0] === '--check';
  const modules = join(root, 'node_modules');
  if (!existsSync(modules)) throw new Error('node_modules is missing. Prepare ordinary dependencies in this checkout first; do not reinstall patched heroui_pro.');
  if (realpathSync(modules) !== modules || lstatSync(modules).isSymbolicLink()) throw new Error('Refusing a shared/linked node_modules directory. Use a private directory in this checkout.');
  const pkg = readJSON(join(root, 'package.json'));
  const lock = readJSON(join(root, 'package-lock.json'));

  // Validate every source and destination before creating any links. Git verifies
  // tracked bytes with its normal line-ending rules; tree hashes identify patches.
  const entries = names.map(name => {
    const local = `heroui_pro/node_modules/${name}`;
    const source = join(root, local);
    if (pkg.dependencies[name] !== `file:${local}`) throw new Error(`${name}: expected the local file: dependency`);
    if (realpathSync(source) !== source) throw new Error(`${name}: source must stay in this checkout`);
    const actual = readJSON(join(source, 'package.json'));
    const expected = lock.packages[local]?.version;
    if (actual.name !== name || !expected || actual.version !== expected) throw new Error(`${name}: package version ${actual.version} does not match lockfile ${expected}`);
    try { git(['diff', '--quiet', 'HEAD', '--', local]); }
    catch { throw new Error(`${name}: tracked local package differs from HEAD; preserve and review its patches before linking`); }
    if (git(['ls-files', '--others', '--exclude-standard', '--', local])) throw new Error(`${name}: untracked package files need review before linking`);
    const tree = git(['rev-parse', `HEAD:${local}`]);
    const target = join(modules, name);
    const scope = dirname(target);
    let scopeInfo;
    try { scopeInfo = lstatSync(scope); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (scopeInfo && (scopeInfo.isSymbolicLink() || realpathSync(scope) !== scope)) throw new Error(`${name}: refusing a shared/linked scope directory`);
    let info;
    try {
      info = lstatSync(target);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (info) {
      let destination;
      try { destination = realpathSync(target); } catch { /* dangling links are preserved */ }
      if (!info.isSymbolicLink() || destination !== source) throw new Error(`${name}: existing destination is not the expected local link; nothing was replaced`);
    }
    const present = Boolean(info);
    if (checkOnly && !present) throw new Error(`${name}: local link missing; run npm run bootstrap:local`);
    return { name, source, target, scope, present, version: actual.version, tree };
  });
  for (const entry of entries) {
    if (!entry.present) {
      mkdirSync(entry.scope, { recursive: true });
      symlinkSync(entry.source, entry.target, process.platform === 'win32' ? 'junction' : 'dir');
    }
    console.log(`${entry.name}@${entry.version} tree=${entry.tree} ${entry.present ? 'verified' : 'linked'}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
