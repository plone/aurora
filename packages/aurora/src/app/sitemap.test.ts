// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { loader } from './sitemap';
import {
  SITEMAP_BATCH_SIZE,
  sitemapBatchMiddleware,
  toPublicURL,
} from './sitemap.server';

const BACKEND = 'http://backend:8080/Plone';

const args = (url: string) =>
  ({ request: new Request(url) }) as Parameters<typeof loader>[0];

const middleware = (url: string) =>
  sitemapBatchMiddleware(
    { request: new Request(url) } as Parameters<
      typeof sitemapBatchMiddleware
    >[0],
    vi.fn(),
  ) as Promise<Response | undefined>;

const search = (items_total: number, items: object[] = []) =>
  Response.json({ '@id': `${BACKEND}/@search`, items, items_total });

async function gunzip(response: Response) {
  return new Response(
    response.body!.pipeThrough(new DecompressionStream('gzip')),
  ).text();
}

function searchParams() {
  return new URL(fetchMock.mock.calls[0][0]).searchParams;
}

const fetchMock = vi.fn();

beforeEach(() => {
  config.settings.apiPath = BACKEND;
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('sitemap index', () => {
  it('lists one sitemap for each batch of the search', async () => {
    fetchMock.mockResolvedValue(search(SITEMAP_BATCH_SIZE * 2 + 1));

    const response = await loader(
      args('https://example.org/sitemap-index.xml'),
    );

    expect(fetchMock.mock.calls[0][0]).toMatch(`${BACKEND}/@search?`);
    expect(searchParams().get('b_size')).toBe('0');
    expect(searchParams().get('use_site_search_settings')).toBe('1');
    expect(response.headers.get('Content-Type')).toBe(
      'application/xml; charset=utf-8',
    );
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600');
    const xml = await response.text();
    expect(xml).toContain('<sitemapindex');
    expect(xml).toContain('<loc>https://example.org/sitemap1.xml.gz</loc>');
    expect(xml).toContain('<loc>https://example.org/sitemap3.xml.gz</loc>');
    expect(xml).not.toContain('sitemap4');
  });

  it('lists one sitemap for an empty site, for its root', async () => {
    fetchMock.mockResolvedValue(search(0));

    const xml = await (
      await loader(args('https://example.org/sitemap.xml'))
    ).text();

    expect(xml).toContain('<loc>https://example.org/sitemap1.xml.gz</loc>');
  });

  it('serves the index gzipped on sitemap.xml.gz', async () => {
    fetchMock.mockResolvedValue(search(1));

    const response = await loader(args('https://example.org/sitemap.xml.gz'));

    expect(response.headers.get('Content-Type')).toBe('application/gzip');
    expect(await gunzip(response)).toContain(
      '<loc>https://example.org/sitemap1.xml.gz</loc>',
    );
  });

  it('never sends the login of the visitor to the backend', async () => {
    fetchMock.mockResolvedValue(search(1));

    await loader({
      request: new Request('https://example.org/sitemap.xml', {
        headers: { Cookie: 'auth_token=secret' },
      }),
    } as Parameters<typeof loader>[0]);

    expect(JSON.stringify(fetchMock.mock.calls[0][1])).not.toContain('secret');
  });

  it('answers 502 when the backend fails', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }));

    const response = await loader(args('https://example.org/sitemap.xml'));

    expect(response.status).toBe(502);
  });
});

describe('sitemap batches', () => {
  it('serves the items of a batch with their last modification', async () => {
    fetchMock.mockResolvedValue(
      search(2, [
        { '@id': `${BACKEND}/news`, modified: '2026-11-30T10:00:00+00:00' },
        { '@id': `${BACKEND}/a&b`, modified: null },
      ]),
    );

    const response = await middleware('https://example.org/sitemap1.xml.gz');

    expect(searchParams().get('b_start')).toBe('0');
    expect(searchParams().get('b_size')).toBe(String(SITEMAP_BATCH_SIZE));
    expect(searchParams().get('sort_on')).toBe('path');
    expect(searchParams().get('metadata_fields')).toBe('modified');
    expect(response!.headers.get('Content-Type')).toBe('application/gzip');
    expect(response!.headers.get('Content-Disposition')).toBe(
      'attachment; filename="sitemap1.xml.gz"',
    );
    const xml = await gunzip(response!);
    expect(xml).toContain('<urlset');
    expect(xml).toContain(
      '<url>\n    <loc>https://example.org/news</loc>\n    <lastmod>2026-11-30T10:00:00+00:00</lastmod>\n  </url>',
    );
    expect(xml).toContain(
      '<url>\n    <loc>https://example.org/a&amp;b</loc>\n  </url>',
    );
    expect(xml).not.toContain('backend:8080');
  });

  it('adds the site root to the first batch when the search has not it', async () => {
    fetchMock.mockResolvedValue(search(1, [{ '@id': `${BACKEND}/news` }]));

    const xml = await gunzip(
      (await middleware('https://example.org/sitemap1.xml.gz'))!,
    );

    expect(xml.indexOf('<loc>https://example.org/</loc>')).toBeLessThan(
      xml.indexOf('<loc>https://example.org/news</loc>'),
    );
  });

  it('keeps the site root once when the search has it', async () => {
    fetchMock.mockResolvedValue(
      search(1, [{ '@id': `${BACKEND}/`, modified: '2026-12-01' }]),
    );

    const xml = await gunzip(
      (await middleware('https://example.org/sitemap1.xml.gz'))!,
    );

    expect(xml.match(/<loc>https:\/\/example.org\/<\/loc>/g)).toHaveLength(1);
    expect(xml).toContain('<lastmod>2026-12-01</lastmod>');
  });

  it('asks for the right batch', async () => {
    fetchMock.mockResolvedValue(
      search(SITEMAP_BATCH_SIZE + 1, [{ '@id': `${BACKEND}/last` }]),
    );

    const xml = await gunzip(
      (await middleware('https://example.org/sitemap2.xml.gz'))!,
    );

    expect(searchParams().get('b_start')).toBe(String(SITEMAP_BATCH_SIZE));
    expect(xml).toContain('<loc>https://example.org/last</loc>');
    expect(xml).not.toContain('<loc>https://example.org/</loc>');
  });

  it('answers 404 for a batch past the last one', async () => {
    fetchMock.mockResolvedValue(search(1));

    const response = await middleware('https://example.org/sitemap2.xml.gz');

    expect(response!.status).toBe(404);
  });

  it('answers 502 when the backend fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const response = await middleware('https://example.org/sitemap1.xml.gz');

    expect(response!.status).toBe(502);
  });

  it.each([
    '/sitemap0.xml.gz',
    '/sitemap01.xml.gz',
    '/sitemap-1.xml.gz',
    '/sitemap.xml.gz',
    '/sitemap1.xml',
    '/news/sitemap1.xml.gz',
    '/news',
  ])('leaves %s to the other routes', async (path) => {
    expect(await middleware(`https://example.org${path}`)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('toPublicURL', () => {
  it('replaces the backend URL with the public origin', () => {
    expect(toPublicURL(`${BACKEND}/news`, 'https://example.org')).toBe(
      'https://example.org/news',
    );
    expect(toPublicURL(BACKEND, 'https://example.org')).toBe(
      'https://example.org/',
    );
  });

  it('keeps the URLs of other sites', () => {
    expect(
      toPublicURL('https://other.example.org/news', 'https://example.org'),
    ).toBe('https://other.example.org/news');
  });
});
