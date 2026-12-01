import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';
import { plainElementMargin } from '../../../tooling/playwright/resets';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import type { Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';

// The Public UI built with @plone/test-theme in place of Agave: plain CSS,
// no Tailwind. The values asserted here are the theme's in
// `packages/test-theme/styles`; change both together. Run with
// `PLONE_PLAIN_THEME=1` set when building the app and Playwright.

const PAGE_ID = 'theme-page';
const TITLE = 'Theme page';

const p = (text: string) => ({ type: 'p', children: [{ text }] });

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: TITLE,
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: TITLE }] },
            { type: 'h2', children: [{ text: 'A heading' }] },
            p('First paragraph.'),
            p('Second paragraph.'),
          ],
        },
      },
    }),
  });
  // Published with an expiry date in the future: the helper's default
  // one is in the past, and anonymous search leaves expired items out.
  await setWorkflowSeven(page, {
    path: PAGE_ID,
    review_state: 'publish',
    expires: '2099-12-31T00:00:00',
  });
});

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

test('the theme sets the tokens, and they reach what they drive', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  await page.locator('[data-slate-editor]').first().waitFor();

  const values = await tokens(page, [
    '--brand',
    '--background',
    '--foreground',
    '--gutter',
    '--block-spacing',
    '--default-container-width',
  ]);
  expect(values).toEqual({
    '--brand': '#b0154f',
    '--background': '#fdfaf3',
    '--foreground': '#1c1b19',
    '--gutter': '2.5rem',
    '--block-spacing': '2rem',
    '--default-container-width': '800px',
  });

  // --gutter: the frame's inline padding
  await expect(page.locator('#header .section').first()).toHaveCSS(
    'padding-inline',
    '40px',
  );
  // --block-spacing: the gap after a paragraph block
  await expect(
    page.locator('[data-block-type="p"]:has(+ [data-block-type="p"])'),
  ).toHaveCSS('padding-bottom', '32px');
  // --default-container-width: the title block is default-width (text
  // blocks such as headings and paragraphs are narrow)
  await expect(
    page.locator('[data-block-type="title"] .block-inner-container').first(),
  ).toHaveCSS('max-width', '800px');
  // --background, --foreground: the minimal base of @plone/theming paints
  // the page on .app-slot, where the theme sets them. --brand: see the
  // search page test.
  await expect(page.locator('.app-slot')).toHaveCSS(
    'background-color',
    'rgb(253, 250, 243)',
  );
  await expect(page.locator('.app-slot')).toHaveCSS('color', 'rgb(28, 27, 25)');
});

test("the search page reads the theme's tokens", async ({ page }) => {
  await page.goto('/search?SearchableText=theme');
  const content = page.locator('.content-area');
  const field = content.getByRole('searchbox', { name: 'Search terms' });
  await expect(field).toHaveCSS('border-top-style', 'none');
  await expect(field.locator('..')).toHaveCSS('border-top-style', 'solid');
  // --brand: the result titles
  await expect(
    content
      .getByRole('region', { name: 'Search results' })
      .getByRole('link', { name: TITLE }),
  ).toHaveCSS('color', 'rgb(176, 21, 79)');
  // --primary: the submit button
  await expect(content.getByRole('button', { name: 'Search' })).toHaveCSS(
    'background-color',
    'rgb(43, 76, 126)',
  );
});

test("the theme's rule in the custom layer beats the frame's", async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  await expect(page.locator('#footer .section').first()).toHaveCSS(
    'padding-top',
    '48px',
  );
});

test('the theming reset is active, and there is no Tailwind preflight', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  // The simple reset removes the body's margin; the browser's is 8px.
  await expect(page.locator('body')).toHaveCSS('margin', '0px');
  // Its h1 keeps a 0.67em margin of a 2rem font, which preflight would zero.
  expect(await plainElementMargin(page, 'h1')).toBe('21.44px 0px');
});

test("the editor loads the theme's content tokens", async ({ page }) => {
  await login(page);
  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);
  expect(
    await tokens(page, ['--gutter', '--block-spacing', '--brand']),
  ).toEqual({
    '--gutter': '2.5rem',
    '--block-spacing': '2rem',
    '--brand': '#b0154f',
  });
});

test.describe('surfaces', () => {
  const SURFACES_ID = 'theme-surfaces';
  const TARGET_ID = 'theme-target';

  test.beforeEach(async ({ page }) => {
    await createContent(page, {
      contentType: 'Document',
      contentId: TARGET_ID,
      contentTitle: 'Theme target',
      transition: 'publish',
    });
    await createContent(page, {
      contentType: 'Document',
      contentId: SURFACES_ID,
      contentTitle: 'Theme surfaces',
      transition: 'publish',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          main: {
            '@type': 'plate',
            value: [
              { type: 'title', children: [{ text: 'Theme surfaces' }] },
              {
                type: 'callout',
                variant: 'info',
                icon: '💡',
                children: [{ text: 'A callout.' }],
              },
              {
                type: PLONE_BLOCK_TYPE,
                '@type': 'teaser',
                title: 'T',
                description: 'D',
                href: [{ '@id': `/${TARGET_ID}`, title: 'Theme target' }],
                children: [{ text: '' }],
              },
            ],
          },
        },
      }),
    });
  });

  const surfaces: [string, string][] = [
    ['header', '#header[data-surface="header"]'],
    ['footer', '#footer[data-surface="footer"]'],
    ['teaser', '.block-teaser__content[data-surface="card"]'],
    [
      'callout',
      '.slate-callout > .block-inner-container[data-surface="callout"]',
    ],
  ];

  test("a theme's --border-mix and --primary reach every surface", async ({
    page,
  }) => {
    await page.goto(`/${SURFACES_ID}`);
    await page.locator('[data-slate-editor]').first().waitFor();

    for (const [name, selector] of surfaces) {
      const surface = page.locator(selector).first();
      await expect(surface, `the ${name} is a surface`).toBeAttached();
      const values = await surface.evaluate((element) => {
        // The colour a value resolves to on this surface, through a probe.
        const resolve = (color: string) => {
          const probe = document.createElement('span');
          probe.style.color = color;
          element.append(probe);
          const value = getComputedStyle(probe).color;
          probe.remove();
          return value;
        };
        const mix = (percentage: string) =>
          resolve(
            `color-mix(in oklab, var(--foreground) ${percentage}, var(--background))`,
          );
        const style = getComputedStyle(element);
        return {
          primary: style.getPropertyValue('--primary').trim(),
          border: style.getPropertyValue('--border').trim(),
          resolvedBorder: resolve('var(--border)'),
          themeMix: mix('20%'),
          defaultMix: mix('12%'),
        };
      });

      expect(values.primary, `--primary on the ${name}`).toBe('#2b4c7e');
      // Recomputed on the surface, with the theme's knob
      expect(values.border, `--border on the ${name}`).toContain('20%');
      expect(values.resolvedBorder, `--border on the ${name}`).toBe(
        values.themeMix,
      );
      expect(values.themeMix).not.toBe(values.defaultMix);
    }
  });
});
