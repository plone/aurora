import type { Locator, Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { expect, test } from '../../tooling/playwright/test';
import { login } from '../../tooling/playwright/login';
import { createContent } from '../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../tooling/playwright/plate';

// The Public UI built with @plone/xmas-theme after Agave: a theme on top of
// Agave, with Tailwind, shadcn components and three skins. The values
// asserted here are the theme's, in `packages/xmas-theme/styles`; change
// both together. Run with `PLONE_XMAS_THEME=1` set when building the app
// and Playwright.

const PAGE_ID = 'xmas-page';
const TITLE = 'Xmas page';

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: TITLE,
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: TITLE }] },
            { type: 'p', children: [{ text: 'First paragraph.' }] },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'christmasBanner',
              greeting: 'Merry Christmas!',
              message: 'See you next year.',
              variant: 'evergreen',
              children: [{ text: '' }],
            },
            { type: 'alert', children: [{ text: 'Shops close early.' }] },
            { type: 'blockquote', children: [{ text: 'A quote.' }] },
            { type: 'p', children: [{ text: 'Last paragraph.' }] },
          ],
        },
      },
    }),
  });
});

/** The colour a CSS colour value resolves to on an element. */
const resolveColor = (locator: Locator, value: string) =>
  locator.evaluate((element, color) => {
    const probe = document.createElement('span');
    probe.style.color = color;
    element.append(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return resolved;
  }, value);

const setSkin = (page: Page, skin: string | null) =>
  page.evaluate((name) => {
    if (name) document.documentElement.dataset.skin = name;
    else delete document.documentElement.dataset.skin;
  }, skin);

const CRANBERRY = 'rgb(158, 27, 50)';
const PINE = 'rgb(31, 77, 58)';
const GOLD = 'rgb(217, 178, 90)';
const NEVE_BRAND = 'rgb(29, 95, 138)';
const NEVE_PAGE = 'rgb(244, 248, 251)';
const DOURADO_BRAND = 'rgb(138, 90, 0)';

test('the default skin sets the tokens, and they reach what they drive', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  const content = page.locator('.content-area').first();
  await content.locator('[data-slate-editor]').waitFor();

  expect(await resolveColor(content, 'var(--brand)')).toBe(CRANBERRY);
  // The page title takes the brand, over Agave's heading rule
  await expect(content.locator('.slate-title')).toHaveCSS('color', CRANBERRY);
  // The header is a cranberry band, the footer a pine one
  await expect(page.locator('#header')).toHaveCSS(
    'background-color',
    CRANBERRY,
  );
  await expect(page.locator('#footer')).toHaveCSS('background-color', PINE);
  // The bar under the page title
  expect(
    await content
      .locator('.slate-title > .block-inner-container')
      .evaluate(
        (element) => getComputedStyle(element, '::after').backgroundColor,
      ),
  ).toBe(PINE);
  // The quote's frame: Agave's rule, the theme's --border
  await expect(
    content.locator('.slate-blockquote > .block-inner-container'),
  ).toHaveCSS('border-top-color', GOLD);
});

test('the shadcn components follow the skin', async ({ page }) => {
  // Hydration can take longer than the default timeout on a cold start
  test.setTimeout(30_000);
  await page.goto(`/${PAGE_ID}`);
  const greeting = page.locator('.season-greeting');
  // bg-primary: the theme points --primary at the brand
  await expect(greeting.locator('[data-skin-option="noel"]')).toHaveCSS(
    'background-color',
    CRANBERRY,
  );
  // bg-xmas-gold: the theme's own colour, through its @theme inline
  await expect(greeting.locator('[data-slot="badge"]')).toHaveCSS(
    'background-color',
    GOLD,
  );
  // The skin picker switches the skin, and the components follow it.
  // The greeting sets data-ready once it has hydrated and its buttons
  // have their handlers.
  await expect(greeting).toHaveAttribute('data-ready', 'true', {
    timeout: 20_000,
  });
  await greeting.locator('[data-skin-option="neve"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'neve');
  await expect(page.locator('.app-slot')).toHaveCSS(
    'background-color',
    NEVE_PAGE,
  );
  await expect(greeting.locator('[data-skin-option="neve"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Neve points --primary at the text colour
  await expect(greeting.locator('[data-skin-option="neve"]')).toHaveCSS(
    'background-color',
    'rgb(15, 31, 46)',
  );
  // The choice lasts across pages
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'neve');
});

test('each skin sets its own values', async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  const content = page.locator('.content-area').first();
  await content.locator('[data-slate-editor]').waitFor();

  await setSkin(page, 'neve');
  expect(await resolveColor(content, 'var(--brand)')).toBe(NEVE_BRAND);
  // Agave rounds the quote from --radius; Neve's is square
  await expect(
    content.locator('.slate-blockquote > .block-inner-container'),
  ).toHaveCSS('border-top-left-radius', '0px');

  await setSkin(page, 'dourado');
  expect(await resolveColor(content, 'var(--brand)')).toBe(DOURADO_BRAND);
  await expect(content.locator('.slate-title')).toHaveCSS(
    'text-align',
    'center',
  );
});

test('the dark bands have roles of their own', async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  const header = page.locator('#header');
  const footer = page.locator('#footer');
  await header.waitFor();

  // Noel: a gold ring on the cranberry header and the pine footer, through
  // Agave's --header-ring and --footer-ring
  expect(await resolveColor(header, 'var(--ring)')).toBe('rgb(243, 216, 142)');
  expect(await resolveColor(footer, 'var(--ring)')).toBe(GOLD);

  for (const skin of [null, 'neve', 'dourado']) {
    await setSkin(page, skin);
    for (const band of [header, footer]) {
      const background = await band.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      for (const role of ['--ring', '--accent', '--primary']) {
        expect(
          await resolveColor(band, `var(${role})`),
          `${role} on the ${await band.getAttribute('id')} in ${skin ?? 'noel'}`,
        ).not.toBe(background);
      }
    }
  }
});

