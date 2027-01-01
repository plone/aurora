// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  build,
  createServer,
  type InlineConfig,
  type ViteDevServer,
} from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddonRegistry } from './addon-registry/addon-registry';
import {
  createShadowing,
  describeUnusedShadows,
} from './addon-registry/shadowing';
import { shadowingPlugin } from '../vite-plugin';

let root: string;
let server: ViteDevServer | undefined;

type Files = Record<string, string>;

function write(files: Files) {
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

const pkg = (name: string, extra: object = {}) =>
  JSON.stringify({ name, version: '1.0.0', type: 'module', ...extra });

/** An app with the add-ons `first` and `second`, which shadow `target`. */
function createApp(files: Files, addons = ['target', 'first', 'second']) {
  write({
    'package.json': pkg('app', {
      addons,
      dependencies: Object.fromEntries(addons.map((name) => [name, '*'])),
    }),
    'node_modules/target/package.json': pkg('target', { main: 'index.ts' }),
    'node_modules/target/index.ts': 'export default (config) => config;',
    'node_modules/first/package.json': pkg('first', { main: 'index.ts' }),
    'node_modules/first/index.ts': 'export default (config) => config;',
    'node_modules/second/package.json': pkg('second', { main: 'index.ts' }),
    'node_modules/second/index.ts': 'export default (config) => config;',
    ...files,
  });
}

function getConfig(): InlineConfig {
  const { registry } = AddonRegistry.init(root);
  return {
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: shadowingPlugin({ registry }),
    // As `PloneRegistryVitePlugin` does for the registered add-ons.
    resolve: {
      alias: Object.values(registry.packages).map((addon) => ({
        find: addon.name,
        replacement: addon.basePath!,
      })),
    },
  };
}

/** The default export of the app's `entry.ts`, in Vite's dev server. */
async function loadInDev() {
  server = await createServer({
    ...getConfig(),
    appType: 'custom',
    server: { middlewareMode: true, ws: false },
  });
  return (await server.ssrLoadModule('/entry.ts')).default;
}

/** The default export of the app's `entry.ts`, built for the server. */
async function loadBuilt() {
  const outDir = path.join(root, 'out');
  await build({ ...getConfig(), build: { ssr: 'entry.ts', outDir } });
  const file = fs
    .readdirSync(outDir)
    .find((name) => /^entry\.m?js$/.test(name));
  return (await import(pathToFileURL(path.join(outDir, file!)).href)).default;
}

/** The value in Vite's dev server, after checking that the build agrees. */
async function load() {
  const value = await loadInDev();
  expect(await loadBuilt()).toEqual(value);
  return value;
}

beforeEach(() => {
  root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'plone-shadowing-')),
  );
});

afterEach(async () => {
  await server?.close();
  server = undefined;
  fs.rmSync(root, { recursive: true, force: true });
});

