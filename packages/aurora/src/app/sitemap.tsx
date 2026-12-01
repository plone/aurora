import type { LoaderFunctionArgs } from 'react-router';
import {
  fetchBackendFile,
  gunzip,
  gzip,
  toPublicURLs,
} from './backend-files.server';

/**
 * The XML sitemaps, from the backend's `sitemap.xml.gz` view
 * (`plone.app.layout`), with its URLs replaced with the public ones:
 *
 * - `/sitemap.xml.gz`: the sitemap index, gzipped.
 * - `/sitemap.xml.gz?page=N`: the Nth sitemap, gzipped, with up to 5000
 *   items the anonymous user can view, and their last modification date.
 * - `/sitemap-index.xml`: the sitemap index, uncompressed, which the default
 *   `robots.txt` of Plone points to.
 *
 * The view answers only when "Expose sitemap.xml.gz" is enabled in the Site
 * control panel (`plone.enable_sitemap`). Otherwise, these answer 404.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const page = url.searchParams.get('page');
  const index = url.pathname.endsWith('/sitemap-index.xml');

  if (page !== null && (index || !/^[1-9]\d*$/.test(page))) {
    return notFound();
  }

  const response = await fetchBackendFile(
    page ? `sitemap.xml.gz?page=${page}` : 'sitemap.xml.gz',
  );
  if (!response.ok) {
    return response.status === 404 ? notFound() : notFound(502);
  }

  const xml = toPublicURLs(await gunzip(response), request);

  if (index) {
    return new Response(xml, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }

  return new Response(gzip(xml), {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="sitemap${page ?? ''}.xml.gz"`,
    },
  });
}

function notFound(status = 404) {
  return new Response(status === 404 ? 'Not Found' : 'Bad Gateway', {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
