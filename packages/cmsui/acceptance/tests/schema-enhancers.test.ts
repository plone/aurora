import type { Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

// The `enhancedTest` block, and the enhancer of the level 6 heading, come
// from `@plone/test-addon`, which the app loads when it's built with
// `PLONE_TEST_ADDON=1`.

const PAGE_ID = 'schema-enhancers-page';

async function openPage(page: Page) {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Schema enhancers',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'Schema enhancers' }] },
            { type: 'h6', children: [{ text: 'A small heading' }] },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'enhancedTest',
              children: [{ text: '' }],
            },
          ],
        },
      },
      blocks_layout: { items: [] },
    }),
  });
  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);
}

const choose = async (page: Page, field: string, option: string) => {
  await page
    .locator('#sidebar')
    .getByRole('button', { name: new RegExp(field) })
    .click();
  await page.getByRole('option', { name: option }).click();
};

const save = async (page: Page) => {
  await page
    .locator('#toolbar')
    .getByRole('button', { name: /save/i })
    .first()
    .click();
  await expect(page).toHaveURL(`/${PAGE_ID}`);
};

// The style is on the block's element, and its text inherits it. The published
// page may still be rendering after a save, so it's read again until it's set.
const expectTone = (page: Page, text: string, tone: string) =>
  expect
    .poll(() =>
      page
        .getByText(text)
        .evaluate((element) =>
          getComputedStyle(element).getPropertyValue('--test-tone').trim(),
        ),
    )
    .toBe(tone);

test.describe('Schema enhancers', () => {
  test('of a Plone block and its variation change its settings and its style', async ({
    page,
  }) => {
    await openPage(page);
    const sidebar = page.locator('#sidebar');
    await page.getByText('Enhanced test: plain').click();
    await expect(sidebar.getByLabel('Credit')).toBeVisible();
    await expect(sidebar.getByLabel('Columns')).toHaveCount(0);

    await choose(page, 'Variation', 'Cards');
    await sidebar.getByLabel('Columns').fill('3');
    await sidebar.getByLabel('Credit').fill('Ada');
    await choose(page, 'Tone', 'Loud');
    await expect(sidebar.getByLabel('Columns')).toHaveValue('3');
    await expectTone(page, 'Enhanced test: cards', 'red');

    await save(page);
    await expect(page.getByText('Enhanced test: cards')).toBeVisible();
    await expectTone(page, 'Enhanced test: cards', 'red');
  });

  test('of a Plate.js block change its settings and its style', async ({
    page,
  }) => {
    await openPage(page);
    await page.getByText('A small heading').click();
    await choose(page, 'Tone', 'Loud');
    await expectTone(page, 'A small heading', 'red');

    await save(page);
    await expect(
      page.getByRole('heading', { name: 'A small heading', level: 6 }),
    ).toBeVisible();
    await expectTone(page, 'A small heading', 'red');
  });
});
