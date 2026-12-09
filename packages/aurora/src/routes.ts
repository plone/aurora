import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { route } from '@react-router/dev/routes';
import type { RouteConfigEntry } from '@react-router/dev/routes';

export { getAddonRoutesConfig } from '@plone/react-router/routes';

// This module is built to `dist/routes.js`: the route modules are in `src/app`.
const appDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'app',
);

/**
 * The routes of Plone Aurora itself, for the app's `routes.ts`:
 *
 * ```ts
 * import type { RouteConfig } from '@react-router/dev/routes';
 * import { auroraRoutes, getAddonRoutesConfig } from '@plone/aurora/routes';
 *
 * export default [
 *   ...auroraRoutes(),
 *   ...getAddonRoutesConfig(),
 * ] satisfies RouteConfig;
 * ```
 *
 * - `ok`: a health check, which answers without the backend.
 * - `robots.txt`: the `PLONE_ROBOTSTXT` environment variable, or the
 *   "robots.txt" setting of the Site control panel, from `@site`.
 * - `sitemap-index.xml`, `sitemap.xml` and `sitemap.xml.gz`: the index of
 *   the XML sitemaps, from `@search`. The root middleware serves the
 *   sitemaps it lists, `sitemap1.xml.gz`, `sitemap2.xml.gz`…
 * - `site.webmanifest`: the web app manifest, with the site title and
 *   language. A `site.webmanifest` file in a `public` folder replaces it.
 * - `@reset-fetcher`: the route that resets a fetcher's data.
 *
 * `getAddonRoutesConfig()` is re-exported from `@plone/react-router/routes`,
 * so that the app's `routes.ts` only imports `@plone/aurora`.
 */
export function auroraRoutes(): RouteConfigEntry[] {
  return [
    route('ok', path.join(appDir, 'okroute.tsx'), { id: 'ok' }),
    route('robots.txt', path.join(appDir, 'robotstxt.tsx'), {
      id: 'robots.txt',
    }),
    route('sitemap.xml.gz', path.join(appDir, 'sitemap.tsx'), {
      id: 'sitemap.xml.gz',
    }),
    route('sitemap-index.xml', path.join(appDir, 'sitemap.tsx'), {
      id: 'sitemap-index.xml',
    }),
    route('sitemap.xml', path.join(appDir, 'sitemap.tsx'), {
      id: 'sitemap.xml',
    }),
    route('site.webmanifest', path.join(appDir, 'webmanifest.tsx'), {
      id: 'site.webmanifest',
    }),
    route('@reset-fetcher', path.join(appDir, 'reset-fetcher.tsx'), {
      id: 'reset-fetcher',
    }),
  ];
}