describe('shadows an add-on', () => {
  it('whatever the import looks like', async () => {
    const original = `export const value = 'original';`;
    const shadow = `export const value = 'shadow';`;
    createApp({
      'entry.ts': `
        import { value as direct } from 'target/Direct';
        import { all } from 'target/all';
        export default all().then((values) => ({ direct, ...values }));`,
      'node_modules/target/all.ts': `
        import { value as relative } from './Relative';
        import { value as withExtension } from './Extension.ts';
        import { value as index } from './components/Index';
        import data from './data.json';
        import { value as besideFolder } from './Beside';
        import './effect';
        export const all = async () => ({
          relative, withExtension, index, besideFolder,
          json: data.value,
          sideEffect: globalThis.shadowingEffect,
          dynamic: (await import('./Dynamic')).value,
        });`,
      ...Object.fromEntries(
        [
          'Direct.ts',
          'Relative.ts',
          'Extension.ts',
          'components/Index/index.ts',
          'Beside.ts',
          'Dynamic.ts',
        ].flatMap((file) => [
          [`node_modules/target/${file}`, original],
          [`node_modules/first/customizations/target/${file}`, shadow],
        ]),
      ),
      'node_modules/target/Beside/other.ts': original,
      'node_modules/target/data.json': '{"value":"original"}',
      'node_modules/target/effect.ts': `globalThis.shadowingEffect = 'original';`,
      'node_modules/first/customizations/target/data.json':
        '{"value":"shadow"}',
      'node_modules/first/customizations/target/effect.ts': `globalThis.shadowingEffect = 'shadow';`,
    });

    expect(await load()).toEqual({
      direct: 'shadow',
      relative: 'shadow',
      withExtension: 'shadow',
      index: 'shadow',
      besideFolder: 'shadow',
      json: 'shadow',
      sideEffect: 'shadow',
      dynamic: 'shadow',
    });
  });

  it('with its code in `src`, with or without `src` in the path', async () => {
    createApp({
      'entry.ts': `import * as all from 'target'; export default { ...all };`,
      'node_modules/target/package.json': pkg('target', {
        main: 'src/index.ts',
      }),
      'node_modules/target/src/index.ts': `
        export { a } from './a';
        export { b } from './b';`,
      'node_modules/target/src/a.ts': `export const a = 'original';`,
      'node_modules/target/src/b.ts': `export const b = 'original';`,
      'node_modules/first/customizations/target/a.ts': `export const a = 'shadow';`,
      'node_modules/first/customizations/target/src/b.ts': `export const b = 'shadow';`,
    });
    expect(await load()).toEqual({ a: 'shadow', b: 'shadow' });
  });

  it('with a shadow in another flavor of JavaScript, in `src/customizations`', async () => {
    createApp({
      'entry.ts': `export { a as default } from 'target/a';`,
      'node_modules/target/a.jsx': `export const a = 'original';`,
      'node_modules/first/src/customizations/target/a.ts': `export const a: string = 'shadow';`,
    });
    expect(await load()).toBe('shadow');
  });

  it('with any script as the shadow of any other, with or without the extension', async () => {
    const extensions = ['js', 'jsx', 'ts', 'tsx', 'mjs'];
    const pairs = extensions.flatMap((original) =>
      extensions.map((shadow) => ({
        original,
        shadow,
        name: `${original}-by-${shadow}`,
      })),
    );
    // Only TypeScript files can have types.
    const code = (value: string, extension: string) =>
      `export default '${value}'${extension.startsWith('ts') ? ' as string' : ''};`;
    const files: Files = {};
    for (const { original, shadow, name } of pairs) {
      files[`node_modules/target/${name}.${original}`] = code(
        'original',
        original,
      );
      files[`node_modules/first/customizations/target/${name}.${shadow}`] =
        code('shadow', shadow);
    }
    createApp({
      ...files,
      'entry.ts': `
        ${pairs
          .map(
            ({ original, name }, i) => `
        import bare${i} from 'target/${name}';
        import full${i} from 'target/${name}.${original}';`,
          )
          .join('')}
        export default {
          ${pairs.map(({ name }, i) => `'${name}': [bare${i}, full${i}],`).join('\n')}
        };`,
    });
    expect(await load()).toEqual(
      Object.fromEntries(pairs.map(({ name }) => [name, ['shadow', 'shadow']])),
    );
  });

  it('with the same extension first, when a package has several', async () => {
    createApp({
      'entry.ts': `
        import js from 'target/a.js';
        import ts from 'target/a.ts';
        export default { js, ts };`,
      'node_modules/target/a.js': `export default 'original';`,
      'node_modules/target/a.ts': `export default 'original';`,
      'node_modules/first/customizations/target/a.js': `export default 'shadow';`,
    });
    expect(await load()).toEqual({ js: 'shadow', ts: 'original' });
  });

  it('keeps the query of the import', async () => {
    createApp({
      'entry.ts': `export { default } from 'target/a.svg?raw';`,
      'node_modules/target/a.svg': '<svg>original</svg>',
      'node_modules/first/customizations/target/a.svg': '<svg>shadow</svg>',
    });
    expect(await load()).toBe('<svg>shadow</svg>');
  });
});