test('the search page follows the skin', async ({ page }) => {
  // Agave restyles the search page through its hook classes, from tokens
  // only, so a skin of a theme on top of Agave reaches it with no rule
  await page.goto('/search?SearchableText=xmas');
  const submit = page.locator('.content-area .search-submit');
  const field = page.locator('.content-area .search-field');
  await expect(submit).toHaveCSS('background-color', CRANBERRY);

  await setSkin(page, 'neve');
  await expect(submit).toHaveCSS('background-color', 'rgb(15, 31, 46)');
  await expect(field).toHaveCSS('border-top-left-radius', '0px');

  await setSkin(page, 'dourado');
  await expect(submit).toHaveCSS('background-color', DOURADO_BRAND);
  await expect(field).toHaveCSS('border-top-left-radius', '999px');
});

test("the theme's blocks follow the block stack", async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  const content = page.locator('.content-area').first();
  await content.locator('[data-slate-editor]').waitFor();

  const paragraph = content.locator('[data-block-type="p"]').first();
  const gap = await paragraph.evaluate(
    (element) => getComputedStyle(element).paddingBottom,
  );
  for (const type of ['christmasBanner', 'alert']) {
    const block = content.locator(`[data-block-type="${type}"]`);
    await expect(block, `the ${type} block`).toHaveCSS('margin-top', '0px');
    await expect(block, `the ${type} block`).toHaveCSS('margin-bottom', '0px');
    await expect(block, `the ${type} block`).toHaveCSS('padding-bottom', gap);
  }
});

test("the theme's blocks are block themes", async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  const content = page.locator('.content-area').first();
  await content.locator('[data-slate-editor]').waitFor();

  for (const selector of [
    '.block-christmasBanner__band[data-surface="block"]',
    '.slate-alert > .block-inner-container[data-surface="block"]',
  ]) {
    const surface = content.locator(selector);
    await expect(surface).toBeAttached();
    const around = surface.locator('xpath=..');
    // layout paints the element with the theme: its own --background is the
    // theme's, not the colours around it
    const paint = await surface.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(await resolveColor(surface, 'var(--background)')).toBe(paint);
    expect(await resolveColor(around, 'var(--background)')).not.toBe(paint);
    // and so is its text
    await expect(surface).toHaveCSS(
      'color',
      await resolveColor(surface, 'var(--foreground)'),
    );
    // the derived tokens are recomputed on the element from the theme
    expect(await resolveColor(surface, 'var(--muted-foreground)')).toBe(
      await resolveColor(
        surface,
        'color-mix(in oklab, var(--foreground) var(--muted-foreground-mix), var(--background))',
      ),
    );
  }
  await expect(content.locator('.block-christmasBanner__band')).toHaveCSS(
    'background-color',
    PINE,
  );
});

test("the theme's frame rules in custom win over the frame's", async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  await expect(page.locator('#header .section-header').first()).toHaveCSS(
    'border-bottom-width',
    '12px',
  );
});

test('the editor shows the content as the Public UI does', async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  const view = page.locator('.content-area').first();
  await view.locator('[data-slate-editor]').waitFor();

  const parts: [string, string][] = [
    ['.slate-title', 'color'],
    ['.slate-blockquote > .block-inner-container', 'border-top-color'],
    ['.block-christmasBanner__band', 'background-color'],
    ['.block-christmasBanner__message', 'color'],
    ['.slate-alert > .block-inner-container', 'border-left-color'],
    ['.slate-alert > .block-inner-container', 'background-color'],
  ];
  const read = async (root: Locator) => {
    const values: string[] = [];
    for (const [selector, property] of parts) {
      values.push(
        await root
          .locator(selector)
          .first()
          .evaluate(
            (element, name) => getComputedStyle(element).getPropertyValue(name),
            property,
          ),
      );
    }
    return values;
  };
  const inView = await read(view);

  await login(page);
  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);
  const editor = page.locator('.content-area').first();
  expect(await read(editor)).toEqual(inView);

  // A skin applies in the editor too, once data-skin is on <html>
  await setSkin(page, 'neve');
  expect(await resolveColor(editor, 'var(--brand)')).toBe(NEVE_BRAND);
});
