import type { Page } from '@playwright/test';
import { getEditorHandle } from '@platejs/playwright';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  getValue,
  insertWithSlashMenu,
  nodeText,
  type EditorHandle,
} from '../fixtures/editor';
import {
  createNativeBlocksPage,
  getStoredValue,
  openInEditor,
  savePage,
} from '../fixtures/pages';

// Grids whose columns hold either one Plone block, or text (`singleBlock`).
// The option belongs to the editor's configuration, so the tests set it on the
// open editor.

const columnsOf = async (page: Page, editorHandle: EditorHandle) => {
  const grid = (await getValue(page, editorHandle)).find(
    (node) => node.type === 'grid',
  );
  return (grid?.children ?? []).map((column) =>
    (column.children ?? []).map((block) =>
      block.type === 'ploneBlock' ? `<${block['@type']}>` : nodeText(block),
    ),
  );
};

async function openPageWithGrid(page: Page) {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [{ type: 'p', children: [{ text: '' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await page.evaluate(
    (editor: any) => editor.setOption({ key: 'grid' }, 'singleBlock', true),
    editorHandle as any,
  );
  await insertWithSlashMenu(page, editorHandle, 1, 'Grid');
  return { pageId, editorHandle };
}

const addButton = (page: Page, position: number) =>
  page.getByRole('button', {
    name: `Add a block to column ${position}`,
    exact: true,
  });

const option = (page: Page, name: string) =>
  page.getByRole('option', { name, exact: true });

const choose = async (page: Page, position: number, name: string) => {
  await addButton(page, position).click();
  await option(page, name).click();
};

test('an empty column only has a button that opens the block chooser', async ({
  page,
}) => {
  const { editorHandle } = await openPageWithGrid(page);

  await expect(addButton(page, 1)).toBeVisible();
  await expect(addButton(page, 2)).toBeVisible();
  // There's no text editor in it, although the new grid holds the caret.
  await page.keyboard.type('Text');
  expect(await columnsOf(page, editorHandle)).toEqual([[''], ['']]);

  await addButton(page, 1).click();
  await expect(option(page, 'Teaser')).toBeVisible();
  await expect(option(page, 'Text')).toBeVisible();
  await expect(option(page, 'Heading 2')).toHaveCount(0);
});

test('a column with a block is full', async ({ page }) => {
  const { pageId, editorHandle } = await openPageWithGrid(page);

  await choose(page, 2, 'Teaser');
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([[''], ['<teaser>']]);
  await expect(addButton(page, 2)).toHaveCount(0);
  await expect(
    page
      .getByRole('group', { name: 'Column 2 of 2' })
      .locator('[data-block-insert]'),
  ).toHaveCount(0);

  // Enter adds nothing below the block.
  await page.keyboard.press('Enter');
  expect(await columnsOf(page, editorHandle)).toEqual([[''], ['<teaser>']]);

  await savePage(page);
  const stored = await getStoredValue(page, pageId);
  const grid = stored.find((node: any) => node.type === 'grid') as any;
  expect(grid.children[1].children).toHaveLength(1);
  expect(grid.children[1].children[0]['@type']).toBe('teaser');
});

test('a text column only offers text blocks', async ({ page }) => {
  const { editorHandle } = await openPageWithGrid(page);

  await choose(page, 1, 'Text');
  await expect(addButton(page, 1)).toHaveCount(0);
  await page.keyboard.type('/');
  await expect(option(page, 'Heading 2')).toBeVisible();
  await expect(option(page, 'Teaser')).toHaveCount(0);
  await expect(option(page, 'Image')).toHaveCount(0);

  await option(page, 'Heading 2').click();
  await page.keyboard.type('First');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second');
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([['First', 'Second'], ['']]);
});

test('an empty text column goes back to choosing when left', async ({
  page,
}) => {
  await openPageWithGrid(page);

  await choose(page, 1, 'Text');
  await expect(addButton(page, 1)).toHaveCount(0);
  await choose(page, 2, 'Text');
  await expect(addButton(page, 1)).toBeVisible();
  await expect(addButton(page, 2)).toHaveCount(0);
});

test('a column can be emptied to choose another block, with the keyboard', async ({
  page,
}) => {
  const { editorHandle } = await openPageWithGrid(page);

  await choose(page, 1, 'Teaser');
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([['<teaser>'], ['']]);

  await page.keyboard.press('Backspace');
  await expect(addButton(page, 1)).toBeVisible();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Image');
  await expect(option(page, 'Image')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([['<image>'], ['']]);
});

test('a column can be cleared from its toolbar and its settings', async ({
  page,
}) => {
  const { editorHandle } = await openPageWithGrid(page);
  const toolbar = page.getByRole('toolbar', { name: 'Column 1 of 2' });
  const clearInToolbar = toolbar.getByRole('button', { name: 'Clear column' });
  const clearInSettings = page
    .locator('[data-grid-column-settings]')
    .getByRole('button', { name: 'Clear column' });

  // There's nothing to clear yet.
  await expect(toolbar).toBeVisible();
  await expect(clearInToolbar).toHaveCount(0);

  await choose(page, 1, 'Teaser');
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([['<teaser>'], ['']]);
  await clearInToolbar.click();
  await expect(addButton(page, 1)).toBeVisible();
  await expect(clearInToolbar).toHaveCount(0);
  expect(await columnsOf(page, editorHandle)).toEqual([[''], ['']]);

  await choose(page, 1, 'Text');
  await page.keyboard.type('Some text');
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([['Some text'], ['']]);
  // Reaching the toolbar shows the settings of the column.
  await clearInToolbar.focus();
  await clearInSettings.click();
  await expect(addButton(page, 1)).toBeVisible();
  await expect(clearInSettings).toHaveCount(0);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect
    .poll(() => columnsOf(page, editorHandle))
    .toEqual([['Some text'], ['']]);
});