describe('the query of a shadowed file', () => {
  it.each([
    ['?url', '?url'],
    ['?v=1a2b', ''],
    ['?v=1a2b&url', '?url'],
    ['?url&v=1a2b', '?url'],
  ])('%s becomes "%s"', async (query, expected) => {
    createApp({
      'node_modules/target/a.ts': '',
      'node_modules/first/customizations/target/a.ts': '',
    });
    const { registry } = AddonRegistry.init(root);
    const { resolveId } = shadowingPlugin({ registry })[0] as any;
    const id = path.join(root, 'node_modules/target/a.ts') + query;
    const context = { resolve: async () => ({ id }) };
    const result = await resolveId.call(context, './a', '/app/entry.ts', {});
    expect(result.id).toBe(
      path.join(root, 'node_modules/first/customizations/target/a.ts') +
        expected,
    );
  });
});

describe('a package without an entry file', () => {
  it('has its files looked up as any other', () => {
    createApp({
      'node_modules/target/a.ts': '',
      'node_modules/first/customizations/target/a.ts': '',
      'node_modules/first/customizations/no-entry/a.js': '',
      'node_modules/no-entry/package.json': pkg('no-entry', {
        main: false,
        module: false,
      }),
      'node_modules/no-entry/a.js': '',
      'node_modules/no-entry/b.js': '',
    });
    const { registry } = AddonRegistry.init(root);
    const { resolve } = createShadowing(registry);
    const file = (name: string) => path.join(root, 'node_modules', name);
    expect(resolve(file('no-entry/a.js'))).toBe(
      file('first/customizations/no-entry/a.js'),
    );
    expect(resolve(file('no-entry/b.js'))).toBeUndefined();
  });
});

describe('several shadows of one file', () => {
  const files = {
    'entry.ts': `export { a as default } from 'target/a';`,
    'node_modules/target/a.ts': `export const a = 'original';`,
  };

  it('lets the add-on that is loaded last win', async () => {
    createApp({
      ...files,
      'node_modules/first/customizations/target/a.ts': `export const a = 'first';`,
      'node_modules/second/customizations/target/a.ts': `export const a = 'second';`,
    });
    expect(await load()).toBe('second');
  });

  it('lets each one wrap the one before it', async () => {
    const wrap = (name: string) =>
      `import { a as original } from 'target/a'; export const a = \`${name}(\${original})\`;`;
    createApp({
      ...files,
      'node_modules/first/customizations/target/a.ts': wrap('first'),
      'node_modules/second/customizations/target/a.ts': wrap('second'),
    });
    expect(await load()).toBe('second(first(original))');
  });
});

