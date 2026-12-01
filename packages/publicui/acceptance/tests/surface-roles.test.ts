import type { Locator, Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { expect, test } from '../../../tooling/playwright/test';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';

// The roles (--primary, --accent, --ring…) per surface, with the default
// theme (Agave). Agave declares per-surface role tokens on the slot
// (--header-primary…), which each surface rule assigns to the roles: the
// surfaces follow a theme's roles, and a skin with a dark surface sets its
// own tokens.

const PAGE_ID = 'surface-roles';
const TARGET_ID = 'surface-roles-target';

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: TARGET_ID,
    contentTitle: 'Teaser target',
    contentDescription: 'The page the teaser points at.',
  });
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Surface roles',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'Surface roles' }] },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'teaser',
              href: [
                {
                  '@id': `/${TARGET_ID}`,
                  title: 'Teaser target',
                  description: 'The page the teaser points at.',
                },
              ],
              title: 'Teaser target',
              description: 'The page the teaser points at.',
              children: [{ text: '' }],
            },
            {
              type: 'callout',
              variant: 'info',
              icon: '💡',
              children: [{ text: 'Callout with an important note.' }],
            },
          ],
        },
      },
    }),
  });
  // Published with an expiry date in the future: the helper's default
  // one is in the past, and anonymous visitors don't see expired items.
  for (const path of [TARGET_ID, PAGE_ID]) {
    await setWorkflowSeven(page, {
      path,
      review_state: 'publish',
      expires: '2099-12-31T00:00:00',
    });
  }
});

/** The colour a custom property resolves to on an element. */
const resolved = (locator: Locator, property: string) =>
  locator.evaluate((element, property) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${property})`;
    element.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, property);

const ROLES = ['--primary', '--accent', '--ring'];

const regions = (page: Page) => ({
  header: page.locator('#header'),
  footer: page.locator('#footer'),
  teaser: page.locator('.block-teaser__content').first(),
  callout: page.locator('.slate-callout > .block-inner-container').first(),
});

const open = async (page: Page) => {
  await page.goto(`/${PAGE_ID}`);
  await expect(page.locator('.block-teaser__content').first()).toBeVisible();
  await expect(
    page.locator('.slate-callout > .block-inner-container').first(),
  ).toBeVisible();
};

/** The alpha channel of a computed `rgb()`/`rgba()`/`color()` value. */
const alpha = (color: string) => {
  const match = color.match(/\/\s*([\d.]+)\s*\)$|rgba\([^)]*,\s*([\d.]+)\)$/);
  return match ? parseFloat(match[1] ?? match[2]) : 1;
};

const loginPill = (page: Page) =>
  page.locator('#header .anonymoustools > a').first();

/**
 * The pill's text is the resolved `--primary-foreground`, and opaque. The pill
 * transitions its colour (0.15s) when the skin changes, so poll until it has
 * settled on the expected value rather than reading a mid-transition one.
 */
const expectOpaquePillText = async (page: Page) => {
  const pill = loginPill(page);
  const expected = await resolved(pill, '--primary-foreground');
  expect(alpha(expected), '--primary-foreground is opaque').toBe(1);
  await expect
    .poll(() => pill.evaluate((element) => getComputedStyle(element).color))
    .toBe(expected);
};

test('Default: every surface has the page roles', async ({ page }) => {
  await open(page);
  const slot = page.locator('.app-slot');
  for (const role of ROLES) {
    const expected = await resolved(slot, role);
    for (const [name, region] of Object.entries(regions(page))) {
      expect(await resolved(region, role), `${role} on ${name}`).toBe(expected);
    }
  }
  await expectOpaquePillText(page);
});

test('Nieve: the login pill text is opaque', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    document.documentElement.dataset.skin = 'nieve';
  });
  await expectOpaquePillText(page);
});

test('a skin with a dark header sets its roles through the header tokens', async ({
  page,
}) => {
  await open(page);
  const slot = page.locator('.app-slot');
  const { header, footer } = regions(page);
  const pageAccent = await resolved(slot, '--accent');
  const pagePrimary = await resolved(slot, '--primary');

  await page.addStyleTag({
    content: `@layer custom {
      :where(.app-slot) {
        --header-background: #000080;
        --header-foreground: #ffffff;
        --header-primary: var(--header-foreground);
        --header-primary-foreground: var(--header-background);
        --header-accent: color-mix(in oklab, var(--header-foreground) 15%, var(--header-background));
      }
    }`,
  });

  expect(await resolved(header, '--primary')).toBe('rgb(255, 255, 255)');
  expect(await resolved(header, '--primary-foreground')).toBe('rgb(0, 0, 128)');
  expect(await resolved(header, '--accent')).not.toBe(pageAccent);
  // The page and the footer keep theirs
  expect(await resolved(slot, '--primary')).toBe(pagePrimary);
  expect(await resolved(footer, '--primary')).toBe(pagePrimary);
});

test('a theme with a literal role reaches every surface', async ({ page }) => {
  await open(page);
  await page.addStyleTag({
    content: `@layer custom { :where(.app-slot, .content-area) { --primary: rgb(1, 2, 3); } }`,
  });
  expect(await resolved(page.locator('.app-slot'), '--primary')).toBe(
    'rgb(1, 2, 3)',
  );
  for (const [name, region] of Object.entries(regions(page))) {
    expect(await resolved(region, '--primary'), `--primary on ${name}`).toBe(
      'rgb(1, 2, 3)',
    );
  }
});

// A block theme, as the style fields render one: `data-surface="block"` and
// the `--theme-*` properties on the block's element. Applied by DOM injection.
const THEME = '--theme-color: #204060; --theme-foreground-color: #f0e0d0';

test("a block theme's heading shows the theme's text colour", async ({
  page,
}) => {
  await open(page);
  const color = await page
    .locator('.content-area .slate-editor')
    .first()
    .evaluate((editor, style) => {
      const heading = document.createElement('h2');
      heading.className = 'block';
      heading.dataset.surface = 'block';
      heading.setAttribute('style', style);
      heading.textContent = 'A themed heading';
      editor.append(heading);
      const value = getComputedStyle(heading).color;
      heading.remove();
      return value;
    }, THEME);
  // Agave's `color: inherit` on headings does not override the theme
  expect(color).toBe('rgb(240, 224, 208)');
});

test("a block theme's callout box has a valid, opaque background", async ({
  page,
}) => {
  await open(page);
  const callout = page.locator('.slate-callout').first();
  await callout.evaluate((element, style) => {
    element.setAttribute('data-surface', 'block');
    element.setAttribute('style', style);
  }, THEME);
  const box = callout.locator('> .block-inner-container');
  const background = await box.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  // No cycle: the box paints Agave's callout fill, from the theme's muted
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  expect(alpha(background), 'the box background is opaque').toBe(1);
  // The theme's colours reach the box
  expect(await resolved(box, '--foreground')).toBe('rgb(240, 224, 208)');
  expect(await resolved(box, '--background')).toBe(background);
});
