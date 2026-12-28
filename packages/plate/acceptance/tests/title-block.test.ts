import type { Page } from '@playwright/test';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { selectPlateEditorText } from '../../../tooling/playwright/plate';
import { getEditorHandle } from '@platejs/playwright';

import {
  focusBlockStart,
  getBlock,
  getValue,
  insertWithSlashMenu,
  nodeText,
  type EditorHandle,
} from '../fixtures/editor';
import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';

// The title block can be removed from a page. Editors can add it back from
// the slash menu, or with the `# ` markdown shortcut, which only applies while
// the page has no title block (there is no H1: the title is the page's H1).
async function openPageWithoutTitle(page: Page) {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    title: 'Removed title',
    withTitle: false,
    extra: [{ type: 'p', children: [{ text: '' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 0);

  return editorHandle;
}

async function expectBoundTitle(
  page: Page,
  editorHandle: EditorHandle,
  text: string,
) {
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 0))?.type)
    .toBe('title');
  await expect
    .poll(async () => nodeText(await getBlock(page, editorHandle, 0)))
    .toBe(text);

  // The title block drives the page title.
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await expect(page.locator('input[name="title"]').first()).toHaveValue(text);
}

test('Typing "# " restores the title block when there is none', async ({
  page,
}) => {
  const editorHandle = await openPageWithoutTitle(page);
  await page.keyboard.type('# Restored title');

  await expectBoundTitle(page, editorHandle, 'Restored title');
});

test('The slash menu restores the title block when there is none', async ({
  page,
}) => {
  const editorHandle = await openPageWithoutTitle(page);
  await page.keyboard.type('/title');
  await page.getByRole('option', { name: 'Title', exact: true }).click();
  await page.keyboard.type('Restored title');

  await expectBoundTitle(page, editorHandle, 'Restored title');
});

test('Typing "# " is left as typed while the title block exists', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [{ type: 'p', children: [{ text: '' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 1);
  await page.keyboard.type('# Not a title');

  await expect
    .poll(async () => nodeText(await getBlock(page, editorHandle, 1)))
    .toBe('# Not a title');
  expect((await getBlock(page, editorHandle, 1))?.type).toBe('p');
  expect((await getBlock(page, editorHandle, 0))?.type).toBe('title');
});

// https://github.com/plone/aurora/issues/607
test('Backspace at the start of the title keeps it bound to the title field', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    title: 'Pricing',
    extra: [{ type: 'p', children: [{ text: 'Body' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 0);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('New ');

  await expectBoundTitle(page, editorHandle, 'New Pricing');

  // The field still writes to the block.
  await page.locator('input[name="title"]').first().fill('From the field');
  await page.getByRole('tab', { name: 'Blocks' }).click();
  await expect(page.locator('[data-slate-editor="true"] h1')).toHaveText(
    'From the field',
  );
});

test('Keyboard and markdown shortcuts keep the title block', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    title: 'Pricing',
    extra: [{ type: 'p', children: [{ text: 'Body' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 0);
  await page.keyboard.press('ControlOrMeta+Alt+2');
  await page.keyboard.press('ControlOrMeta+Alt+8');
  await page.keyboard.type('1. ');

  await expectBoundTitle(page, editorHandle, '1. Pricing');
});

test('A line with text becomes the title with "# "', async ({ page }) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    title: 'Stored title',
    withTitle: false,
    extra: [{ type: 'p', children: [{ text: 'Opening hours' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 0);
  await page.keyboard.type('# ');

  await expectBoundTitle(page, editorHandle, 'Opening hours');
});

// https://github.com/plone/aurora/issues/650
test('Undo restores the title after deleting from it into the text', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    title: 'Pricing',
    extra: [{ type: 'p', children: [{ text: 'Body text' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  const expectBlocks = (blocks: string[][]) =>
    expect
      .poll(async () =>
        (await getValue(page, editorHandle))
          .filter((node) => nodeText(node))
          .map((node) => [node.type, nodeText(node)]),
      )
      .toEqual(blocks);

  await selectPlateEditorText(
    page,
    editorHandle,
    {
      anchor: { path: [0, 0], offset: 3 },
      focus: { path: [1, 0], offset: 4 },
    },
    'cing\nBody',
  );
  await page.keyboard.press('Delete');
  await expectBlocks([['title', 'Pri text']]);

  await page.keyboard.press('ControlOrMeta+z');
  await expectBlocks([
    ['title', 'Pricing'],
    ['p', 'Body text'],
  ]);

  // Slate goes by the user agent, which is Windows in the tests on any system.
  await page.keyboard.press('Control+Shift+z');
  await expectBlocks([['title', 'Pri text']]);

  await page.keyboard.press('ControlOrMeta+z');
  await expectBoundTitle(page, editorHandle, 'Pricing');
});

test('Undo does not bring back the title from before a change in Metadata', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    title: 'Pricing',
    extra: [{ type: 'p', children: [{ text: 'Body' }] }],
  });
  await openInEditor(page, pageId);
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await page.locator('input[name="title"]').first().fill('From the field');
  await page.getByRole('tab', { name: 'Blocks' }).click();
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 1);
  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+z');

  await expectBoundTitle(page, editorHandle, 'From the field');
});

for (const [label, type] of [
  ['Heading 2', 'h2'],
  ['Code Block', 'code_block'],
  ['Image', 'ploneBlock'],
]) {
  test(`${label} inserted from an empty title goes below it`, async ({
    page,
  }) => {
    await login(page);
    const pageId = await createNativeBlocksPage(page, [], {
      title: 'A',
      extra: [{ type: 'p', children: [{ text: 'Body' }] }],
    });
    await openInEditor(page, pageId);
    const editorHandle = await getEditorHandle(page);
    await focusBlockStart(page, editorHandle, 0);
    await page.keyboard.press('Delete');
    await insertWithSlashMenu(page, editorHandle, 0, label);

    await expect
      .poll(async () =>
        (await getValue(page, editorHandle))
          .slice(0, 3)
          .map((node) => [node.type, nodeText(node)]),
      )
      .toEqual([
        ['title', ''],
        [type, ''],
        ['p', 'Body'],
      ]);
  });
}
