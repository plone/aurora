import type { LoaderFunctionArgs } from 'react-router';
import {
  CACHE_CONTROL,
  fetchBackendJSON,
  textResponse,
} from './sitemap.server';

/** Plone's default "robots.txt" setting, for a site whose setting is empty. */
export const DEFAULT_ROBOTSTXT = `Sitemap: {portal_url}/sitemap.xml.gz

User-agent: *
Disallow:
`;

/**
 * `/robots.txt`, as Volto serves it:
 *
 * 1. The `PLONE_ROBOTSTXT` environment variable, when it is set.
 * 2. Otherwise, the "robots.txt" setting of the Site control panel
 *    (`plone.robots_txt`), from the REST API's `@site` endpoint. Its
 *    `{portal_url}` placeholder becomes the public URL of the request, and
 *    its sitemap, the uncompressed `/sitemap-index.xml`.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  if (process.env.PLONE_ROBOTSTXT) {
    return robotsResponse(process.env.PLONE_ROBOTSTXT);
  }

  const site = await fetchBackendJSON<{ 'plone.robots_txt'?: string | null }>(
    '@site',
  );
  if (!site) return textResponse('Bad Gateway', 502);

  return robotsResponse(
    toPublicRobots(
      site['plone.robots_txt'] || DEFAULT_ROBOTSTXT,
      new URL(request.url).origin,
    ),
  );
}

/**
 * The robots.txt of the Site control panel for the public site: the public
 * URL for `{portal_url}`, and the uncompressed sitemap index instead of the
 * gzipped one in `Sitemap:` lines, as Volto does.
 */
export function toPublicRobots(robots: string, origin: string) {
  return robots
    .replaceAll('{portal_url}', origin)
    .replace(
      /^(Sitemap:[ \t]*\S*?)\/sitemap\.xml\.gz(?=[ \t\r]*$)/gim,
      '$1/sitemap-index.xml',
    );
}

function robotsResponse(text: string) {
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': CACHE_CONTROL,
    },
  });
}
