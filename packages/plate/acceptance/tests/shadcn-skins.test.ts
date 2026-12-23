import type { Locator, Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { expect, test } from '../../../tooling/playwright/test';
import { createContent } from '../../../tooling/playwright/content';

// This package's components that the shadcn CLI generated, in the Public UI
// with the default theme, Agave, and each of its skins. They read the role
// tokens through the `@theme inline` mapping of
// `@plone/theming/styles/tailwind.css`, so each one resolves them where it
// renders and follows the skin. The `shadcnTest` block of @plone/test-addon
// renders them.
// What doesn't work yet waits for a decision, in the last group of tests.

const PAGE_ID = 'shadcn-page';

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'shadcn page',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'shadcn page' }] },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'shadcnTest',
              children: [{ text: '' }],
            },
          ],
        },
      },
    }),
  });
});

/**
 * The colour a CSS colour value resolves to on an element. An input has no
 * children, so its probe goes in its parent, where it inherits the same
 * tokens.
 */
const resolveColor = (locator: Locator, value: string) =>
  locator.evaluate((element, color) => {
    const probe = document.createElement('span');
    probe.style.color = color;
    (element instanceof HTMLInputElement
      ? element.parentElement!
      : element
    ).append(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return resolved;
  }, value);

const setSkin = (page: Page, skin: string | null) =>
  page.evaluate((name) => {
    if (name) document.documentElement.dataset.skin = name;
    else delete document.documentElement.dataset.skin;
  }, skin);

// Agave's skins: Default applies with no attribute
const SKINS = [null, 'nieve'];

// Each component, the property it paints and the role token it should read
const ROLES: [slot: string, property: string, token: string][] = [
  ['button[data-variant="default"]', 'background-color', '--primary'],
  ['button[data-variant="default"]', 'color', '--primary-foreground'],
  ['button[data-variant="secondary"]', 'background-color', '--secondary'],
  ['button[data-variant="secondary"]', 'color', '--secondary-foreground'],
  ['button[data-variant="outline"]', 'background-color', '--background'],
  ['button[data-variant="outline"]', 'border-top-color', '--border'],
  ['[data-slot="input"]', 'border-top-color', '--input'],
  ['[data-slot="checkbox"]', 'background-color', '--primary'],
  ['[data-slot="separator"]', 'background-color', '--border'],
];

test("shadcn components follow each of Agave's skins", async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  const block = page.locator('.content-area .shadcn-test');
  await expect(block).toBeVisible();
  const primary = block.locator('button[data-variant="default"]');

  const fills: string[] = [];
  for (const skin of SKINS) {
    await setSkin(page, skin);
    for (const [selector, property, token] of ROLES) {
      const element = block.locator(selector);
      await expect(
        element,
        `${selector} ${property} in the ${skin ?? 'default'} skin`,
      ).toHaveCSS(property, await resolveColor(element, `var(${token})`));
    }
    // The skin's value, not the contract's default on :root
    const fill = await resolveColor(primary, 'var(--primary)');
    expect(fill).not.toBe(
      await resolveColor(page.locator('html'), 'var(--primary)'),
    );
    fills.push(fill);
  }
  // Each skin has its own main action
  expect(new Set(fills).size).toBe(SKINS.length);
});

test('a popover renders in the theme scope and follows the skin', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  const block = page.locator('.content-area .shadcn-test');
  await expect(block).toBeVisible();
  await setSkin(page, 'nieve');
  const content = page.locator('[data-slot="popover-content"]');
  // Retried until the page is hydrated and the trigger has its handler
  await expect(async () => {
    await block.locator('[data-slot="popover-trigger"]').click();
    await expect(content).toBeVisible({ timeout: 1_000 });
  }).toPass();
  // The Radix portal renders into the container of `@plone/layout`'s
  // PortalScope, inside .app-slot, so it gets the skin's values
  await expect(
    page.locator('.app-slot [data-slot="popover-content"]'),
  ).toBeVisible();
  await expect(content).toHaveCSS(
    'background-color',
    await resolveColor(block, 'var(--popover)'),
  );
});

// Decided on #441: the contract's --radius drives the `rounded-*` steps,
// and the focus ring sits below Tailwind's utilities.
test.describe('the skin drives shadcn components', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/${PAGE_ID}`);
    await expect(page.locator('.content-area .shadcn-test')).toBeVisible();
    await setSkin(page, 'nieve');
  });

  test("the corners follow the skin's --radius", async ({ page }) => {
    // Nieve is square: `rounded-md` derives from its --radius
    await expect(
      page.locator('.content-area .shadcn-test button[data-variant="default"]'),
    ).toHaveCSS('border-top-left-radius', '0px', { timeout: 1_000 });
  });

  test('a focused component shows one focus indicator', async ({ page }) => {
    const button = page.locator(
      '.content-area .shadcn-test button[data-variant="default"]',
    );
    await button.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    // shadcn draws a ring and sets `outline-none`, which wins over the
    // frame's focus outline in `plone-layout`, below Tailwind's utilities
    await expect(button).toHaveCSS('outline-style', 'none', {
      timeout: 1_000,
    });
  });
});

// Known problems that wait for a decision on #441. Each test states what
// should happen and fails today: `test.fail` keeps the run green, and
// Playwright reports the test as soon as it passes, so whoever fixes the
// problem removes the mark.
test.describe('waiting for a decision', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/${PAGE_ID}`);
    await expect(page.locator('.content-area .shadcn-test')).toBeVisible();
    await setSkin(page, 'nieve');
  });

  test.fail(
    "the dark: variant follows Agave's colour mode",
    async ({ page }) => {
      await page.evaluate(() => {
        document.documentElement.dataset.mode = 'dark';
      });
      // Agave's colours turn dark
      await expect(page.locator('.app-slot')).toHaveCSS('color-scheme', 'dark');
      // but `dark:bg-input/30` only fires under `.dark`, so the input stays
      // transparent
      await expect(
        page.locator('.content-area .shadcn-test [data-slot="input"]'),
      ).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)', {
        timeout: 1_000,
      });
    },
  );
});