describe('shadows a package that is not an add-on', () => {
  const library = {
    'node_modules/library/package.json': pkg('library', { main: 'index.js' }),
    'node_modules/library/index.js': `export { a } from './a.js';`,
    'node_modules/library/a.js': `export const a = 'original';`,
    'node_modules/first/customizations/library/a.js': `export const a = 'shadow';`,
  };

  it('also when another library imports it', async () => {
    createApp({
      'entry.ts': `
        import { a } from 'library';
        import { b } from 'user';
        export default { a, b };`,
      ...library,
      'node_modules/user/package.json': pkg('user', {
        main: 'index.js',
        dependencies: { library: '*' },
      }),
      'node_modules/user/index.js': `export { a as b } from 'library';`,
    });
    const app = JSON.parse(
      fs.readFileSync(path.join(root, 'package.json'), 'utf-8'),
    );
    app.dependencies.user = '*';
    write({ 'package.json': JSON.stringify(app) });

    expect(await load()).toEqual({ a: 'shadow', b: 'shadow' });
  });

  it('in each version of it that is installed', async () => {
    createApp({
      'entry.ts': `
        import { a } from 'library';
        import { b } from 'target/b';
        export default { a, b };`,
      ...library,
      'node_modules/target/b.ts': `export { a as b } from 'library';`,
      'node_modules/target/node_modules/library/package.json': pkg('library', {
        version: '2.0.0',
        main: 'src/index.js',
      }),
      'node_modules/target/node_modules/library/src/index.js': `export { a } from './a.js';`,
      'node_modules/target/node_modules/library/src/a.js': `export const a = 'original 2';`,
    });
    expect(await load()).toEqual({ a: 'shadow', b: 'shadow' });
  });

  it('and lets Vite convert its CommonJS dependencies', () => {
    createApp({
      ...library,
      'node_modules/library/package.json': pkg('library', {
        main: 'index.js',
        dependencies: { 'old-one': '*', 'new-one': '*' },
      }),
      'node_modules/old-one/package.json': '{"name":"old-one"}',
      'node_modules/old-one/index.js': 'module.exports = 1;',
      'node_modules/new-one/package.json': '{"name":"new-one"}',
      'node_modules/new-one/index.js': 'export default 1;',
    });
    const { registry } = AddonRegistry.init(root);
    const userConfig = {
      optimizeDeps: {
        include: ['library', 'framework > library/a.js', 'other'],
      },
    };
    const [plugin, optimizeDepsPlugin] = shadowingPlugin({ registry }) as any[];

    expect(plugin.config()).toEqual({
      ssr: { noExternal: ['library'], optimizeDeps: { exclude: ['library'] } },
      optimizeDeps: { exclude: ['library'], include: ['library > old-one'] },
    });
    optimizeDepsPlugin.config.handler(userConfig);
    expect(userConfig.optimizeDeps.include).toEqual(['other']);
  });
});

describe('a library that the app does not depend on itself', () => {
  beforeEach(() => {
    createApp({
      'node_modules/first/node_modules/library/package.json': pkg('library', {
        main: 'index.js',
        dependencies: { 'old-one': '*' },
      }),
      'node_modules/first/node_modules/library/index.js':
        "export const a = 'original';",
      'node_modules/first/node_modules/old-one/package.json':
        '{"name":"old-one"}',
      'node_modules/first/node_modules/old-one/index.js': 'module.exports = 1;',
      'node_modules/first/customizations/library/index.js':
        "export const a = 'shadow';",
    });
  });

  it('is found from the add-on, also by the packages that Vite optimized', async () => {
    write({
      'entry.ts': `export { a as default } from './optimized.js';`,
      'optimized.js': `export { a } from 'library';`,
    });
    expect(await loadInDev()).toBe('shadow');
  });

  it('has its CommonJS dependencies found from the add-on', () => {
    const { registry } = AddonRegistry.init(root);
    const [plugin] = shadowingPlugin({ registry }) as any[];
    expect(plugin.config().optimizeDeps.include).toEqual([
      'first > library > old-one',
    ]);
  });
});

describe('leaves alone', () => {
  it('the Vite config, without shadows of libraries', () => {
    createApp({});
    const { registry } = AddonRegistry.init(root);
    expect(
      (shadowingPlugin({ registry })[0] as any).config({}),
    ).toBeUndefined();
  });

  it('the imports that can not lead to a shadow', async () => {
    createApp({
      'node_modules/target/a.ts': '',
      'node_modules/first/customizations/target/a.ts': '',
    });
    const { registry } = AddonRegistry.init(root);
    const { resolveId } = shadowingPlugin({ registry })[0] as any;
    const resolve = vi.fn();

    await resolveId.call({ resolve }, 'react', '/app/entry.ts', {});
    await resolveId.call({ resolve }, './b', '/app/entry.ts', {});
    expect(resolve).not.toHaveBeenCalled();
    await resolveId.call({ resolve }, './a', '/app/entry.ts', {});
    expect(resolve).toHaveBeenCalledOnce();
  });

  it('the route modules, which React Router finds by their path', async () => {
    createApp({
      'node_modules/target/route.tsx': '',
      'node_modules/first/customizations/target/route.tsx': '',
    });
    const { registry } = AddonRegistry.init(root);
    const { resolveId } = shadowingPlugin({ registry })[0] as any;
    const file = path.join(root, 'node_modules/target/route.tsx');
    const resolve = async () => ({ id: file });
    const run = async (importer?: string) =>
      (await resolveId.call({ resolve }, file, importer, {}))?.id;

    expect(await run()).toBeUndefined();
    expect(await run('\0virtual:react-router/server-build')).toBeUndefined();
    expect(await run(file)).toBe(file);
    expect(await run('/app/entry.ts')).toBe(
      path.join(root, 'node_modules/first/customizations/target/route.tsx'),
    );
  });
});

