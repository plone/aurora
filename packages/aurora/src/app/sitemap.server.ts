import type { MiddlewareFunction } from 'react-router';
import config from '@plone/registry';

/** The number of items in each sitemap, as in Volto and Plone. */
export const SITEMAP_BATCH_SIZE = 5000;

/** The path of a sitemap batch: `/sitemap1.xml.gz`, `/sitemap2.xml.gz`… */
const BATCH_PATH = /^\/sitemap([1-9]\d*)\.xml\.gz$/;

/** Search engines read these files rarely, and they change slowly. */
export const CACHE_CONTROL = 'public, max-age=3600';

interface SearchItem {
  '@id': string;
  modified?: string | null;
}

interface SearchResponse {
  items: SearchItem[];
  items_total: number;
}

/** The backend URL, without a trailing slash. */
export function backendURL() {
  return String(config.settings.apiPath).replace(/\/+$/, '');
}

/**
 * Fetches a REST API endpoint of the site root as the anonymous user. Robots
 * and sitemaps are for crawlers, so they never show what a logged-in visitor
 * could see. Answers undefined when the backend fails.
 */
export async function fetchBackendJSON<T>(
  path: string,
): Promise<T | undefined> {
  try {
    const response = await fetch(`${backendURL()}/${path}`, {
      headers: { Accept: 'application/json' },
    });
    return response.ok ? ((await response.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The public URL of a backend URL, with the origin of the request: like
 * `flattenToAppURL`, and absolute, since sitemaps need absolute URLs.
 */
export function toPublicURL(url: string, origin: string) {
  const backend = backendURL();
  if (url !== backend && !url.startsWith(`${backend}/`)) return url;
  return `${origin}${url.slice(backend.length) || '/'}`;
}

/** Escapes a text for an XML element. */
export function escapeXML(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** Compresses a text with gzip, with web streams, so that it works without Node.js. */
export function gzip(text: string) {
  return new Response(text).body!.pipeThrough(new CompressionStream('gzip'));
}

function searchQuery(start: number, size: number) {
  const params = new URLSearchParams({
    use_site_search_settings: '1',
    sort_on: 'path',
    b_start: String(start),
    b_size: String(size),
  });
  if (size > 0) params.set('metadata_fields', 'modified');
  return `@search?${params}`;
}

/**
 * The sitemap index: one `<sitemap>` for each batch of
 * `SITEMAP_BATCH_SIZE` items that the anonymous user can find with the
 * site's search settings. Answers undefined when the backend fails.
 */
export async function sitemapIndex(origin: string) {
  const search = await fetchBackendJSON<SearchResponse>(searchQuery(0, 0));
  if (!search) return undefined;

  const batches = Math.max(
    1,
    Math.ceil(search.items_total / SITEMAP_BATCH_SIZE),
  );
  const sitemaps = Array.from(
    { length: batches },
    (_, index) =>
      `  <sitemap>\n    <loc>${escapeXML(`${origin}/sitemap${index + 1}.xml.gz`)}</loc>\n  </sitemap>`,
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps.join('\n')}
</sitemapindex>
`;
}

/**
 * The Nth sitemap (from 1): the items of the batch, sorted by path, with
 * their last modification date. The first one starts with the site root,
 * which Plone's search doesn't return. Answers null for a batch past the
 * last one, and undefined when the backend fails.
 */
export async function sitemapBatch(batch: number, origin: string) {
  const start = (batch - 1) * SITEMAP_BATCH_SIZE;
  const search = await fetchBackendJSON<SearchResponse>(
    searchQuery(start, SITEMAP_BATCH_SIZE),
  );
  if (!search) return undefined;
  if (batch > 1 && start >= search.items_total) return null;

  const root = `${origin}/`;
  const entries = search.items.map((item) => ({
    loc: toPublicURL(item['@id'], origin),
    lastmod: item.modified || undefined,
  }));
  if (batch === 1 && !entries.some((entry) => entry.loc === root)) {
    entries.unshift({ loc: root, lastmod: undefined });
  }

  const urls = entries.map(
    ({ loc, lastmod }) =>
      `  <url>\n    <loc>${escapeXML(loc)}</loc>\n${
        lastmod ? `    <lastmod>${escapeXML(lastmod)}</lastmod>\n` : ''
      }  </url>`,
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

export function textResponse(text: string, status: number) {
  return new Response(text, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export function gzipResponse(xml: string, filename: string) {
  return new Response(gzip(xml), {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': CACHE_CONTROL,
    },
  });
}

/**
 * Answers `/sitemapN.xml.gz`, the Nth sitemap of the index. React Router
 * can't match a parameter inside a path segment, so the request reaches the
 * content route, and this middleware answers it before the content is
 * fetched.
 */
export const sitemapBatchMiddleware: MiddlewareFunction<Response> = async ({
  request,
}) => {
  const url = new URL(request.url);
  const match = BATCH_PATH.exec(url.pathname);
  if (!match) return;

  const xml = await sitemapBatch(Number(match[1]), url.origin);
  if (xml === undefined) return textResponse('Bad Gateway', 502);
  if (xml === null) return textResponse('Not Found', 404);
  return gzipResponse(xml, `sitemap${match[1]}.xml.gz`);
};
