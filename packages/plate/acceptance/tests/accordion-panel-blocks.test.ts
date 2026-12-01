import type { Page } from '@playwright/test';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  selectPlateEditorPoint,
  selectPlateEditorText,
} from '../../../tooling/playwright/plate';
import { getEditorHandle } from '@platejs/playwright';

import { getValue, nodeText, type EditorHandle } from '../fixtures/editor';
import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';

// Editing the blocks of an accordion panel: inserting them, moving and
// deleting them without a block toolbar, and the blocks a panel can hold.

const firstPanelBlocks = async (page: Page, editorHandle: EditorHandle) => {
  const accordion = (await getValue(page, editorHandle)).find(
    (node) => node.type === 'accordion',
  );
  return accordion?.children?.[0]?.children?.[1]?.children ?? [];
};

const blockKinds = async (page: Page, editorHandle: EditorHandle) =>
  (await firstPanelBlocks(page, editorHandle)).map((block) =>
    block.type === 'ploneBlock' ? String(block['@type']) : String(block.type),
  );

async function openAccordionPage(page: Page) {
  await login(page);
  const pageId = await createNativeBlocksPage(page, ['accordion']);
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  // The first block of the first panel: "Monday to Friday…".
  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0, 1, 0, 0],
    offset: 0,
  });
  return editorHandle;
}

test('inserts a block from an insert point', async ({ page }) => {
  const editorHandle = await openAccordionPage(page);

  await page
    .getByRole('button', {
      name: 'Insert a block at the top of “Opening hours”',
    })
    .click();
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  await expect
    .poll(() => blockKinds(page, editorHandle))
    .toEqual(['image', 'p', 'p']);
});

test('opens the block menu from an add control without typing "/"', async ({
  page,
}) => {
  const editorHandle = await openAccordionPage(page);

  await page
    .getByRole('button', { name: 'Add a block to “Opening hours”' })
    .click();
  await expect(
    page.getByRole('option', { name: 'Table', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  // Closing the menu leaves an empty block to type in.
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect
    .poll(async () =>
      (await firstPanelBlocks(page, editorHandle)).map((block) =>
        nodeText(block),
      ),
    )
    .toEqual(['Monday to Friday, 9:00 to 17:00.', '', '']);
});

test('only offers the blocks a panel can hold', async ({ page }) => {
  const editorHandle = await openAccordionPage(page);
  // The empty paragraph at the end of the first panel.
  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0, 1, 1, 0],
    offset: 0,
  });
  await page.keyboard.type('/');

  await expect(
    page.getByRole('option', { name: 'Text', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('option', { name: 'Table', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('option', { name: 'Image', exact: true }),
  ).toBeVisible();
  for (const name of ['Heading 2', 'Blockquote', 'Callout', 'Accordion']) {
    await expect(page.getByRole('option', { name, exact: true })).toHaveCount(
      0,
    );
  }
  await expect(
    page.getByText("Accordions can't be placed inside an accordion."),
  ).toBeVisible();
});

test('moves and deletes blocks with the keyboard, without a block toolbar', async ({
  page,
}) => {
  const editorHandle = await openAccordionPage(page);
  await expect(page.getByRole('button', { name: 'Block actions' })).toHaveCount(
    0,
  );

  // Alt+Shift+↓ moves the block that holds the caret.
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await expect
    .poll(async () =>
      (await firstPanelBlocks(page, editorHandle)).map(nodeText),
    )
    .toEqual(['', 'Monday to Friday, 9:00 to 17:00.']);

  // Esc selects the block, and Delete removes it, with an Undo notification.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Delete');
  await expect
    .poll(async () =>
      (await firstPanelBlocks(page, editorHandle)).map(nodeText),
    )
    .toEqual(['']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect
    .poll(async () =>
      (await firstPanelBlocks(page, editorHandle)).map(nodeText),
    )
    .toEqual(['', 'Monday to Friday, 9:00 to 17:00.']);
});

test('Enter on a Plone block in a panel adds a paragraph in the panel', async ({
  page,
}) => {
  const editorHandle = await openAccordionPage(page);
  // Turns the empty last block of the first panel into an image.
  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0, 1, 1, 0],
    offset: 0,
  });
  await page.keyboard.type('/');
  await page.getByRole('option', { name: 'Image', exact: true }).click();
  await expect
    .poll(() => blockKinds(page, editorHandle))
    .toEqual(['p', 'image']);

  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0, 1, 1, 0],
    offset: 0,
  });
  await page.keyboard.press('Enter');
  await page.keyboard.type('After the image');

  await expect
    .poll(async () =>
      (await firstPanelBlocks(page, editorHandle)).map(nodeText),
    )
    .toEqual(['Monday to Friday, 9:00 to 17:00.', '', 'After the image']);
});

test('cuts a block from a panel without its accordion', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page);
  const pageId = await createNativeBlocksPage(page, ['accordion'], {
    extra: [{ type: 'p', children: [{ text: '' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  // The text of the first block of the first panel.
  const text = 'Monday to Friday, 9:00 to 17:00.';
  await selectPlateEditorText(
    page,
    editorHandle,
    {
      anchor: { path: [1, 0, 1, 0, 0], offset: 0 },
      focus: { path: [1, 0, 1, 0, 0], offset: text.length },
    },
    text,
  );
  await page.keyboard.press('ControlOrMeta+x');
  // The empty line after the accordion.
  await selectPlateEditorPoint(page, editorHandle, {
    path: [2, 0],
    offset: 0,
  });
  await page.keyboard.press('ControlOrMeta+v');

  await expect
    .poll(async () =>
      (await getValue(page, editorHandle)).map((node) => node.type),
    )
    .toEqual(['title', 'accordion', 'p']);
  const value = await getValue(page, editorHandle);
  expect(nodeText(value[2])).toBe(text);
});
