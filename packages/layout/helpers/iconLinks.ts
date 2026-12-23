import type { LinkDescriptor } from 'react-router';

/**
 * The links to the site's icons and web app manifest, for the `links` export
 * of a layout route, as Volto has them.
 *
 * The links keep fixed URLs. `@plone/layout` ships the default files in its
 * `public` folder, `/site.webmanifest` is a route of the app, and an add-on or
 * the app overrides any of them with a file of the same name in its own
 * `public` folder.
 */
export const iconLinks: LinkDescriptor[] = [
  {
    rel: 'icon',
    href: '/favicon.ico',
    type: 'image/x-icon',
    sizes: 'any',
  },
  {
    rel: 'icon',
    href: '/icon.svg',
    type: 'image/svg+xml',
  },
  {
    rel: 'apple-touch-icon',
    href: '/apple-touch-icon.png',
    sizes: '180x180',
  },
  { rel: 'manifest', href: '/site.webmanifest' },
];
