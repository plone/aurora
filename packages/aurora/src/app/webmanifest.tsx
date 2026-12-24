import config from '@plone/registry';

/**
 * `/site.webmanifest`, the web app manifest that the layouts link to, with the
 * site title as its name and the site's default language, from the backend's
 * `@site` endpoint, and the icons that `@plone/layout` ships.
 *
 * A `site.webmanifest` file in the `public` folder of an add-on or of the app
 * replaces it: the server serves the public files before the routes.
 */
export async function loader() {
  const site = await fetchSite();
  const name = site?.['plone.site_title'] || 'Plone';
  const language = site?.['plone.default_language'];

  const manifest = {
    name,
    short_name: name,
    ...(language ? { lang: language } : {}),
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      {
        src: '/android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

/** The `@site` data, as the anonymous user, or nothing if it fails. */
async function fetchSite(): Promise<Record<string, unknown> | undefined> {
  try {
    const apiPath = String(config.settings.apiPath).replace(/\/+$/, '');
    const response = await fetch(`${apiPath}/@site`, {
      headers: { Accept: 'application/json' },
    });
    return response.ok ? await response.json() : undefined;
  } catch {
    return undefined;
  }
}
