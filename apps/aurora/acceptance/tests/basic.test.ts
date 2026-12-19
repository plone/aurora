import { expect, test } from '../../../../packages/tooling/playwright/test';
import { login } from '../../../../packages/tooling/playwright/login';

test.describe('Basic Playwright Test', () => {
  test('should visit the root URL', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Home')).toBeVisible();
  });

  test('html tag has the lang attr', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('anonymous should have correct bodyclass', async ({ page }) => {
    await page.goto('/');
    const body = page.locator('body');
    await expect(body).toContainClass('userrole-anonymous');
    await expect(body).not.toContainClass('userrole-authenticated');
  });

  test('authenticated should have correct bodyclasses', async ({ page }) => {
    await login(page);
    await page.goto('/');
    const body = page.locator('body');
    await expect(body).not.toContainClass('userrole-anonymous');
    await expect(body).toContainClass('userrole-authenticated');
    await expect(body).toContainClass('userrole-manager');
    await expect(body).toContainClass('userrole-owner');
  });
});
