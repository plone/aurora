import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { RouterContextProvider } from 'react-router';
import { localeCookie } from '@plone/react-router';
import { ploneLocaleContext } from '@plone/react-router/context';
import { getInstance, getLocale, i18nextMiddleware } from './i18next.server';

// The server loads the catalogs that the build bundles from the app's
// `public/locales`. The tests give it catalogs of their own.
vi.mock('./locales.server', async (importOriginal) => {
  const { createLocalesBackend } =
    await importOriginal<typeof import('./locales.server')>();
  const catalogs: Record<string, object> = {
    en: { cmsui: { save: 'Save' } },
    de: { cmsui: { save: 'Speichern' } },
  };
  return {
    BundledLocalesBackend: createLocalesBackend(async (language, namespace) =>
      namespace === 'common' ? catalogs[language] : undefined,
    ),
  };
});

describe('i18nextMiddleware', () => {
  let supportedLanguages: string[];
  let defaultLanguage: unknown;

  beforeEach(() => {
    ({ supportedLanguages, defaultLanguage } = config.settings);
    // The project's configuration is applied after this module is imported,
    // like in the app, where a middleware installs it on the first request.
    config.settings.defaultLanguage = 'en';
    config.settings.supportedLanguages = ['en', 'de'];
  });

  afterEach(() => {
    config.settings.defaultLanguage = defaultLanguage;
    config.settings.supportedLanguages = supportedLanguages;
  });

  const runMiddleware = async (request: Request) => {
    const context = new RouterContextProvider();
    await i18nextMiddleware(
      {
        request,
        context,
        params: {},
        pattern: '/',
        url: new URL(request.url),
      },
      async () => new Response(),
    );
    return context;
  };

  it('uses the configured languages, not the ones at import time', async () => {
    const context = await runMiddleware(
      new Request('http://localhost:3000/?lng=de'),
    );

    expect(getLocale(context)).toBe('de');
    expect(getInstance(context).t('cmsui.save')).toBe('Speichern');
  });

  it('sets the locale in ploneLocaleContext for add-ons', async () => {
    const context = await runMiddleware(
      new Request('http://localhost:3000/?lng=de'),
    );

    expect(context.get(ploneLocaleContext)).toBe('de');
  });

  it('reads the language from the locale cookie', async () => {
    const context = await runMiddleware(
      new Request('http://localhost:3000/', {
        headers: { Cookie: await localeCookie.serialize('de') },
      }),
    );

    expect(getLocale(context)).toBe('de');
    expect(getInstance(context).t('cmsui.save')).toBe('Speichern');
  });

  it('falls back to the default language for unsupported ones', async () => {
    const context = await runMiddleware(
      new Request('http://localhost:3000/?lng=it'),
    );

    expect(getLocale(context)).toBe('en');
    expect(getInstance(context).t('cmsui.save')).toBe('Save');
  });
});