describe('the shadows without effect', () => {
  it('are reported with the reason', () => {
    createApp({
      'node_modules/compiled/package.json': pkg('compiled', {
        main: 'dist/index.js',
      }),
      'node_modules/compiled/dist/index.js': '',
      'node_modules/compiled/src/a.ts': '',
      'node_modules/commonjs/package.json': '{"name":"commonjs"}',
      'node_modules/commonjs/index.js': `require('./a');`,
      'node_modules/commonjs/a.js': '',
      'node_modules/first/customizations/target/index.ts': `import './helper';`,
      'node_modules/first/customizations/target/helper.ts': '',
      'node_modules/first/customizations/target/moved.ts': '',
      'node_modules/first/customizations/@scope/missing/a.ts': '',
      'node_modules/first/customizations/compiled/a.ts': '',
      'node_modules/first/customizations/commonjs/a.js': '',
      'node_modules/first/customizations/volto/components/a.jsx': '',
    });
    const { registry } = AddonRegistry.init(root);
    const { unused, packages } = createShadowing(registry);

    expect(packages).toEqual(['target']);
    expect(describeUnusedShadows(unused, root)).toBe(
      [
        '[plone-registry] These files in `customizations` have no effect:',
        "  - node_modules/first/customizations/@scope/missing/a.ts: @scope/missing isn't installed.",
        "  - node_modules/first/customizations/commonjs/a.js: commonjs is a CommonJS package, which can't be shadowed.",
        "  - node_modules/first/customizations/compiled/a.ts: compiled is compiled, and compiled packages can't be shadowed.",
        '  - node_modules/first/customizations/target/moved.ts: target has no such file.',
      ].join('\n'),
    );
  });

  it('are logged once', () => {
    createApp({ 'node_modules/first/customizations/target/moved.ts': '' });
    const { registry } = AddonRegistry.init(root);
    const warn = vi.fn();
    for (let i = 0; i < 2; i++) {
      (shadowingPlugin({ registry })[0] as any).configResolved({
        logger: { warn },
      });
    }
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('moved.ts'));
  });

  it('are not logged when there are none', () => {
    createApp({});
    const { registry } = AddonRegistry.init(root);
    const warn = vi.fn();
    (shadowingPlugin({ registry })[0] as any).configResolved({
      logger: { warn },
    });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('the development server', () => {
  it('follows the shadows that are added and removed', async () => {
    createApp({
      'entry.ts': `export { a as default } from 'target/a';`,
      'node_modules/target/a.ts': `export const a = 'original';`,
      'node_modules/first/customizations/target/b.ts': '',
      'node_modules/target/b.ts': '',
    });
    const shadow = path.join(
      root,
      'node_modules/first/customizations/target/a.ts',
    );
    expect(await loadInDev()).toBe('original');
    const reload = async () =>
      (await server!.ssrLoadModule('/entry.ts')).default;

    fs.writeFileSync(shadow, `export const a = 'shadow';`);
    server!.watcher.emit('add', shadow);
    expect(await reload()).toBe('shadow');

    // A second one replaces the first, which the app no longer imports.
    const second = shadow.replace('/first/', '/second/');
    fs.mkdirSync(path.dirname(second), { recursive: true });
    fs.writeFileSync(second, `export const a = 'second';`);
    server!.watcher.emit('add', second);
    expect(await reload()).toBe('second');

    fs.rmSync(second);
    server!.watcher.emit('unlink', second);
    expect(await reload()).toBe('shadow');

    fs.rmSync(shadow);
    server!.watcher.emit('unlink', shadow);
    expect(await reload()).toBe('original');
  });
});
