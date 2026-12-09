import config from '@plone/registry';

/**
 * Fetches a file that a Plone view serves on the site root, like
 * `robots.txt` or `sitemap.xml.gz`, as the anonymous user: these files are
 * for crawlers, and Plone caches the sitemap for the anonymous user only.
 */
export function fetchBackendFile(path: string) {
  return fetch(`${backendURL()}/${path}`, { method: 'GET' });
}

/**
 * Replaces the backend URLs in a file that a Plone view rendered with the
 * public URLs of the request's origin, as `flattenToAppURL` does for the API
 * responses.
 */
export function toPublicURLs(text: string, request: Request) {
  return text.replaceAll(backendURL(), new URL(request.url).origin);
}

export async function gunzip(response: Response) {
  if (!response.body) return '';
  return new Response(
    response.body.pipeThrough(new DecompressionStream('gzip')),
  ).text();
}

export function gzip(text: string) {
  return new Response(text).body!.pipeThrough(new CompressionStream('gzip'));
}

function backendURL() {
  return String(config.settings.apiPath).replace(/\/+$/, '');
}
