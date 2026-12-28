import { expect, test } from '../../../tooling/playwright/multilingual';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import { nativeBlockSections } from '../../../plate/acceptance/fixtures/native-blocks';

const TRANSLATE_URL = '/@@translate/en/museum?language=de';

test.describe('Translate view', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await createContent(page, {
      contentType: 'Document',
      contentId: 'museum',
      contentTitle: 'Museum',
      contentDescription: 'Plan your visit',
      path: '/en',
      bodyModifier: (body) => ({
        ...body,
        subjects: ['culture'],
        blocks: {
          main: {
            '@type': 'plate',
            value: [
              { type: 'title', children: [{ text: 'Museum' }] },
              {
                type: 'p',
                children: [
                  { text: 'See the ' },
                  {
                    type: 'a',
                    url: '/en',
                    children: [{ text: 'home page' }],
                  },
                  { text: '.' },
                ],
              },
              ...nativeBlockSections.table,
              ...nativeBlockSections.callout,
              ...nativeBlockSections.grid,
            ],
          },
        },
      }),
    });
  });

  test('creates a translation with the blocks of the source', async ({
    page,
  }) => {
    await page.goto('/@@manage-translations/en/museum');
    await page
      .getByRole('link', { name: 'Create the Deutsch translation' })
      .click();
    await expect(page).toHaveURL(TRANSLATE_URL);
    const editor = await waitForPlateEditorReady(page);

    // The table, the callout and the grid keep their text.
    for (const text of ['Cell one', 'Callout with', 'Guided tours']) {
      await expect(editor.getByText(text)).toBeVisible();
    }

    await page.getByRole('tab', { name: 'Metadata' }).click();
    await page
      .getByRole('textbox', { name: 'Title', exact: true })
      .fill('Das Museum');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL('/@@edit/de/das-museum');
    await waitForPlateEditorReady(page);
    await expect(page.getByText('Cell two')).toBeVisible();
    // The title typed in the Metadata tab is the heading of the page.
    await page.goto('/de/das-museum');
    await expect(page.locator('h1')).toHaveText('Das Museum');

    // It is linked: translating again leads to the translation.
    await page.goto(TRANSLATE_URL);
    await expect(page).toHaveURL('/@@edit/de/das-museum');
  });

  test('shows the values of the source for the selected fieldset', async ({
    page,
  }) => {
    await page.goto(TRANSLATE_URL);
    await waitForPlateEditorReady(page);
    const source = page.getByRole('complementary', { name: 'Source' });

    await page.getByRole('tab', { name: 'Metadata' }).click();
    await expect(source.getByText('Plan your visit')).toBeVisible();
    await expect(source.getByText('culture')).toBeHidden();

    await page.getByRole('tab', { name: 'Categorization' }).click();
    await expect(source.getByText('culture')).toBeVisible();
    await expect(source.getByText('Plan your visit')).toBeHidden();
    // The form starts with the language of the translation.
    await expect(page.getByRole('button', { name: 'Language' })).toContainText(
      'Deutsch',
    );
  });

  test('opens a link of the source in a new tab', async ({ page }) => {
    await page.goto(TRANSLATE_URL);
    await waitForPlateEditorReady(page);

    const popup = page.waitForEvent('popup');
    await page
      .getByRole('complementary', { name: 'Source' })
      .getByRole('link', { name: 'home page' })
      .click();
    await expect(await popup).toHaveURL('/en');
    await expect(page).toHaveURL(TRANSLATE_URL);
  });

  test('keeps the source closed on phones until it is opened', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(TRANSLATE_URL);
    await waitForPlateEditorReady(page);
    const source = page.getByRole('complementary', { name: 'Source' });

    await expect(source.getByText('Cell one')).toBeHidden();
    await source.getByRole('button', { name: 'Show' }).click();
    await expect(source.getByText('Cell one')).toBeVisible();
  });
});
