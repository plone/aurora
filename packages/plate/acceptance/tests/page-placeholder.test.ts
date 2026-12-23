import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import italian from '../../locales/it/common.json' with { type: 'json' };

import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';

const expectPlaceholder = async (page: Page, text: string) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      { type: 'p', children: [{ text: 'First' }] },
      { type: 'p', children: [{ text: '' }] },
    ],
  });
  await openInEditor(page, pageId);
  await page.locator('[data-slate-editor] > .slate-p').last().click();
  await expect(page.getByPlaceholder(text, { exact: true })).toBeVisible();
};

test('an empty line shows the placeholder', async ({ page }) => {
  await expectPlaceholder(page, 'Type text, or / to insert a block');
});

test('an empty line shows the translated placeholder', async ({ page }) => {
  // The app of the tests is only in English: give it the Italian texts.
  await page.route('**/locales/*/common.json', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), plate: italian.plate },
    });
  });
  await expectPlaceholder(page, italian.plate.accordion.textPlaceholder);
});
