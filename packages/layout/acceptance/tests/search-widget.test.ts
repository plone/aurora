import { expect, test } from '../../../tooling/playwright/test';

test('The header search button has an accessible name', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const form = page.locator('#header .searchwidget');
  const button = form.getByRole('button', { name: 'Search', exact: true });
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('type', 'submit');
});
