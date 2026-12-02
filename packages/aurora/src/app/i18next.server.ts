import type { RouterContextProvider } from 'react-router';
import { initReactI18next } from 'react-i18next';
import { createI18nextMiddleware } from 'remix-i18next';
import { getI18nOptions } from './i18n'; // your i18n configuration file
import { localeCookie } from '@plone/react-router';
import { ploneLocaleContext } from '@plone/react-router/context';
import { BundledLocalesBackend } from './locales.server';

let i18next: createI18nextMiddleware.ReturnType | undefined;

// Build the middleware on the first request, not at module load: the project
// and its add-ons set the supported languages after this module is imported,
// in the server configuration that the root middleware installs first.
function getI18next() {
  if (!i18next) {
    const i18n = getI18nOptions();
    i18next = createI18nextMiddleware({
      detection: {
        supportedLanguages: i18n.supportedLngs,
        fallbackLanguage: i18n.fallbackLng,
        cookie: localeCookie,
      },
      // This is the configuration for i18next used
      // when translating messages server-side only
      i18next: {
        ...i18n,
        ns: i18n.defaultNS,
      },
      // The i18next plugins the middleware's instance uses. The catalogs are
      // bundled into the server build (see `./locales.server`), not read from
      // the disk.
      plugins: [BundledLocalesBackend, initReactI18next],
    });
  }
  return i18next;
}

// After detecting the locale, set it in `ploneLocaleContext`, so add-ons can
// read it without knowing how the app does i18n.
export const i18nextMiddleware: createI18nextMiddleware.ReturnType[0] = (
  args,
  next,
) =>
  getI18next()[0](args, () => {
    args.context.set(ploneLocaleContext, getLocale(args.context));
    return next();
  });

export const getLocale = (context: Readonly<RouterContextProvider>) =>
  getI18next()[1](context);

export const getInstance = (context: Readonly<RouterContextProvider>) =>
  getI18next()[2](context);
