import type { LoaderFunctionArgs } from 'react-router';
import {
  CACHE_CONTROL,
  gzipResponse,
  sitemapIndex,
  textResponse,
} from './sitemap.server';

/**
 * The sitemap index, built from the REST API's `@search` endpoint, as Volto
 * does, so that it works with any backend that has it:
 *
 * - `/sitemap-index.xml` and `/sitemap.xml`: the index, uncompressed.
 * - `/sitemap.xml.gz`: the same index, gzipped, for the sites that already
 *   point search engines to it.
 *
 * It lists `/sitemap1.xml.gz`, `/sitemap2.xml.gz`…, each with up to 5000
 * items, which `sitemapBatchMiddleware` serves.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const xml = await sitemapIndex(url.origin);
  if (xml === undefined) return textResponse('Bad Gateway', 502);

  if (url.pathname.endsWith('.gz')) {
    return gzipResponse(xml, 'sitemap.xml.gz');
  }

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': CACHE_CONTROL,
    },
  });
}
