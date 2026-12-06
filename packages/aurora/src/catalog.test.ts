import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const packageDir = path.join(import.meta.dirname, '..');
const repoRoot = path.join(packageDir, '..', '..');
const require = createRequire(import.meta.url);

function readJson(file: string) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

describe('the catalog of Plone Aurora', () => {
  let catalog: Record<string, string>;

  beforeAll(() => {
    execFileSync('node', ['build-catalog.mjs'], { cwd: packageDir });
    catalog = readJson(path.join(packageDir, 'dist', 'catalog.json'));
  });

  it('has the versions of the repository catalog', () => {
    expect(catalog).toMatchObject(
      readJson(path.join(repoRoot, 'catalog.json')),
    );
  });

  it('has the current version of @plone/aurora and of its packages', () => {
    for (const dir of ['aurora', 'registry', 'types', 'cmsui']) {
      const { name, version } = readJson(
        path.join(repoRoot, 'packages', dir, 'package.json'),
      );
      expect(catalog[name]).toBe(version);
    }
  });

  it("doesn't have Volto or the private packages", () => {
    expect(catalog).not.toHaveProperty('@plone/volto');
    expect(catalog).not.toHaveProperty('@plone/test-addon');
    expect(catalog).not.toHaveProperty('@plone/tooling');
  });

  it("fills the project's catalog, without changing its versions", () => {
    const { hooks } = require(path.join(packageDir, 'pnpmfile.cjs'));
    const config = hooks.updateConfig({
      catalogs: { default: { react: '19.0.0' } },
    });
    expect(config.catalogs.default.react).toBe('19.0.0');
    expect(config.catalogs.default['@plone/aurora']).toBe(
      catalog['@plone/aurora'],
    );
  });

  it('adds the catalog to a project without one', () => {
    const { hooks } = require(path.join(packageDir, 'pnpmfile.cjs'));
    const config = hooks.updateConfig({});
    expect(config.catalogs.default).toEqual(catalog);
  });

  it('overrides the @plone/* packages within their major version', () => {
    const { hooks } = require(path.join(packageDir, 'pnpmfile.cjs'));
    const { overrides } = hooks.updateConfig({});
    const major = catalog['@plone/registry'].split('.')[0];
    expect(overrides[`@plone/registry@^${major}.0.0-0`]).toBe('catalog:');
    expect(overrides[`@plone/aurora@^1.0.0-0`]).toBe('catalog:');
    expect(
      Object.keys(overrides).every((key) => key.startsWith('@plone/')),
    ).toBe(true);
  });

  it("keeps the project's overrides, of any form", () => {
    const { hooks } = require(path.join(packageDir, 'pnpmfile.cjs'));
    const { overrides } = hooks.updateConfig({
      overrides: {
        react: '^19.2.7',
        '@plone/registry': 'workspace:*',
        '@plone/client@^2': '2.0.0-alpha.1',
        'some-addon>@plone/layout': '1.0.0-alpha.1',
      },
    });
    expect(overrides.react).toBe('^19.2.7');
    expect(overrides['@plone/registry']).toBe('workspace:*');
    expect(overrides['@plone/client@^2']).toBe('2.0.0-alpha.1');
    for (const name of ['@plone/registry', '@plone/client', '@plone/layout']) {
      expect(
        Object.keys(overrides).filter(
          (key) => key.startsWith(`${name}@`) && key.endsWith('.0.0-0'),
        ),
      ).toEqual([]);
    }
    expect(Object.keys(overrides)).toContain('@plone/icons@^1.0.0-0');
  });

  it("follows the major version of the project's catalog", () => {
    const { hooks } = require(path.join(packageDir, 'pnpmfile.cjs'));
    const { overrides } = hooks.updateConfig({
      catalogs: {
        default: { '@plone/registry': '^5.0.0', '@plone/client': 'link:../c' },
      },
    });
    expect(overrides['@plone/registry@^5.0.0-0']).toBe('catalog:');
    expect(
      Object.keys(overrides).some((key) => key.startsWith('@plone/client@')),
    ).toBe(false);
  });
});
