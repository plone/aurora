import { expect } from '../../../tooling/playwright/test';
import { test } from '../../../tooling/playwright/multilingual';

// Built without Agave, the language menu still renders, inside `.app-slot`.

test.use({ languages: ['en', 'de', 'fr', 'es'] });

test('the language switcher menu renders inside .app-slot', async ({
  page,
}) => {
  await page.goto('/en', { waitUntil: 'networkidle' });
  await page
    .locator('#header')
    .getByRole('button', { name: 'English' })
    .click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await expect(page.getByRole('menuitem')).toHaveCount(4);
  expect(
    await page
      .locator('.react-aria-Popover')
      .evaluate((element) => !!element.closest('.app-slot')),
  ).toBe(true);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});
