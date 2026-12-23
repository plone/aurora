import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addonPublicFilesPlugin,
  applyViteExtenders,
  getAddonPublicFiles,
  relativeToAbsoluteImportPlugin,
  stylesAliases,
} from '../vite-plugin';

describe('relativeToAbsoluteImportPlugin', () => {
  let plugin: any;

  const packages = {
    '@plone/layout': {
      name: '@plone/layout',
      version: '1.0.0-alpha.1',
      isPublishedPackage: true,
      isRegisteredAddon: true,
      modulePath: '/Development/plone/seven-add-on/core/packages/layout',
      packageJson:
        '/Development/plone/seven-add-on/core/packages/layout/package.json',
      basePath: '/Development/plone/seven-add-on/core/packages/layout',
      addons: [],
    },
  };

  it('should have a name property', () => {
    plugin = relativeToAbsoluteImportPlugin({ packages });
    expect(plugin.name).toBe('relative-to-absolute-imports');
  });

  it('should handle: `./`', async () => {
    plugin = relativeToAbsoluteImportPlugin({ packages });
    const code = `import something from './module';`;
    const id = '/Development/plone/seven-add-on/core/packages/layout/index.ts';
    const result = await plugin.transform(code, id);

    expect(result.code).toContain(
      `import something from '@plone/layout/module';`,
    );
  });

  it('should handle: `../`', async () => {
    plugin = relativeToAbsoluteImportPlugin({ packages });
    const code = `import something from '../config';`;
    const id =
      '/Development/plone/seven-add-on/core/packages/layout/components/App.tsx';
    const result = await plugin.transform(code, id);

    expect(result.code).toContain(
      `import something from '@plone/layout/config';`,
    );
  });

  it('should handle: `.`', async () => {
    plugin = relativeToAbsoluteImportPlugin({ packages });
    const code = `import something from '.';`;
    const id =
      '/Development/plone/seven-add-on/core/packages/layout/components/App.tsx';
    const result = await plugin.transform(code, id);

    expect(result.code).toContain(
      `import something from '@plone/layout/components';`,
    );
  });

  it('should handle: `..`', async () => {
    plugin = relativeToAbsoluteImportPlugin({ packages });
    const code = `import something from '..';`;
    const id =
      '/Development/plone/seven-add-on/core/packages/layout/components/App.tsx';
    const result = await plugin.transform(code, id);

    expect(result.code).toContain(`import something from '@plone/layout/';`);
  });

  it('should not transform absolute imports', () => {
    const code = `import something from '@plone/types';`;
    const id = '/Development/plone/seven-add-on/core/packages/layout/index.ts';
    const result = plugin.transform(code, id);

    expect(result.code).toBeUndefined();
  });
});

describe('stylesAliases', () => {
  const ploneDir = '/my/app/.plone';
  const resolve = (importee: string) => {
    const alias = stylesAliases(ploneDir).find(({ find }) =>
      find.test(importee),
    );
    return alias ? importee.replace(alias.find, alias.replacement) : importee;
  };

  it('resolves the styles of each UI to the app stylesheet', () => {
    expect(resolve('@plone/registry/styles/cmsui.css')).toBe(
      '/my/app/.plone/cmsui.css',
    );
    expect(resolve('@plone/registry/styles/publicui.css')).toBe(
      '/my/app/.plone/publicui.css',
    );
  });

  it('keeps the query of the import', () => {
    expect(resolve('@plone/registry/styles/cmsui.css?url')).toBe(
      '/my/app/.plone/cmsui.css?url',
    );
  });

  it('does not resolve other imports', () => {
    expect(resolve('@plone/registry/styles/content.css')).toBe(
      '@plone/registry/styles/content.css',
    );
    expect(resolve('@plone/cmsui/styles/cmsui.css')).toBe(
      '@plone/cmsui/styles/cmsui.css',
    );
  });
});

