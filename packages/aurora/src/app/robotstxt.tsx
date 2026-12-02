import type { LoaderFunctionArgs } from 'react-router';
import { fetchBackendFile, toPublicURLs } from './backend-files.server';

/**
 * `/robots.txt`, as Volto serves it:
 *
 * 1. The `PLONE_ROBOTSTXT` environment variable, when it is set.
 * 2. Otherwise, the backend's `robots.txt` view, which renders the
 *    "robots.txt" setting of the Site control panel (`plone.robots_txt`).
 *    Its `{portal_url}` becomes the backend URL, replaced here with the
 *    public one.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const headers = { 'Content-Type': 'text/plain; charset=utf-8' };

  if (process.env.PLONE_ROBOTSTXT) {
    return new Response(process.env.PLONE_ROBOTSTXT, { headers });
  }

  const response = await fetchBackendFile('robots.txt');
  if (!response.ok) {
    return new Response('Not Found', {
      status: response.status === 404 ? 404 : 502,
      headers,
    });
  }

  return new Response(toPublicURLs(await response.text(), request), {
    headers,
  });
}
