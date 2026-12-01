// Writes `dist/catalog.json`, the pnpm catalog that `pnpmfile.cjs` gives to
// the projects that add `@plone/aurora` to their `configDependencies`.
//
// It holds the versions that go with this release of Plone Aurora:
//
// - the `catalog.json` of the repository, the versions that the packages share,
//   such as React, React Router, Vite and the lint tools;
// - the `@plone/*` packages of this repository, `@plone/aurora` included, at
//   their current versions, the ones that `@plone/aurora` depends on.
//
// `pnpm build` and `pnpm pack` run it, so a release publishes the versions of
// the packages released before it.
import fs from 'node:fs';
import path from 'node:path';

const packageDir = import.meta.dirname;
const repoRoot = path.resolve(packageDir, '../..');

// Packages of this repository that aren't part of Plone Aurora.
const SKIP = new Set(['@plone/volto', '@plone/volto-slate']);

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

export function buildCatalog(root = repoRoot) {
  const catalog = { ...readJson(path.join(root, 'catalog.json')) };

  const packagesDir = path.join(root, 'packages');
  for (const dir of fs.readdirSync(packagesDir)) {
    const packageJsonPath = path.join(packagesDir, dir, 'package.json');
    if (!fs.existsSync(packageJsonPath)) continue;
    const { name, version, private: isPrivate } = readJson(packageJsonPath);
    if (isPrivate || SKIP.has(name) || !name.startsWith('@plone/')) continue;
    // The exact version, as `@plone/aurora` depends on them once published.
    catalog[name] = version;
  }

  return Object.fromEntries(
    Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b)),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outDir = path.join(packageDir, 'dist');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, 'catalog.json'),
    `${JSON.stringify(buildCatalog(), null, 2)}\n`,
  );
}
