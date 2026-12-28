import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

// The blocks editor, which keeps the title block equal to the title, is not
// shown in the Metadata tab: the title block must still get the title on save.
async function saveTitleFromMetadata(page: Page, title: string) {
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await page.locator('input[name="title"]').first().fill(title);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes('@@'));
}

test('A new page gets the title typed in the Metadata tab', async ({
  page,
}) => {
  await login(page);
  await page.goto('/@@add?type=Document');
  await waitForPlateEditorReady(page);

  await saveTitleFromMetadata(page, 'Library');

  await expect(page).toHaveURL(/\/library$/);
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Library');
});

test('A title changed in the Metadata tab reaches the heading', async ({
  page,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'opening-hours',
    contentTitle: 'Opening hours',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'Opening hours' }] },
            { type: 'p', children: [{ text: 'Every day' }] },
          ],
        },
      },
    }),
  });
  await page.goto('/@@edit/opening-hours');
  await waitForPlateEditorReady(page);

  await saveTitleFromMetadata(page, 'Holiday hours');

  await page.reload();
  await expect(page.locator('h1')).toHaveText('Holiday hours');
  await expect(page.getByText('Every day')).toBeVisible();
});
