// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { loader, toPublicRobots } from './robotstxt';

const args = (url = 'https://example.org/robots.txt') =>
  ({ request: new Request(url) }) as Parameters<typeof loader>[0];

const site = (robots: string | null) =>
  Response.json({ 'plone.site_title': 'Plone', 'plone.robots_txt': robots });

describe('robots.txt', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    config.settings.apiPath = 'http://backend:8080/Plone';
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it('serves the setting of the Site control panel from @site', async () => {
    fetchMock.mockResolvedValue(
      site(
        'Sitemap: {portal_url}/sitemap.xml.gz\r\n\r\n# {portal_url} again\r\nUser-agent: *\r\nDisallow:\r\n',
      ),
    );

    const response = await loader(args());

    expect(fetchMock).toHaveBeenCalledWith('http://backend:8080/Plone/@site', {
      headers: { Accept: 'application/json' },
    });
    expect(response.headers.get('Content-Type')).toBe(
      'text/plain; charset=utf-8',
    );
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600');
    expect(await response.text()).toBe(
      'Sitemap: https://example.org/sitemap-index.xml\r\n\r\n# https://example.org again\r\nUser-agent: *\r\nDisallow:\r\n',
    );
  });

  it('never sends the login of the visitor to the backend', async () => {
    fetchMock.mockResolvedValue(site('User-agent: *\n'));

    await loader({
      request: new Request('https://example.org/robots.txt', {
        headers: { Cookie: 'auth_token=secret' },
      }),
    } as Parameters<typeof loader>[0]);

    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.stringify(init)).not.toContain('secret');
  });

  it("serves Plone's default when the setting is empty", async () => {
    fetchMock.mockResolvedValue(site(null));

    const text = await (await loader(args())).text();

    expect(text).toContain('Sitemap: https://example.org/sitemap-index.xml');
    expect(text).toContain('User-agent: *');
  });

  it('serves PLONE_ROBOTSTXT first', async () => {
    vi.stubEnv('PLONE_ROBOTSTXT', 'User-agent: *\nDisallow: /\n');

    const response = await loader(args());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n');
  });

  it('answers 502 when the backend fails', async () => {
    fetchMock.mockResolvedValue(new Response('error', { status: 500 }));

    expect((await loader(args())).status).toBe(502);
  });

  it('answers 502 when the backend is unreachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const response = await loader(args());

    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('backend');
  });
});

describe('toPublicRobots', () => {
  it('points only the gzipped sitemap of Sitemap lines to the index', () => {
    expect(
      toPublicRobots(
        'Sitemap: {portal_url}/sitemap.xml.gz\nsitemap: https://cdn.example.org/sitemap.xml.gz \nDisallow: /sitemap.xml.gz\n',
        'https://example.org',
      ),
    ).toBe(
      'Sitemap: https://example.org/sitemap-index.xml\nsitemap: https://cdn.example.org/sitemap-index.xml \nDisallow: /sitemap.xml.gz\n',
    );
  });

  it('keeps other sitemaps as they are', () => {
    expect(
      toPublicRobots('Sitemap: {portal_url}/news.xml\n', 'https://example.org'),
    ).toBe('Sitemap: https://example.org/news.xml\n');
  });
});
