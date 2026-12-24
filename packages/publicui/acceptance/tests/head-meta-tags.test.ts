import { expect, test } from '../../../tooling/playwright/test';
import {
  expect as multilingualExpect,
  test as multilingualTest,
} from '../../../tooling/playwright/multilingual';

test.describe('Head meta tags', () => {
  test('a content page declares its canonical URL and Open Graph tags', async ({
    page,
    baseURL,
  }) => {
    await page.goto('/');
    const origin = new URL(baseURL!).origin;

    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${origin}/`,
    );
    await expect(page.locator('head meta[property="og:url"]')).toHaveAttribute(
      'content',
      `${origin}/`,
    );
    await expect(
      page.locator('head meta[property="og:title"]'),
    ).toHaveAttribute('content', /.+/);
    await expect(
      page.locator('head meta[name="twitter:card"]'),
    ).toHaveAttribute('content', /^summary/);
    // Not multilingual: no hreflang alternates.
    await expect(page.locator('head link[hreflang]')).toHaveCount(0);
  });

  test('the tags are in the server-rendered HTML', async ({ request }) => {
    const html = await (await request.get('/')).text();
    expect(html).toMatch(/<link rel="canonical" href="[^"]+"/);
    expect(html).toMatch(/<meta property="og:url" content="[^"]+"/);
  });
});

multilingualTest.describe('Head meta tags on a multilingual site', () => {
  multilingualTest(
    'a language root links its translations with hreflang',
    async ({ page, baseURL }) => {
      await page.goto('/de');
      const origin = new URL(baseURL!).origin;

      await multilingualExpect(
        page.locator('head link[rel="alternate"][hreflang="de"]'),
      ).toHaveAttribute('href', `${origin}/de`);
      await multilingualExpect(
        page.locator('head link[rel="alternate"][hreflang="en"]'),
      ).toHaveAttribute('href', `${origin}/en`);
      await multilingualExpect(
        page.locator('head link[rel="alternate"][hreflang="x-default"]'),
      ).toHaveAttribute('href', `${origin}/en`);
      await multilingualExpect(
        page.locator('head meta[property="og:locale"]'),
      ).toHaveAttribute('content', 'de');
      await multilingualExpect(
        page.locator('head link[rel="canonical"]'),
      ).toHaveAttribute('href', `${origin}/de`);
    },
  );
});
