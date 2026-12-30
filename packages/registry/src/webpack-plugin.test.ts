// @vitest-environment node
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import webpack, { type Configuration } from 'webpack';
import { AddonRegistry } from './addon-registry/addon-registry';
import { ShadowingPlugin } from './addon-registry/webpack-plugin';

let root: string;

type Files = Record<string, string>;

function write(files: Files) {
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

const pkg = (name: string, extra: object = {}) =>
  JSON.stringify({ name, version: '1.0.0', main: 'src/index.js', ...extra });

const VOLTO = 'node_modules/@plone/volto';

/** A Volto project with the add-ons `first` and `second`. */
function createApp(files: Files, addons = ['first', 'second']) {
  write({
    'package.json': pkg('project', { addons }),
    'src/index.js': '',
    [`${VOLTO}/package.json`]: pkg('@plone/volto'),
    [`${VOLTO}/src/index.js`]: '',
    'node_modules/first/package.json': pkg('first'),
    'node_modules/first/src/index.js': 'export default (config) => config;',
    'node_modules/second/package.json': pkg('second'),
    'node_modules/second/src/index.js': 'export default (config) => config;',
    ...files,
  });
}

const getPlugin = () =>
  new ShadowingPlugin({ registry: AddonRegistry.init(root).registry });

function getConfig(): Configuration {
  const { registry } = AddonRegistry.init(root);
  return {
    context: root,
    mode: 'development',
    devtool: false,
    target: 'node',
    entry: path.join(root, 'src/entry.js'),
    output: { path: path.join(root, 'out'), library: { type: 'commonjs2' } },
    plugins: [new ShadowingPlugin({ registry })],
    resolve: {
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
      // As Volto's `razzle.config.js` has them.
      alias: {
        ...registry.getResolveAliases(),
        '@plone/volto': `${registry.voltoPath}/src`,
        '@plone/volto-original': `${registry.voltoPath}/src`,
        '@root': `${root}/src`,
      },
    },
    module: { rules: [{ test: /\.svg$/, type: 'asset/source' }] },
  };
}

/** The default export of the app's `src/entry.js`, built with webpack. */
async function load(extra: Configuration = {}) {
  const compiler = webpack({ ...getConfig(), ...extra })!;
  await new Promise<void>((resolve, reject) => {
    compiler.run((error, stats) => {
      const failure =
        error ??
        (stats?.hasErrors() ? new Error(stats.toString('errors-only')) : null);
      compiler.close(() => (failure ? reject(failure) : resolve()));
    });
  });
  const file = path.join(root, 'out/main.js');
  return createRequire(file)(file).default;
}

beforeEach(() => {
  root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'plone-shadowing-')),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

const ORIGINAL = `export default 'original';`;
const SHADOW = `export default 'shadow';`;

describe('a file of Volto is shadowed', () => {
  it('whatever the import looks like', async () => {
    const names = ['relative', 'alias', 'extension', 'lazy', 'folder/index'];
    createApp({
      'src/entry.js': `
        import inside from '@plone/volto/inside';
        import alias from '@plone/volto/alias';
        import extension from '@plone/volto/extension.js';
        import folder from '@plone/volto/folder';
        import data from '@plone/volto/data.json';
        import icon from '@plone/volto/icon.svg';
        import '@plone/volto/effect';
        const lazy = require('@plone/volto/lazy').default;
        export default {
          ...inside, alias, extension, folder, lazy,
          data: data.value, icon, effect: globalThis.webpackEffect,
        };`,
      [`${VOLTO}/src/inside.js`]: `
        import relative from './relative';
        export default { relative };`,
      ...Object.fromEntries(
        names.flatMap((name) => [
          [`${VOLTO}/src/${name}.js`, ORIGINAL],
          [`node_modules/first/src/customizations/volto/${name}.js`, SHADOW],
        ]),
      ),
      [`${VOLTO}/src/data.json`]: '{ "value": "original" }',
      'node_modules/first/src/customizations/volto/data.json':
        '{ "value": "shadow" }',
      [`${VOLTO}/src/icon.svg`]: 'original',
      'node_modules/first/src/customizations/volto/icon.svg': 'shadow',
      [`${VOLTO}/src/effect.js`]: `globalThis.webpackEffect = 'original';`,
      'node_modules/first/src/customizations/volto/effect.js': `globalThis.webpackEffect = 'shadow';`,
    });
    const value = await load();
    expect(value).toEqual(
      Object.fromEntries(Object.keys(value).map((name) => [name, 'shadow'])),
    );
    expect(Object.keys(value)).toHaveLength(8);
  });

  it('when a folder has the same name', async () => {
    createApp({
      'src/entry.js': `
        import file from '@plone/volto/Foo';
        import inner from '@plone/volto/Foo/Bar';
        export default { file, inner };`,
      [`${VOLTO}/src/Foo.js`]: ORIGINAL,
      [`${VOLTO}/src/Foo/Bar.js`]: ORIGINAL,
      'node_modules/first/src/customizations/volto/Foo.js': SHADOW,
    });
    expect(await load()).toEqual({ file: 'shadow', inner: 'original' });
  });

  it('by the project, which comes after the add-ons', async () => {
    createApp({
      'src/entry.js': `export { default } from '@plone/volto/a';`,
      [`${VOLTO}/src/a.js`]: ORIGINAL,
      'node_modules/second/src/customizations/volto/a.js': `export default 'second';`,
      'src/customizations/volto/a.js': `export default 'project';`,
    });
    expect(await load()).toBe('project');
  });

  it('by an add-on in the `ADDONS` environment variable', async () => {
    vi.stubEnv('ADDONS', 'third');
    createApp({
      'src/entry.js': `export { default } from '@plone/volto/a';`,
      [`${VOLTO}/src/a.js`]: ORIGINAL,
      // Such an add-on is installed and, in development, also in `packages`.
      'node_modules/third/package.json': pkg('third'),
      'node_modules/third/src/index.js': '',
      'packages/third/package.json': pkg('third'),
      'packages/third/src/customizations/volto/a.js': SHADOW,
    });
    expect(await load()).toBe('shadow');
  });

  it('by a `customizations` folder that has no `volto` folder', async () => {
    createApp({
      'src/entry.js': `
        import volto from '@plone/volto/components/a';
        import addon from 'first/a';
        export default { volto, addon };`,
      [`${VOLTO}/src/components/a.js`]: ORIGINAL,
      'node_modules/first/src/a.js': ORIGINAL,
      'src/customizations/components/a.js': SHADOW,
      'src/customizations/first/a.js': SHADOW,
    });
    expect(await load()).toEqual({ volto: 'shadow', addon: 'shadow' });
  });

  it('when Volto is the app itself, also as `@root`', async () => {
    createApp({
      'package.json': pkg('@plone/volto', { addons: ['first'] }),
      'src/entry.js': `
        import theme from '@root/theme';
        import a from '@plone/volto/a';
        import b from './b';
        export default { theme, a, b };`,
      'src/theme.js': ORIGINAL,
      'src/a.js': ORIGINAL,
      'src/b.js': ORIGINAL,
      'node_modules/first/src/customizations/@root/theme.js': SHADOW,
      'node_modules/first/src/customizations/volto/a.js': SHADOW,
      'node_modules/first/src/customizations/volto/b.js': SHADOW,
    });
    expect(await load()).toEqual({ theme: 'shadow', a: 'shadow', b: 'shadow' });
  });
});

describe('a file of the project', () => {
  it('is shadowed by a `@root` folder', async () => {
    createApp({
      'src/entry.js': `export { default } from './theme';`,
      'src/theme.js': ORIGINAL,
      'node_modules/first/src/customizations/@root/theme.js': SHADOW,
    });
    expect(await load()).toBe('shadow');
  });
});

describe('the original', () => {
  it('is what a shadow gets when it imports what it replaces', async () => {
    const wrap = (name: string, source: string) => `
      import Original from '${source}';
      export default '${name}(' + Original + ')';`;
    createApp({
      // `sibling` makes the same request, from the same folder, as the shadow.
      'src/entry.js': `
        import a from '@plone/volto/a';
        import sibling from 'second/customizations/volto/sibling';
        export default { a, sibling };`,
      [`${VOLTO}/src/a.js`]: ORIGINAL,
      'node_modules/first/src/customizations/volto/a.js': wrap(
        'first',
        '@plone/volto-original/a',
      ),
      'node_modules/second/src/customizations/volto/a.js': wrap(
        'second',
        '@plone/volto/a',
      ),
      [`${VOLTO}/src/sibling.js`]: ORIGINAL,
      'node_modules/second/src/customizations/volto/sibling.js': `export { default } from '@plone/volto/a';`,
    });
    const value = 'second(first(original))';
    expect(await load()).toEqual({ a: value, sibling: value });
    // Development servers cache what they resolved.
    expect(await load({ cache: { type: 'memory' } })).toEqual({
      a: value,
      sibling: value,
    });
  });

  it('is what `@plone/volto-original` leads to, from any file', async () => {
    createApp({
      'src/entry.js': `
        import shadow from '@plone/volto/a';
        import original from '@plone/volto-original/a';
        export default { shadow, original };`,
      [`${VOLTO}/src/a.js`]: ORIGINAL,
      'node_modules/first/src/customizations/volto/a.js': SHADOW,
    });
    expect(await load()).toEqual({ shadow: 'shadow', original: 'original' });
  });
});

describe('a library that is not an add-on', () => {
  const library = {
    'node_modules/library/package.json': pkg('library', {
      main: 'index.js',
      type: 'module',
    }),
    'node_modules/library/index.js': `export { default } from './a.js';`,
    'node_modules/library/a.js': ORIGINAL,
    'node_modules/first/src/customizations/library/a.js': SHADOW,
  };

  it('is shadowed', async () => {
    createApp({
      ...library,
      'src/entry.js': `export { default } from 'library';`,
    });
    expect(await load()).toBe('shadow');
  });

  it('is shadowed on the server and in the browser, when it has two builds', async () => {
    const builds = (name: string, code: [string, string], extra = {}) => ({
      [`node_modules/${name}/package.json`]: pkg(name, {
        main: 'dist/index',
        module: 'dist/index.m.js',
        ...extra,
      }),
      [`node_modules/${name}/dist/index.js`]: code[0],
      [`node_modules/${name}/dist/index.m.js`]: code[1],
    });
    createApp({
      'package.json': pkg('project', {
        addons: ['first', 'second'],
        dependencies: { user: '*' },
      }),
      'src/entry.js': `export { default } from 'user';`,
      ...builds(
        'user',
        [
          `exports.__esModule = true; exports.default = require('two-builds').default;`,
          `export { default } from 'two-builds';`,
        ],
        { dependencies: { 'two-builds': '*' } },
      ),
      ...builds('two-builds', [
        `exports.__esModule = true; exports.default = 'original';`,
        ORIGINAL,
      ]),
      'node_modules/first/src/customizations/two-builds/index.m.js': `
        import original from 'two-builds';
        export default 'shadow of ' + original;`,
    });
    const { resolve } = getConfig();
    // As Razzle has them.
    const server = { resolve: { ...resolve, mainFields: ['main', 'module'] } };
    const browser = {
      resolve: { ...resolve, mainFields: ['browser', 'module', 'main'] },
      target: 'web',
    };
    expect(await load(server)).toBe('shadow of original');
    expect(await load(browser)).toBe('shadow of original');
  });

  it('is bundled on the server, with the packages that import it', () => {
    createApp({
      ...library,
      'package.json': pkg('project', {
        addons: ['first', 'second'],
        dependencies: { user: '*', other: '*', library: '*' },
      }),
      'node_modules/user/package.json': pkg('user', {
        main: 'index.js',
        dependencies: { library: '*' },
      }),
      'node_modules/user/index.js': `module.exports = require('library');`,
      'node_modules/other/package.json': pkg('other', { main: 'index.js' }),
      'node_modules/other/index.js': '',
    });
    expect(getPlugin().serverPackages).toEqual(['library', 'user']);
  });

  it('needs nothing on the server without shadows of libraries', () => {
    createApp({
      [`${VOLTO}/src/a.js`]: ORIGINAL,
      'node_modules/first/src/customizations/volto/a.js': SHADOW,
    });
    const plugin = getPlugin();
    expect(plugin.serverPackages).toEqual([]);
    expect(plugin.folders).toEqual([
      path.join(root, 'node_modules/first/src/customizations'),
    ]);
  });
});

describe('the file that replaces another', () => {
  it('is processed as the `package.json` of its add-on says', async () => {
    createApp({
      'src/entry.js': `export { default } from '@plone/volto/a';`,
      [`${VOLTO}/package.json`]: pkg('@plone/volto', { type: 'module' }),
      [`${VOLTO}/src/a.js`]: ORIGINAL,
      // Webpack knows no `module` in an ES module.
      'node_modules/first/src/customizations/volto/a.js': `module.exports = { default: 'shadow', __esModule: true };`,
    });
    expect(await load()).toBe('shadow');
  });

  it('keeps the query of the import', async () => {
    createApp({
      'src/entry.js': `export { default } from '@plone/volto/b.svg?raw';`,
      [`${VOLTO}/src/b.svg`]: 'original',
      'node_modules/first/src/customizations/volto/b.svg': 'shadow',
    });
    expect(
      await load({
        module: { rules: [{ resourceQuery: /raw/, type: 'asset/source' }] },
      }),
    ).toBe('shadow');
  });
});

describe('shadows without effect', () => {
  it('are logged once, and are no warnings of webpack', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    createApp({
      'src/entry.js': 'export default 1;',
      'node_modules/first/src/customizations/volto/moved.js': '',
      'src/customizations/components/moved.js': '',
    });
    await load();
    await load();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toBe(
      [
        '[plone-registry] These files in `customizations` have no effect:',
        '  - node_modules/first/src/customizations/volto/moved.js: @plone/volto has no such file.',
        '  - src/customizations/components/moved.js: @plone/volto has no such file.',
      ].join('\n'),
    );
  });
});
