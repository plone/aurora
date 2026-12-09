// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { loader } from './robotstxt';

const args = (url = 'https://example.org/robots.txt') =>
  ({ request: new Request(url) }) as Parameters<typeof loader>[0];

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

  it('serves the backend robots.txt with the public URLs', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        'Sitemap: http://backend:8080/Plone/sitemap-index.xml\n\nUser-agent: *\n',
      ),
    );

    const response = await loader(args());

    expect(fetchMock).toHaveBeenCalledWith(
      'http://backend:8080/Plone/robots.txt',
      { method: 'GET' },
    );
    expect(response.headers.get('Content-Type')).toBe(
      'text/plain; charset=utf-8',
    );
    expect(await response.text()).toBe(
      'Sitemap: https://example.org/sitemap-index.xml\n\nUser-agent: *\n',
    );
  });

  it('serves PLONE_ROBOTSTXT first', async () => {
    vi.stubEnv('PLONE_ROBOTSTXT', 'User-agent: *\nDisallow: /\n');

    const response = await loader(args());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n');
  });

  it('answers 502 when the backend fails', async () => {
    fetchMock.mockResolvedValue(new Response('error', { status: 500 }));

    const response = await loader(args());

    expect(response.status).toBe(502);
  });
});
