import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { plainElementMargin } from '../../../tooling/playwright/resets';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import type { Page } from '@playwright/test';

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
    transition: 'publish',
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
  // the page on .app-slot, where the theme sets them. --brand has no
  // framework consumer without Tailwind yet: asserted as a token only.
  await expect(page.locator('.app-slot')).toHaveCSS(
    'background-color',
    'rgb(253, 250, 243)',
  );
  await expect(page.locator('.app-slot')).toHaveCSS('color', 'rgb(28, 27, 25)');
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
