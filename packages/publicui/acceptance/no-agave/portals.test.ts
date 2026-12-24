import type { Locator } from '@playwright/test';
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

// A span with `color: var(--x)` resolves the token where it is read.
const resolve = (scope: Locator, token: string) =>
  scope.evaluate((element, token) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${token})`;
    element.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);

test('the trigger takes --brand on hover and the hovered item the --accent fill', async ({
  page,
}) => {
  await page.goto('/en', { waitUntil: 'networkidle' });
  const trigger = page.locator('#header').getByRole('button', {
    name: 'English',
  });
  await trigger.hover();
  await expect(trigger).toHaveCSS(
    'color',
    await resolve(page.locator('#header'), '--brand'),
  );
  await trigger.click();
  const item = page.getByRole('menuitem').nth(1);
  await item.hover();
  const slot = page.locator('.app-slot');
  const background = await item.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  expect(background).toBe(await resolve(slot, '--accent'));
  await expect(item).toHaveCSS(
    'color',
    await resolve(slot, '--accent-foreground'),
  );
});

test('the phone menu toggle takes --brand when hovered', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/en', { waitUntil: 'networkidle' });
  const toggle = page.getByRole('button', { name: 'Menu' });
  await toggle.hover();
  await expect(toggle).toHaveCSS(
    'color',
    await resolve(page.locator('#header'), '--brand'),
  );
});
