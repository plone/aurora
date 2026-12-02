import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';

test('As an anonymous visitor, I cannot open the Undo control panel', async ({
  page,
}) => {
  await page.goto('/@@controlpanel/undo');

  await expect(page).toHaveURL(/\/login/);
});

test('As a site administrator, I can open the Undo control panel from the site setup', async ({
  page,
}) => {
  await login(page);
  await page.goto('/@@controlpanel');

  await page.getByRole('link', { name: 'Undo', exact: true }).click();

  await expect(page).toHaveURL(/\/@@controlpanel\/undo$/);
  await expect(page.locator('h1', { hasText: 'Undo' })).toBeVisible();
  // The list loads through the `@transactions` resource route. The
  // acceptance backend runs on a DemoStorage, which keeps no undo history,
  // so the list is empty.
  const transactions = page.getByRole('grid', { name: 'Transactions' });
  await expect(transactions).toBeVisible();
  await expect(transactions.getByText('No transactions found.')).toBeVisible();
});
