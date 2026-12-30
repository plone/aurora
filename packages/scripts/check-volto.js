// Checks that Volto works with the packages it shares with Plone Aurora, as
// `pnpm pack` publishes them from this repository.
//
// The shared packages are developed here, and Volto installs them from npm. A
// change that Plone Aurora is fine with can still break Volto, so this puts the
// packed packages in a Volto checkout, and there:
//
// - checks the types, and fails on errors that Volto doesn't have without them,
// - runs Volto's unit tests,
// - builds Volto for production.
//
// Usage, from the repository root, after `make build-deps`:
//
//   node packages/scripts/check-volto.js [--steps types,test,build] <volto-dir>
//
// `<volto-dir>` is a clean checkout of plone/volto. The script changes it, and
// leaves it in place, to look at when something fails. To undo the changes, run
// `git reset --hard && git clean -fd packages` in it.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The folders of the shared packages. Icons is a dependency of Components and
// Quanta.
const SHARED = ['types', 'registry', 'icons', 'components', 'quanta'];
const STEPS = ['types', 'test', 'build'];

const repoRoot = process.cwd();
const args = process.argv.slice(2);
const stepsIndex = args.indexOf('--steps');
const steps =
  stepsIndex === -1 ? STEPS : args.splice(stepsIndex, 2)[1].split(',');
const [voltoArg] = args;

if (!voltoArg || steps.some((step) => !STEPS.includes(step))) {
  console.error(
    'Usage: node packages/scripts/check-volto.js [--steps types,test,build] <volto-dir>',
  );
  process.exit(1);
}

const voltoDir = path.resolve(voltoArg);
const voltoPackage = path.join(voltoDir, 'packages', 'volto');
if (!fs.existsSync(path.join(voltoPackage, 'package.json'))) {
  console.error(`${voltoDir} is not a checkout of plone/volto.`);
  process.exit(1);
}
// The script overwrites files: don't lose somebody's work.
const changes = execFileSync('git', ['status', '--porcelain'], {
  cwd: voltoDir,
  encoding: 'utf-8',
});
if (changes) {
  console.error(`${voltoDir} has uncommitted changes:\n${changes}`);
  process.exit(1);
}

function run(command, args, cwd) {
  console.log(`\n$ ${command} ${args.join(' ')}   (in ${cwd})`);
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

// Like `run`, but reports whether it worked, so the next steps still run.
function succeeds(command, args, cwd) {
  console.log(`\n$ ${command} ${args.join(' ')}   (in ${cwd})`);
  return spawnSync(command, args, { cwd, stdio: 'inherit' }).status === 0;
}

function typeErrors() {
  const { stdout, status } = spawnSync(
    'pnpm',
    ['exec', 'tsc', '--project', 'tsconfig.json', '--noEmit'],
    { cwd: voltoPackage, encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 },
  );
  const errors = stdout
    .split('\n')
    .filter((line) => /(^|: )error TS\d+:/.test(line));
  if (status !== 0 && errors.length === 0) {
    throw new Error(`The type check didn't run:\n${stdout}`);
  }
  return errors;
}

// 1. The type errors that Volto has on its own.
let knownErrors = [];
if (steps.includes('types')) {
  run('pnpm', ['install', '--frozen-lockfile'], voltoDir);
  // Volto 20 installs them from npm, but its `packages/registry` still has some
  // files: only a `package.json` makes it a package.
  if (
    fs.existsSync(path.join(voltoDir, 'packages', 'registry', 'package.json'))
  ) {
    run('pnpm', ['build:registry'], voltoDir);
    run('pnpm', ['build:components'], voltoDir);
  }
  knownErrors = typeErrors();
}

// 2. Put the packed packages in Volto's workspace. Volto's own copy of a
// package, if it has one, is replaced.
const reactTypes = JSON.parse(
  fs.readFileSync(path.join(voltoPackage, 'package.json'), 'utf-8'),
).devDependencies?.['@types/react'];
const tarballsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plone-shared-'));
const overrides = [];
for (const dir of SHARED) {
  const before = new Set(fs.readdirSync(tarballsDir));
  run(
    'pnpm',
    ['pack', '--pack-destination', tarballsDir],
    path.join(repoRoot, 'packages', dir),
  );
  const tarball = fs.readdirSync(tarballsDir).find((file) => !before.has(file));
  const target = path.join(voltoDir, 'packages', dir);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  run(
    'tar',
    ['-xzf', path.join(tarballsDir, tarball), '--strip-components=1'],
    target,
  );
  // They're already built, so they don't need the tools they're built with. They
  // do need the types. Without `@plone/types`, the registry's configuration is
  // `any`, and the type check finds nothing. Without `@types/react`, the types of
  // the components are `any`, and what uses them gets errors that it doesn't have
  // with the packages from npm. Take Volto's version of it, as npm's would.
  const packageJsonPath = path.join(target, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  packageJson.devDependencies = Object.fromEntries(
    Object.entries(packageJson.devDependencies ?? {})
      .filter(([name]) => ['@plone/types', '@types/react'].includes(name))
      .map(([name, version]) => [
        name,
        name === '@plone/types' ? 'workspace:*' : (reactTypes ?? version),
      ]),
  );
  delete packageJson.scripts;
  fs.writeFileSync(
    packageJsonPath,
    `${JSON.stringify(packageJson, null, 2)}\n`,
  );
  overrides.push(`  '${packageJson.name}': 'workspace:*'`);
}

// Volto depends on the packages by version, and these versions may not be on
// npm yet: resolve all of them to the workspace.
const workspacePath = path.join(voltoDir, 'pnpm-workspace.yaml');
const lines = fs.readFileSync(workspacePath, 'utf-8').split('\n');
const at = lines.indexOf('overrides:');
if (at === -1) lines.push('overrides:', ...overrides, '');
else lines.splice(at + 1, 0, ...overrides);
fs.writeFileSync(workspacePath, lines.join('\n'));

run('pnpm', ['install', '--no-frozen-lockfile'], voltoDir);

// 3. Check Volto with them.
const failed = [];

if (steps.includes('types')) {
  const known = new Set(knownErrors);
  const added = typeErrors().filter((error) => !known.has(error));
  console.log(
    `\nTypes: ${added.length} new errors (${known.size} that Volto has without the packages)`,
  );
  if (added.length) {
    console.log(added.join('\n'));
    failed.push('types');
  }
}

if (
  steps.includes('test') &&
  !succeeds('pnpm', ['exec', 'vitest', 'run'], voltoPackage)
) {
  failed.push('test');
}

if (
  steps.includes('build') &&
  !succeeds(
    'pnpm',
    ['exec', 'razzle', 'build', '--noninteractive'],
    voltoPackage,
  )
) {
  failed.push('build');
}

if (failed.length) {
  console.error(
    `\nVolto doesn't work with the shared packages (${failed.join(', ')}): see ${voltoDir}`,
  );
  process.exit(1);
}
console.log(`\nVolto works with the shared packages (${steps.join(', ')}).`);
