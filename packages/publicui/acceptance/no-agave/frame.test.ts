import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';
import { plainElementMargin } from '../../../tooling/playwright/resets';

// The Public UI built without Agave, so without Tailwind: the framework's
// own CSS and the token contract of @plone/theming have to carry the page.
// Run with `PLONE_NO_AGAVE=1` set when building the app and Playwright.

const WIDTHS = [375, 1440];

const PAGE_ID = 'frame-page';

// A title block and a paragraph: content created through the API has no
// blocks otherwise, so the views would render no title and no body.
const withBlocks =
  (title: string) =>
  <T extends Record<string, unknown>>(body: T) => ({
    ...body,
    blocks: {
      main: {
        '@type': 'plate',
        value: [
          { type: 'title', children: [{ text: title }] },
          { type: 'p', children: [{ text: `The body of ${title}.` }] },
        ],
      },
    },
  });

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Frame page',
    bodyModifier: withBlocks('Frame page'),
  });
  // Published with an expiry date in the future: the helper's default
  // one is in the past, and anonymous search leaves expired items out.
  await setWorkflowSeven(page, {
    path: PAGE_ID,
    review_state: 'publish',
    expires: '2099-12-31T00:00:00',
  });
});

/** Visible, and inside the viewport horizontally. */
const expectInViewport = async (page: Page, locator: Locator, name: string) => {
  await expect(locator, `${name} is visible`).toBeVisible();
  const box = await locator.boundingBox();
  const width = page.viewportSize()!.width;
  expect(box, `${name} has a box`).not.toBeNull();
  expect(box!.x, `${name} starts inside the viewport`).toBeGreaterThanOrEqual(
    -1,
  );
  expect(
    box!.x + box!.width,
    `${name} ends inside the viewport`,
  ).toBeLessThanOrEqual(width + 1);
};

const tokens = (page: Page, names: string[]) =>
  page
    .locator('.content-area')
    .first()
    .evaluate((element, properties) => {
      const style = getComputedStyle(element);
      return Object.fromEntries(
        properties.map((name) => [name, style.getPropertyValue(name).trim()]),
      );
    }, names);

for (const width of WIDTHS) {
  test(`the frame renders at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${PAGE_ID}`);

    await expectInViewport(page, page.locator('#header'), 'header');
    await expectInViewport(page, page.locator('#header .logo'), 'logo');

    const navigation = page.locator('#header #navigation');
    if (width < 768) {
      const toggle = navigation.locator('.navigation-toggle');
      await expectInViewport(page, toggle, 'navigation toggle');
      await expect(page.locator('#navigation-panel')).toBeHidden();
      await toggle.click();
      await expectInViewport(
        page,
        page.locator('#navigation-panel'),
        'navigation panel',
      );
    } else {
      await expectInViewport(page, navigation, 'navigation');
      await expect(navigation.locator('.navigation-toggle')).toBeHidden();
    }

    await expectInViewport(
      page,
      page.locator('#header .searchwidget'),
      'search widget',
    );
    await expectInViewport(
      page,
      page.locator('#header .breadcrumbs'),
      'breadcrumbs',
    );
    await expectInViewport(page, page.locator('.content-area'), 'content area');
    await expectInViewport(
      page,
      page.locator('.content-area h1', { hasText: 'Frame page' }),
      'page title',
    );
    await expectInViewport(page, page.locator('#footer'), 'footer');
    await expectInViewport(
      page,
      page.locator('#footer .main-footer'),
      'main footer',
    );
  });
}

test('the layout CSS loaded: header and footer keep the contract gutter', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  for (const selector of ['#header .section', '#footer .section']) {
    await expect(page.locator(selector).first()).toHaveCSS(
      'padding-inline-start',
      '16px',
    );
  }
});

