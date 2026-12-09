import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  buildContentLoaderCode,
  buildTokensLoaderCode,
  buildLoaderCode,
  createAddonsStyleLoader,
} from '../src/addon-registry/create-addons-styles-loader';

const tmpDirs = [];

afterEach(() => {
  tmpDirs.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true }));
});

/**
 * A minimal stand-in for `AddonRegistry`: `styles` maps each stylesheet path
 * to the add-ons that ship it, in add-on order. `packages` gives the
 * `package.json` of packages in `node_modules`, add-ons or not.
 */
function fakeRegistry({
  styles = {},
  tailwind = [],
  peerTailwind = [],
  packages = {},
  css = {},
  files = {},
} = {}) {
  // The real path: the registry writes the dependencies by their real path.
  const projectRootPath = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'registry-styles-')),
  );
  tmpDirs.push(projectRootPath);
  fs.mkdirSync(path.join(projectRootPath, '.plone'));

  const writePackage = (name, packageJson) => {
    const dir = path.join(projectRootPath, 'node_modules', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name, ...packageJson }),
    );
    return path.join(dir, 'package.json');
  };
  for (const [name, packageJson] of Object.entries(packages)) {
    writePackage(name, packageJson);
  }

  const addons = [...new Set(Object.values(styles).flat())].map((name) => {
    const basePath = path.join(projectRootPath, 'node_modules', name);
    let packageJson;
    if (packages[name]) {
      packageJson = path.join(basePath, 'package.json');
    } else if (tailwind.includes(name)) {
      packageJson = writePackage(name, { dependencies: { tailwindcss: '*' } });
    } else if (peerTailwind.includes(name)) {
      packageJson = writePackage(name, {
        peerDependencies: { tailwindcss: '*' },
      });
    }
    return { name, basePath, modulePath: basePath, packageJson };
  });

  // `css` maps `<add-on>/<stylesheet path>` to its content (written in the
  // project's node_modules); `files` maps any path under the project root,
  // e.g. a faked package in node_modules.
  const write = (file, content) => {
    const target = path.join(projectRootPath, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  Object.entries(css).forEach(([file, content]) =>
    write(path.join('node_modules', file), content),
  );
  Object.entries(files).forEach(([file, content]) => write(file, content));

  return {
    projectRootPath,
    getAddons: () => addons,
    getAddonStyles: (styleSheetPath) => styles[styleSheetPath] ?? [],
  };
}

describe('buildContentLoaderCode', () => {
  test('without add-ons shipping content styles, only has the header', () => {
    const code = buildContentLoaderCode(fakeRegistry());

    expect(code).toContain('Add a ./styles/content.css in your add-on');
    expect(code).not.toContain('@import');
  });

  test('imports every add-on content stylesheet, in add-on order', () => {
    const registry = fakeRegistry({
      styles: {
        'styles/content.css': ['@plone/plate', '@plone/blocks', 'my-theme'],
      },
    });
    const code = buildContentLoaderCode(registry);

    // By path: the app may not resolve the add-ons by name.
    const at = (name) =>
      `@import '${path.join(registry.projectRootPath, 'node_modules', name, 'styles/content.css')}';`;
    expect(code.match(/^@import .*$/gm)).toEqual([
      at('@plone/plate'),
      at('@plone/blocks'),
      at('my-theme'),
    ]);
  });

  test('emits no Tailwind sources, even for add-ons using Tailwind', () => {
    const code = buildContentLoaderCode(
      fakeRegistry({
        styles: { 'styles/content.css': ['@plone/plate'] },
        tailwind: ['@plone/plate'],
      }),
    );

    expect(code).not.toContain('@source');
  });
});

describe('buildTokensLoaderCode', () => {
  test('without add-ons shipping token styles, only has the header', () => {
    const code = buildTokensLoaderCode(fakeRegistry());

    expect(code).toContain('Add a ./styles/tokens.css in your add-on');
    expect(code).not.toContain('@import');
  });

  test('imports every add-on token stylesheet, in add-on order', () => {
    const registry = fakeRegistry({
      styles: {
        'styles/tokens.css': ['@plone/theming', '@plone/agave', 'my-theme'],
      },
    });
    const code = buildTokensLoaderCode(registry);

    const at = (name) =>
      `@import '${path.join(registry.projectRootPath, 'node_modules', name, 'styles/tokens.css')}';`;
    expect(code.match(/^@import .*$/gm)).toEqual([
      at('@plone/theming'),
      at('@plone/agave'),
      at('my-theme'),
    ]);
  });

  test('emits no Tailwind sources, even for add-ons using Tailwind', () => {
    const code = buildTokensLoaderCode(
      fakeRegistry({
        styles: { 'styles/tokens.css': ['@plone/agave'] },
        tailwind: ['@plone/agave'],
      }),
    );

    expect(code).not.toContain('@source');
  });
});

describe('buildLoaderCode', () => {
  test.each(['styles/publicui.css', 'styles/cmsui.css'])(
    '%s imports the token styles in theme, then the content styles in plone-content',
    (styleSheetPath) => {
      const registry = fakeRegistry({
        styles: { [styleSheetPath]: ['@plone/layout'] },
      });
      const code = buildLoaderCode(registry, styleSheetPath);

      expect(code.match(/^@import .*$/gm)).toEqual([
        "@import './tokens.css' layer(theme);",
        "@import './content.css' layer(plone-content);",
        `@import '${path.join(registry.getAddons()[0].basePath, styleSheetPath)}';`,
      ]);
    },
  );

  test('still adds a Tailwind source for add-ons using Tailwind', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: { '@plone/agave/styles/publicui.css': "@import 'tailwindcss';" },
    });

    const code = buildLoaderCode(registry, 'styles/publicui.css');

    const base = registry.getAddons()[0].basePath.split(path.sep).join('/');
    expect(code).toContain(
      `@source '${base}/**/*.{js,jsx,mjs,cjs,ts,tsx,html}';`,
    );
  });

  test('adds no source when the stylesheets never reach Tailwind', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/theming'] },
      tailwind: ['@plone/theming'],
      css: {
        '@plone/theming/styles/publicui.css':
          "/* @import 'tailwindcss'; */\n@import './tokens.css';",
        '@plone/theming/styles/tokens.css': ':root { --a: 1; }',
      },
    });

    const code = buildLoaderCode(registry, 'styles/publicui.css');

    expect(code).not.toContain('@source');
    expect(code).toContain(
      `@import '${path.join(registry.getAddons()[0].basePath, 'styles/publicui.css')}';`,
    );
  });

  test.each([
    ['double quotes', '@import "tailwindcss";'],
    ['url()', "@import url('tailwindcss');"],
    ['a subpath', "@import 'tailwindcss/theme.css' layer(theme);"],
  ])('keeps the sources for a direct import with %s', (_, content) => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: { '@plone/agave/styles/publicui.css': content },
    });

    expect(buildLoaderCode(registry, 'styles/publicui.css')).toContain(
      '@source',
    );
  });

  test('follows imports through another package to find Tailwind', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: {
        '@plone/agave/styles/publicui.css':
          "@import '@plone/skin/styles/tailwind.css';",
      },
      files: {
        'node_modules/@plone/skin/package.json': JSON.stringify({
          name: '@plone/skin',
          exports: { './styles/*': './styles/*' },
        }),
        'node_modules/@plone/skin/styles/tailwind.css':
          "@import './inner.css' layer(base);",
        'node_modules/@plone/skin/styles/inner.css': "@import 'tailwindcss';",
      },
    });

    expect(buildLoaderCode(registry, 'styles/publicui.css')).toContain(
      '@source',
    );
  });

  test('finds Tailwind in a CSS-only package whose exports have no require condition', () => {
    // `require.resolve` throws ERR_PACKAGE_PATH_NOT_EXPORTED for this map:
    // the node_modules lookup has to find the file.
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: {
        '@plone/agave/styles/publicui.css':
          "@import 'css-only/styles/base.css';",
      },
      files: {
        'node_modules/css-only/package.json': JSON.stringify({
          name: 'css-only',
          exports: { './styles/*': { import: './styles/*' } },
        }),
        'node_modules/css-only/styles/base.css': "@import 'tailwindcss';",
      },
    });

    expect(buildLoaderCode(registry, 'styles/publicui.css')).toContain(
      '@source',
    );
  });

  test('follows a style export condition that remaps the subpath', () => {
    // `./styles/*` is served from `./dist/css/*`; only that file imports
    // Tailwind (`styles/base.css` does not exist).
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: {
        '@plone/agave/styles/publicui.css':
          "@import 'remapped/styles/base.css';",
      },
      files: {
        'node_modules/remapped/package.json': JSON.stringify({
          name: 'remapped',
          exports: {
            './styles/*': { style: './dist/css/*', import: './nope/*' },
          },
        }),
        'node_modules/remapped/dist/css/base.css': "@import 'tailwindcss';",
      },
    });

    expect(buildLoaderCode(registry, 'styles/publicui.css')).toContain(
      '@source',
    );
  });

  test('the style condition wins over a file at the plain path', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: {
        '@plone/agave/styles/publicui.css':
          "@import 'remapped/styles/base.css';",
      },
      files: {
        'node_modules/remapped/package.json': JSON.stringify({
          name: 'remapped',
          exports: { './styles/*': { style: './dist/css/*' } },
        }),
        'node_modules/remapped/styles/base.css': "@import 'tailwindcss';",
        'node_modules/remapped/dist/css/base.css': ':root { --a: 1; }',
      },
    });

    expect(buildLoaderCode(registry, 'styles/publicui.css')).not.toContain(
      '@source',
    );
  });

  test('survives unresolvable imports and import cycles', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: {
        '@plone/agave/styles/publicui.css':
          "@import 'missing-pkg/x.css';\n@import './a.css';",
        '@plone/agave/styles/a.css': "@import './publicui.css';",
      },
    });

    expect(buildLoaderCode(registry, 'styles/publicui.css')).not.toContain(
      '@source',
    );
  });

  test('detects add-ons that have Tailwind as a peer dependency', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      peerTailwind: ['@plone/agave'],
      css: { '@plone/agave/styles/publicui.css': "@import 'tailwindcss';" },
    });

    const base = registry.getAddons()[0].basePath.split(path.sep).join('/');
    expect(buildLoaderCode(registry, 'styles/publicui.css')).toContain(
      `@source '${base}/**/*.{js,jsx,mjs,cjs,ts,tsx,html}';`,
    );
  });

  test('scopes the sources to code files and skips tests and stories', () => {
    const registry = fakeRegistry({
      styles: { 'styles/publicui.css': ['@plone/agave'] },
      tailwind: ['@plone/agave'],
      css: { '@plone/agave/styles/publicui.css': "@import 'tailwindcss';" },
    });
    const base = registry.getAddons()[0].basePath.split(path.sep).join('/');

    const sources = buildLoaderCode(registry, 'styles/publicui.css')
      .split('\n')
      .filter((line) => line.startsWith('@source'));

    expect(sources).toEqual([
      `@source '${base}/**/*.{js,jsx,mjs,cjs,ts,tsx,html}';`,
      `@source not '${base}/**/*.{test,spec,stories}.{js,jsx,ts,tsx}';`,
      `@source not '${base}/**/acceptance/**';`,
    ]);
  });

  test('writes every @import before the first @source', () => {
    // CSS drops an `@import` that follows any other statement, so without
    // Tailwind to inline them, imports after a `@source` would be lost.
    const registry = fakeRegistry({
      styles: {
        'styles/publicui.css': ['@plone/agave', '@plone/layout', '@plone/x'],
      },
      tailwind: ['@plone/agave'],
      css: { '@plone/agave/styles/publicui.css': "@import 'tailwindcss';" },
    });

    const lines = buildLoaderCode(registry, 'styles/publicui.css')
      .split('\n')
      .filter((line) => /^@(import|source)/.test(line));
    const firstSource = lines.findIndex((line) => line.startsWith('@source'));
    const lastImport = lines.findLastIndex((line) =>
      line.startsWith('@import'),
    );

    expect(firstSource).toBeGreaterThan(-1);
    expect(lastImport).toBeLessThan(firstSource);
  });

  test('adds a Tailwind source for the dependencies using Tailwind too', () => {
    const tailwind = { tailwindcss: '*' };
    const registry = fakeRegistry({
      styles: { 'styles/cmsui.css': ['my-addon', 'other-addon'] },
      packages: {
        'my-addon': {
          dependencies: {
            ...tailwind,
            'ui-lib': '*',
            'plain-lib': '*',
            'tailwind-variants': '*',
          },
        },
        // With Tailwind as a peer dependency, as packages that also ship
        // compiled CSS have it.
        'ui-lib': {
          peerDependencies: tailwind,
          dependencies: { 'nested-lib': '*' },
        },
        'nested-lib': { dependencies: tailwind },
        'plain-lib': { dependencies: { 'hidden-lib': '*' } },
        'hidden-lib': { dependencies: tailwind },
        // Tailwind's own packages and plugins aren't scanned.
        'tailwind-variants': { peerDependencies: tailwind },
        'other-addon': { dependencies: { ...tailwind, 'ui-lib': '*' } },
      },
      // The sources are emitted only when the chain reaches Tailwind.
      css: { 'my-addon/styles/cmsui.css': "@import 'tailwindcss';" },
    });

    const code = buildLoaderCode(registry, 'styles/cmsui.css');

    const source = (name) =>
      `@source '${path.join(registry.projectRootPath, 'node_modules', name).split(path.sep).join('/')}/**/*.{js,jsx,mjs,cjs,ts,tsx,html}';`;
    expect(code.match(/^@source '.*$/gm)).toEqual([
      source('my-addon'),
      source('ui-lib'),
      source('nested-lib'),
      // Each folder once.
      source('other-addon'),
    ]);
  });
});

describe('createAddonsStyleLoader', () => {
  test('writes the tokens, content, Public UI and CMSUI loaders', () => {
    const registry = fakeRegistry({
      styles: {
        'styles/tokens.css': ['@plone/theming'],
        'styles/content.css': ['@plone/plate'],
        'styles/publicui.css': ['@plone/layout'],
        'styles/cmsui.css': ['@plone/cmsui'],
      },
    });

    createAddonsStyleLoader(registry);

    const read = (file) =>
      fs.readFileSync(path.join(registry.projectRootPath, '.plone', file), {
        encoding: 'utf-8',
      });
    expect(read('tokens.css')).toContain(
      `@import '${path.join(registry.projectRootPath, 'node_modules', '@plone/theming', 'styles/tokens.css')}';`,
    );
    expect(read('content.css')).toContain(
      `@import '${path.join(registry.projectRootPath, 'node_modules', '@plone/plate', 'styles/content.css')}';`,
    );
    expect(read('publicui.css')).toContain(
      "@import './tokens.css' layer(theme);",
    );
    expect(read('publicui.css')).toContain(
      "@import './content.css' layer(plone-content);",
    );
    expect(read('cmsui.css')).toContain(
      "@import './content.css' layer(plone-content);",
    );
  });
});
