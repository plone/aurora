#!/usr/bin/env node
/**
 * Fails when a published package of the workspace declares a dependency on
 * another workspace package with `workspace:*`.
 *
 * pnpm publishes `workspace:*` as the exact version of the day. A package
 * that isn't released again then pins the old version of its dependency, and
 * a project that installs a newer release of the dependency gets two copies
 * of it: two copies of `@plone/registry` are two configuration registries,
 * and the app breaks. `workspace:^` publishes a caret range instead.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const packagesDir = path.join(root, 'packages');
const SECTIONS = ['dependencies', 'peerDependencies', 'optionalDependencies'];

const problems = [];
for (const dir of fs.readdirSync(packagesDir)) {
  // Volto's packages are kept for reference only.
  if (dir.startsWith('volto')) continue;
  const file = path.join(packagesDir, dir, 'package.json');
  if (!fs.existsSync(file)) continue;
  const pkg = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (pkg.private) continue;
  for (const section of SECTIONS) {
    for (const [name, spec] of Object.entries(pkg[section] ?? {})) {
      if (spec === 'workspace:*') {
        problems.push(`${pkg.name}: ${section}.${name} is "workspace:*"`);
      }
    }
  }
}

if (problems.length) {
  console.error(
    'Published packages must declare workspace dependencies with "workspace:^", so they publish as caret ranges:\n',
  );
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  'Every published package declares its workspace dependencies with "workspace:^".',
);