test('the content area resolves the contract defaults', async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  expect(
    await tokens(page, [
      '--gutter',
      '--content-spacing',
      '--block-spacing',
      '--default-container-width',
    ]),
  ).toEqual({
    '--gutter': '1rem',
    '--content-spacing': '2rem',
    '--block-spacing': '1.25rem',
    '--default-container-width': '940px',
  });
});

test('the header is a surface, with its own derived tokens', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  const header = page.locator('#header');
  await expect(header).toHaveAttribute('data-surface', 'header');
  const border = await header.evaluate((element) => {
    const resolve = (color: string) => {
      const probe = document.createElement('span');
      probe.style.color = color;
      element.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    return {
      token: getComputedStyle(element).getPropertyValue('--border').trim(),
      color: resolve('var(--border)'),
      formula: resolve(
        'color-mix(in oklab, var(--foreground) 12%, var(--background))',
      ),
    };
  });
  // The contract's formula, with its default knob, recomputed on the header
  expect(border.token).toContain('12%');
  expect(border.color).toBe(border.formula);
});

test.describe('views', () => {
  test.beforeEach(async ({ page }) => {
    await createContent(page, {
      contentType: 'News Item',
      contentId: 'frame-news',
      contentTitle: 'Frame news',
      transition: 'publish',
      bodyModifier: withBlocks('Frame news'),
    });
    await createContent(page, {
      contentType: 'Event',
      contentId: 'frame-event',
      contentTitle: 'Frame event',
      transition: 'publish',
      bodyModifier: (body) => ({
        ...withBlocks('Frame event')(body),
        start: '2030-01-01T10:00:00+00:00',
        end: '2030-01-01T12:00:00+00:00',
      }),
    });
  });

  const views: [string, string, string][] = [
    ['document', `/${PAGE_ID}`, 'Frame page'],
    ['news item', '/frame-news', 'Frame news'],
    ['event', '/frame-event', 'Frame event'],
    ['search', '/search?SearchableText=frame', 'Search'],
    ['sitemap', '/sitemap', 'Sitemap'],
  ];

  for (const [name, path, title] of views) {
    test(`${name} renders a title and a body`, async ({ page }) => {
      await page.goto(path);
      const heading = page.locator('.content-area h1');
      await expect(heading).toBeVisible();
      await expect(heading).toContainText(new RegExp(title, 'i'));
      const body = page.locator('.content-area');
      expect(
        (await body.innerText()).replace(await heading.innerText(), '').trim()
          .length,
        `${name} has more than its title`,
      ).toBeGreaterThan(0);
    });
  }
});

test('the search page is styled without Tailwind', async ({ page }) => {
  await page.goto('/search?SearchableText=frame');
  const content = page.locator('.content-area');
  // The field's one border is its wrapper's, from the search page's module
  const field = content.getByRole('searchbox', { name: 'Search terms' });
  await expect(field).toHaveCSS('border-top-style', 'none');
  await expect(field.locator('..')).toHaveCSS('border-top-style', 'solid');
  await expect(field.locator('..')).toHaveCSS('border-top-width', '1px');
  // A result reads as a link in the contract's --brand, without underline
  const link = content
    .getByRole('region', { name: 'Search results' })
    .getByRole('link', { name: 'Frame page' });
  await expect(link).toBeVisible();
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  const brand = await link.evaluate((element) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--brand)';
    element.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  await expect(link).toHaveCSS('color', brand);
});

test('there is no horizontal scroll at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/', `/${PAGE_ID}`]) {
    await page.goto(path);
    await expect(page.locator('.content-area')).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, `${path} doesn't scroll sideways`).toBeLessThanOrEqual(0);
  }
});

test('there is no Tailwind preflight, and the minimal base is present', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  // Preflight zeroes the margin of headings; the browser's own stays.
  expect(await plainElementMargin(page, 'h1')).toBe('21.44px 0px');
  expect(await plainElementMargin(page, 'p')).toBe('16px 0px');
  await expect(page.locator('html')).toHaveCSS('font-family', /system-ui/);
});
