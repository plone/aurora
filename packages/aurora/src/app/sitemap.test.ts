// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { gunzip, gzip } from './backend-files.server';
import { loader } from './sitemap';

const args = (url: string) =>
  ({ request: new Request(url) }) as Parameters<typeof loader>[0];

const backendIndex = `<?xml version="1.0" encoding="utf-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>http://backend:8080/Plone/sitemap.xml.gz?page=1</loc></sitemap>
</sitemapindex>`;

const backendSitemap = `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>http://backend:8080/Plone</loc><lastmod>2026-11-30T10:00:00+00:00</lastmod></url>
  <url><loc>http://backend:8080/Plone/news</loc><lastmod>2026-11-30T10:00:00+00:00</lastmod></url>
</urlset>`;

const gzipped = (text: string) => new Response(gzip(text));

describe('sitemap', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    config.settings.apiPath = 'http://backend:8080/Plone';
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('serves the gzipped sitemap index with the public URLs', async () => {
    fetchMock.mockResolvedValue(gzipped(backendIndex));

    const response = await loader(args('https://example.org/sitemap.xml.gz'));

    expect(fetchMock).toHaveBeenCalledWith(
      'http://backend:8080/Plone/sitemap.xml.gz',
      { method: 'GET' },
    );
    expect(response.headers.get('Content-Type')).toBe('application/gzip');
    const xml = await gunzip(response);
    expect(xml).toContain(
      '<loc>https://example.org/sitemap.xml.gz?page=1</loc>',
    );
    expect(xml).not.toContain('backend:8080');
  });

  it('serves a batch of the sitemap', async () => {
    fetchMock.mockResolvedValue(gzipped(backendSitemap));

    const response = await loader(
      args('https://example.org/sitemap.xml.gz?page=1'),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'http://backend:8080/Plone/sitemap.xml.gz?page=1',
      { method: 'GET' },
    );
    const xml = await gunzip(response);
    expect(xml).toContain('<loc>https://example.org</loc>');
    expect(xml).toContain('<loc>https://example.org/news</loc>');
  });

  it('serves the uncompressed sitemap index', async () => {
    fetchMock.mockResolvedValue(gzipped(backendIndex));

    const response = await loader(
      args('https://example.org/sitemap-index.xml'),
    );

    expect(response.headers.get('Content-Type')).toBe(
      'application/xml; charset=utf-8',
    );
    expect(await response.text()).toContain(
      '<loc>https://example.org/sitemap.xml.gz?page=1</loc>',
    );
  });

  it.each(['0', '-1', 'abc', '01', '1.5'])(
    'answers 404 for the page %s',
    async (page) => {
      const response = await loader(
        args(`https://example.org/sitemap.xml.gz?page=${page}`),
      );

      expect(fetchMock).not.toHaveBeenCalled();
      expect(response.status).toBe(404);
    },
  );

  it('answers 404 when the sitemap is disabled in the backend', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 404 }));

    const response = await loader(args('https://example.org/sitemap.xml.gz'));

    expect(response.status).toBe(404);
  });
});
