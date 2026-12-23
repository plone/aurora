import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '../../../../packages/tooling/playwright/test';

const packagesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../packages',
);

const read = (file: string) => fs.readFileSync(path.join(packagesDir, file));

test.describe('Public files', () => {
  test('the default icons of @plone/layout are served', async ({ request }) => {
    for (const [file, type] of [
      // The development server sends `image/x-icon`, Express in production
      // `image/vnd.microsoft.icon`.
      ['favicon.ico', /^image\/(x-icon|vnd\.microsoft\.icon)/],
      ['icon.svg', /^image\/svg\+xml/],
      ['android-chrome-192x192.png', /^image\/png/],
      ['android-chrome-512x512.png', /^image\/png/],
    ] as const) {
      const response = await request.get(`/${file}`);
      expect(response.status(), file).toBe(200);
      expect(response.headers()['content-type'], file).toMatch(type);
      expect(
        Buffer.compare(await response.body(), read(`layout/public/${file}`)),
        file,
      ).toBe(0);
    }
  });

  test('an add-on loaded later overrides a default file', async ({
    request,
  }) => {
    // @plone/test-addon loads after @plone/layout, and ships its own
    // apple-touch-icon.png.
    const response = await request.get('/apple-touch-icon.png');
    expect(response.status()).toBe(200);
    expect(
      Buffer.compare(
        await response.body(),
        read('test-addon/public/apple-touch-icon.png'),
      ),
    ).toBe(0);
  });

  test('an add-on serves its own public files', async ({ request }) => {
    const response = await request.get('/public-files-test.txt');
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('@plone/test-addon');
  });

  test('the layouts link the icons and the web app manifest', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('head link[rel="icon"]')).toHaveCount(2);
    await expect(
      page.locator('head link[rel="apple-touch-icon"]'),
    ).toHaveAttribute('href', '/apple-touch-icon.png');
    await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/site.webmanifest',
    );
  });

  test('the web app manifest has the site title', async ({ request }) => {
    const response = await request.get('/site.webmanifest');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain(
      'application/manifest+json',
    );
    const manifest = await response.json();
    expect(manifest.name).toBe('Plone site');
    expect(manifest.icons).toHaveLength(2);
  });
});
