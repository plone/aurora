import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { test as multilingual } from '../../../tooling/playwright/multilingual';
import { login } from '../../../tooling/playwright/login';

// Overlays portal into `.app-slot`, where the theme sets its token values,
// instead of `body`. The language switcher is the Public UI's only overlay
// outside the toolbar, and it renders a menu with more than three languages.

multilingual.describe('Language switcher menu', () => {
  multilingual.use({ languages: ['en', 'de', 'fr', 'es'] });

  const openMenu = async (page: Page) => {
    await page.goto('/en', { waitUntil: 'networkidle' });
    const trigger = page.locator('#header').getByRole('button', {
      name: 'English',
    });
    await trigger.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    return { trigger, menu };
  };

  multilingual(
    'opens inside .app-slot and takes the theme values',
    async ({ page }) => {
      const { menu } = await openMenu(page);
      const popover = page.locator('.react-aria-Popover');
      await expect(popover).toBeVisible();
      expect(
        await popover.evaluate((element) => !!element.closest('.app-slot')),
      ).toBe(true);

      // The font and the line height are the slot's.
      const slot = await page.locator('.app-slot').evaluate((element) => {
        const style = getComputedStyle(element);
        return { family: style.fontFamily, size: style.fontSize };
      });
      const font = await menu.evaluate((element) => {
        const style = getComputedStyle(element);
        return { family: style.fontFamily, size: style.fontSize };
      });
      expect(font).toEqual(slot);

      // The background is the theme's --popover: a value set on the slot
      // reaches the menu.
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await page
        .locator('.app-slot')
        .evaluate((element) =>
          element.style.setProperty('--popover', 'rgb(255, 0, 0)'),
        );
      await page
        .locator('#header')
        .getByRole('button', { name: 'English' })
        .click();
      await expect(menu).toBeVisible();
      await expect(menu).toHaveCSS('background-color', 'rgb(255, 0, 0)');
    },
  );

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

  multilingual(
    'the trigger takes --brand on hover and the hovered item the --accent fill',
    async ({ page }) => {
      await page.goto('/en', { waitUntil: 'networkidle' });
      const trigger = page.locator('#header').getByRole('button', {
        name: 'English',
      });
      await trigger.hover();
      const brand = await resolve(page.locator('#header'), '--brand');
      await expect(trigger).toHaveCSS('color', brand);

      await trigger.click();
      const item = page.getByRole('menuitem').nth(1);
      await item.hover();
      // The menu portals into .app-slot, outside #header: its --accent is
      // the slot's.
      const slot = page.locator('.app-slot');
      const accent = await resolve(slot, '--accent');
      const background = await item.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      expect(background).not.toBe('rgba(0, 0, 0, 0)');
      expect(background).not.toBe('transparent');
      expect(background).toBe(accent);
      await expect(item).toHaveCSS(
        'color',
        await resolve(slot, '--accent-foreground'),
      );
    },
  );

  multilingual(
    'the phone menu toggle takes --brand when hovered',
    async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 800 });
      await page.goto('/en', { waitUntil: 'networkidle' });
      const toggle = page.getByRole('button', { name: 'Menu' });
      await toggle.hover();
      const brand = await resolve(page.locator('#header'), '--brand');
      await expect(toggle).toHaveCSS('color', brand);
      await page.mouse.move(0, 0);
      await toggle.click();
      await page.mouse.move(0, 0);
      await expect(toggle).toHaveCSS('color', brand);
    },
  );

  multilingual('Escape returns the focus to the trigger', async ({ page }) => {
    const { trigger, menu } = await openMenu(page);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  multilingual('an outside click closes it', async ({ page }) => {
    const { menu } = await openMenu(page);
    await page.mouse.click(5, 695);
    await expect(menu).toBeHidden();
  });
});

test('the toolbar popover has a background and a border, with its parts', async ({
  page,
}) => {
  await login(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  const toolbar = page.getByRole('navigation', { name: 'Toolbar' });
  await toolbar.getByRole('button', { name: 'Add content' }).click();
  const popover = page.locator('#toolbar-portals .react-aria-Popover');
  await expect(popover).toBeVisible();
  const background = await popover.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  expect(background).not.toBe('transparent');
  await expect(popover).toHaveCSS('border-top-width', '1px');
  await expect(popover).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');

  // The parts a theme styles with `#toolbar::part(...)`.
  for (const part of [
    'toolbar',
    'toolbar-buttons',
    'toolbar-region',
    'toolbar-button',
    'popover',
  ]) {
    await expect(
      page.locator(`#toolbar >> css=[part~="${part}"]`).first(),
    ).toBeAttached();
  }
});