describe('applyViteExtenders', () => {
  const env = { command: 'build', mode: 'production', isSsrBuild: true };
  const loaderOf =
    (extenders: Record<string, unknown>) => async (file: string) =>
      extenders[file];

  it('applies the extenders in order, with the context of the run', async () => {
    const config: Record<string, any> = { optimizeDeps: { include: ['a'] } };
    const contexts: unknown[] = [];
    const extend = (entry: string) => (current: any, context: unknown) => {
      contexts.push(context);
      return {
        ...current,
        optimizeDeps: { include: [...current.optimizeDeps.include, entry] },
      };
    };

    await applyViteExtenders(
      config,
      env,
      ['first', 'second'],
      loaderOf({ first: extend('b'), second: extend('c') }),
    );

    expect(config.optimizeDeps.include).toEqual(['a', 'b', 'c']);
    expect(contexts).toEqual([
      { command: 'build', mode: 'production', isSsrBuild: true },
      { command: 'build', mode: 'production', isSsrBuild: true },
    ]);
  });

  it('changes the config in place, removing what an extender left out', async () => {
    const config: Record<string, any> = { define: { A: 1 }, server: {} };

    const result = await applyViteExtenders(
      config,
      env,
      ['drop-define'],
      loaderOf({ 'drop-define': () => ({ server: {} }) }),
    );

    expect(result).toBe(config);
    expect(config).toEqual({ server: {} });
  });

  it('fails when an extender returns nothing', async () => {
    await expect(
      applyViteExtenders({}, env, ['broken'], loaderOf({ broken: () => {} })),
    ).rejects.toThrow("broken doesn't return the config");
  });

  it('fails when a file exports no function', async () => {
    await expect(
      applyViteExtenders({}, env, ['empty'], loaderOf({ empty: undefined })),
    ).rejects.toThrow('empty must export a function');
  });

  it('warns that it cannot change the plugins', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await applyViteExtenders(
      { plugins: [] },
      env,
      ['plugins'],
      loaderOf({ plugins: (current: any) => ({ ...current, plugins: [{}] }) }),
    );

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('changed the plugins'),
    );
    warn.mockRestore();
  });
});

describe('add-on public files', () => {
  let root: string;
  const write = (file: string, content: string) => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'addon-public-'));
    write('layout/public/favicon.ico', 'layout ico');
    write('layout/public/icon.svg', 'layout svg');
    write('layout/public/icons/touch.png', 'layout touch');
    write('theme/public/favicon.ico', 'theme ico');
    write('theme/public/icons/touch.png', 'theme touch');
    write('app/public/icon.svg', 'app svg');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('lets a later add-on override an earlier one, and leaves out the app files', () => {
    const files = getAddonPublicFiles(
      [path.join(root, 'layout/public'), path.join(root, 'theme/public')],
      path.join(root, 'app/public'),
    );

    expect(Object.fromEntries(files)).toEqual({
      'favicon.ico': path.join(root, 'theme/public/favicon.ico'),
      'icons/touch.png': path.join(root, 'theme/public/icons/touch.png'),
    });
  });

  it('works without an app public folder', () => {
    const files = getAddonPublicFiles(
      [path.join(root, 'layout/public')],
      false,
    );
    expect([...files.keys()].sort()).toEqual([
      'favicon.ico',
      'icon.svg',
      'icons/touch.png',
    ]);
  });

  it('serves the files in development', async () => {
    const [devPlugin] = addonPublicFilesPlugin([
      path.join(root, 'layout/public'),
      path.join(root, 'theme/public'),
    ]) as any[];
    devPlugin.configResolved({ publicDir: path.join(root, 'app/public') });
    let middleware: any;
    devPlugin.configureServer({
      middlewares: { use: (fn: any) => (middleware = fn) },
    });

    const request = (url: string) =>
      new Promise<{ body?: string; type?: string; next?: true }>((resolve) => {
        const headers: Record<string, string> = {};
        const chunks: Buffer[] = [];
        const res = new Writable({
          write(chunk, _encoding, callback) {
            chunks.push(Buffer.from(chunk));
            callback();
          },
        }) as any;
        res.setHeader = (name: string, value: string) =>
          (headers[name] = value);
        res.on('finish', () =>
          resolve({
            body: Buffer.concat(chunks).toString(),
            type: headers['Content-Type'],
          }),
        );
        middleware({ method: 'GET', url }, res, () => resolve({ next: true }));
      });

    expect(await request('/favicon.ico?v=1')).toEqual({
      body: 'theme ico',
      type: 'image/x-icon',
    });
    expect(await request('/icon.svg')).toEqual({ next: true });
    expect(await request('/missing.png')).toEqual({ next: true });
  });

  it('adds the files to the client build only', () => {
    const [, buildPlugin] = addonPublicFilesPlugin([
      path.join(root, 'layout/public'),
    ]) as any[];
    expect(buildPlugin.apply).toBe('build');
    expect(
      buildPlugin.applyToEnvironment({ config: { consumer: 'client' } }),
    ).toBe(true);
    expect(
      buildPlugin.applyToEnvironment({ config: { consumer: 'server' } }),
    ).toBe(false);

    const emitted: any[] = [];
    buildPlugin.generateBundle.call({
      emitFile: (file: any) => emitted.push(file),
    });
    expect(emitted.map((file) => file.fileName).sort()).toEqual([
      'favicon.ico',
      'icon.svg',
      'icons/touch.png',
    ]);
  });
});
