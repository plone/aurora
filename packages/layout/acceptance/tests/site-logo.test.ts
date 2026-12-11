import { expect, test } from '../../../tooling/playwright/test';
import {
  acceptanceApiURL,
  acceptanceAuthorization,
} from '../../../tooling/playwright/backend';

const API = acceptanceApiURL();

// A 1x1 PNG.
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('Site logo', () => {
  test('without a custom logo, the header shows the bundled logo', async ({
    page,
  }) => {
    await page.goto('/');
    const logo = page.locator('#header a.logo img');
    await expect(logo).toHaveAttribute('src', /^(data:image\/svg|\/.+\.svg)/);
  });

  test('the logo set in Site Setup is shown through the Aurora proxy', async ({
    page,
    request,
  }) => {
    const filename = Buffer.from('custom-logo.png').toString('base64');
    const response = await request.patch(`${API}/@controlpanels/site`, {
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: await acceptanceAuthorization(
          request,
          API,
          'admin',
          'secret',
        ),
      },
      data: { site_logo: `filenameb64:${filename};datab64:${PNG}` },
    });
    expect(response.ok()).toBe(true);

    await page.goto('/');
    const logo = page.locator('#header a.logo img');

    // Plone returns the backend URL of `@@site-logo`. Aurora must point the
    // browser to its own origin, which proxies the request to the backend.
    await expect(logo).toHaveAttribute('src', '/@@site-logo/custom-logo.png');
    await expect
      .poll(() =>
        logo.evaluate(
          (image: HTMLImageElement) => image.complete && image.naturalWidth,
        ),
      )
      .toBeGreaterThan(0);
  });
});
