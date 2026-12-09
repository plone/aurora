import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Plugin, UserConfig } from 'vite';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PloneAuroraVitePlugin } from './vite';

// The registry plugin generates the app's `.plone` files in the working
// directory when it's created.
vi.mock('@plone/registry/vite-plugin', () => ({
  PloneRegistryVitePlugin: () => ({ name: 'plone-registry' }),
}));

function getPlugin(name: string) {
  const plugin = PloneAuroraVitePlugin()
    .flat()
    .find((p) => (p as Plugin | undefined)?.name === name) as Plugin;
  expect(plugin).toBeDefined();
  return plugin;
}

function runConfigHook(plugin: Plugin, config: UserConfig) {
  const hook = plugin.config as (
    config: UserConfig,
    env: { command: 'build'; mode: string },
  ) => UserConfig | void;
  return hook(config, { command: 'build', mode: 'production' });
}

describe('PloneAuroraVitePlugin', () => {
  // An app that depends on `react` only: every other package comes with
  // `@plone/aurora`.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'plone-aurora-app-'));
  fs.mkdirSync(path.join(root, 'node_modules', 'react'), { recursive: true });
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  it('bundles the Plone packages into the server build', () => {
    const config = runConfigHook(getPlugin('plone-aurora:config'), {});
    expect(config?.ssr?.noExternal).toEqual([/^@plone\//]);
  });

  it('resolves the optimizeDeps entries that the app lacks through @plone/aurora', () => {
    const config: UserConfig = {
      root,
      optimizeDeps: {
        include: [
          'react',
          'i18next',
          '@plone/cmsui > clsx',
          '@plone/aurora',
          'not-a-package',
        ],
      },
      ssr: { optimizeDeps: { include: ['isbot'] } },
    };
    runConfigHook(getPlugin('plone-aurora:optimize-deps'), config);

    expect(config.optimizeDeps?.include).toEqual([
      // The app has it.
      'react',
      // The app doesn't, @plone/aurora does.
      '@plone/aurora > i18next',
      '@plone/aurora > @plone/cmsui > clsx',
      '@plone/aurora',
      // Neither has it: Vite reports it, as before.
      'not-a-package',
    ]);
    expect(config.ssr?.optimizeDeps?.include).toEqual([
      '@plone/aurora > isbot',
    ]);
  });

  describe('the server stubs', () => {
    const plugin = () => getPlugin('plone-aurora:server-stubs');
    const call = <T>(hook: unknown, ...args: unknown[]) =>
      (hook as (...a: unknown[]) => T)(...args);
    type Hook = { filter: { id: RegExp }; handler: unknown };
    const resolveId = (id: string) => {
      const hook = plugin().resolveId as unknown as Hook;
      return hook.filter.id.test(id) ? call(hook.handler, id) : undefined;
    };
    const load = (id: string) => {
      const hook = plugin().load as unknown as Hook;
      return hook.filter.id.test(id)
        ? call<string>(hook.handler, id)
        : undefined;
    };

    it('applies to the server build only', () => {
      const applies = (consumer: 'client' | 'server') =>
        call<boolean>(plugin().applyToEnvironment, { config: { consumer } });
      expect(applies('server')).toBe(true);
      expect(applies('client')).toBe(false);
    });

    it('replaces juice with a function that returns the HTML as it is', async () => {
      const id = resolveId('juice') as string;
      expect(id).toMatch(/^\0/);
      const source = load(id) as string;
      const { default: juice } = await import(
        `data:text/javascript,${encodeURIComponent(source)}`
      );
      expect(juice('<p style="color: red">Hi</p>')).toBe(
        '<p style="color: red">Hi</p>',
      );
    });

    it('replaces raf with a timer', async () => {
      const source = load(resolveId('raf') as string) as string;
      const { default: raf } = await import(
        `data:text/javascript,${encodeURIComponent(source)}`
      );
      const time = await new Promise((resolve) => raf(resolve));
      expect(typeof time).toBe('number');
      const cancelled = vi.fn();
      raf.cancel(raf(cancelled));
      await new Promise((resolve) => setTimeout(resolve, 40));
      expect(cancelled).not.toHaveBeenCalled();
    });

    it('leaves the other packages alone', () => {
      expect(resolveId('@platejs/juice')).toBeUndefined();
      expect(resolveId('juice/client')).toBeUndefined();
      expect(resolveId('react')).toBeUndefined();
      expect(load('/app/root.tsx')).toBeUndefined();
    });
  });
});
