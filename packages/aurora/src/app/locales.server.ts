import type { BackendModule, ResourceKey } from 'i18next';

// The translations of the app and its add-ons, which the registry generates
// into the app's `public/locales`. Vite resolves a pattern that starts with `/`
// from the app's folder, and bundles each catalog into the server build as a
// chunk of its own. So the server reads no file at runtime: it works from any
// working directory, and on runtimes without a file system, such as Vercel
// Functions, Netlify Functions or Cloudflare Workers.
const catalogs = import.meta.glob<ResourceKey>('/public/locales/*/*.json', {
  import: 'default',
});

/**
 * The catalog of a language and a namespace, or `undefined` if the app has
 * none.
 */
export async function loadLocale(
  language: string,
  namespace: string,
): Promise<ResourceKey | undefined> {
  const load = catalogs[`/public/locales/${language}/${namespace}.json`];
  return load ? await load() : undefined;
}

/**
 * An i18next backend that loads the catalogs with `load`. A language without
 * a catalog gets an empty one, so i18next falls back to the fallback language.
 */
export function createLocalesBackend(load: typeof loadLocale): BackendModule {
  return {
    type: 'backend',
    init() {},
    read(language, namespace, callback) {
      load(language, namespace).then(
        (catalog) => callback(null, catalog ?? {}),
        (error: Error) => callback(error, false),
      );
    },
  };
}

/** The i18next backend of the catalogs bundled into the server build. */
export const BundledLocalesBackend = createLocalesBackend(loadLocale);
