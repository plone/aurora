// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { loader } from './webmanifest';

describe('site.webmanifest', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    config.settings.apiPath = 'http://backend:8080/Plone';
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('has the site title and default language', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        'plone.site_title': 'Example',
        'plone.default_language': 'de',
      }),
    );

    const response = await loader();

    expect(fetchMock).toHaveBeenCalledWith('http://backend:8080/Plone/@site', {
      headers: { Accept: 'application/json' },
    });
    expect(response.headers.get('Content-Type')).toBe(
      'application/manifest+json; charset=utf-8',
    );
    const manifest = await response.json();
    expect(manifest).toMatchObject({
      name: 'Example',
      short_name: 'Example',
      lang: 'de',
      start_url: '/',
      display: 'standalone',
    });
    expect(manifest.icons.map((icon: { src: string }) => icon.src)).toEqual([
      '/android-chrome-192x192.png',
      '/android-chrome-512x512.png',
    ]);
  });

  it('still answers when the backend fails', async () => {
    fetchMock.mockRejectedValue(new Error('down'));

    const response = await loader();

    expect(response.status).toBe(200);
    const manifest = await response.json();
    expect(manifest.name).toBe('Plone');
    expect(manifest).not.toHaveProperty('lang');
  });
});
