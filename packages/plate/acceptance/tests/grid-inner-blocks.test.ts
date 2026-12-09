import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { selectPlateEditorPoint } from '../../../tooling/playwright/plate';
import { getEditorHandle } from '@platejs/playwright';
import { insertWithSlashMenu } from '../fixtures/editor';
import path from 'node:path';

import {
  createNativeBlocksPage,
  openInEditor,
  openInView,
} from '../fixtures/pages';

// The blocks inside a grid follow their column.

const DATA_URI =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

const UPLOAD_FIXTURE_PATH = path.resolve(
  process.cwd(),
  'packages/tooling/playwright/fixtures/halfdome2022.jpg',
);

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const imageBlock = {
  type: 'ploneBlock',
  '@type': 'image',
  id: 'grid-image',
  url: DATA_URI,
  alt: 'A gallery',
  align: 'left',
  size: 'm',
  children: [{ text: '' }],
};
const gridWithImage = {
  type: 'grid',
  id: 'inner-grid',
  gap: 'm',
  stack: true,
  children: [
    { type: 'grid_column', id: 'wide', size: 2, children: [p('Text')] },
    { type: 'grid_column', id: 'narrow', size: 1, children: [imageBlock] },
  ],
};

test('an image in a column offers no size or alignment, until it moves out', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [gridWithImage, p('After')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });

  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 1, 0, 0],
    offset: 0,
  });
  await expect(sidebar.getByText(/its column's width/)).toBeVisible();
  await expect(sidebar.getByText('Alignment', { exact: true })).toHaveCount(0);
  await expect(sidebar.getByText('Image size', { exact: true })).toHaveCount(0);
  await expect(sidebar.getByLabel('Alt text')).toBeVisible();

  // Out of the grid, the image offers its settings again and keeps them.
  await page.evaluate((editor: any) => {
    editor.tf.moveNodes({ at: [1, 1, 0], to: [2] });
    editor.tf.select(editor.api.start([2]));
  }, editorHandle);
  await expect(sidebar.getByText('Alignment', { exact: true })).toBeVisible();
  const moved = await page.evaluate(
    (editor: any) => editor.children[2],
    editorHandle,
  );
  expect(moved).toMatchObject({ '@type': 'image', align: 'left', size: 'm' });
});

test('an image in a column asks for a file that fits the column', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [gridWithImage],
  });
  await openInView(page, pageId);

  const img = page.locator('.slate-grid .block-grid__column img');
  // A third of the default container width (940px), and the image is size m,
  // half of its column. The image has no width and height, so `sizes` has no
  // `auto`: the browser would lay it out 150 pixels high.
  await expect(img).toHaveAttribute('sizes', '(max-width: 768px) 100vw, 157px');
});

test('an image added to a column uploads with its upload button', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p('')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  // A new grid with text in its first column, and an image in its second
  // one, from the slash menu.
  await insertWithSlashMenu(page, editorHandle, 1, 'Grid');
  await page.keyboard.type('Left');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.type('/');
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  // The upload takes a while, and meanwhile a block goes in above the image,
  // so the image is no longer where it was when the upload started.
  let releaseUpload = () => {};
  const uploadHeld = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  await page.route('**/@createContent**', async (route) => {
    await uploadHeld;
    await route.continue();
  });

  const column = page.getByRole('group', { name: 'Column 2 of 2' });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await column.getByRole('button', { name: 'Upload an image' }).click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles(UPLOAD_FIXTURE_PATH);
  await expect(column.getByText('Uploading image...')).toBeVisible();

  await page.evaluate((editor: any) => {
    const gridIndex = editor.children.findIndex(
      (node: any) => node.type === 'grid',
    );
    editor.tf.insertNodes(
      { type: 'p', children: [{ text: 'Above' }] },
      { at: [gridIndex, 1, 0] },
    );
  }, editorHandle);
  releaseUpload();

  // The image replaces the placeholder, and the block stores it.
  await expect(column.locator('img[src*="/@@images/image"]')).toBeVisible();
  await expect(
    column.getByRole('button', { name: 'Upload an image' }),
  ).toHaveCount(0);
  await expect
    .poll(async () => {
      const value = await page.evaluate(
        (editor: any) => editor.children,
        editorHandle,
      );
      const grid = value.find((node: any) => node.type === 'grid');
      return grid?.children[1].children[1].url;
    })
    .toMatch(/^\/.+/);
});

test('an image added to a column takes an image picked in the object browser', async ({
  page,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Image',
    contentId: 'grid-picked-image',
    contentTitle: 'Grid picked image',
    image: {
      sourceFilename: 'halfdome2022.jpg',
      filename: 'halfdome2022.jpg',
      'content-type': 'image/jpeg',
    },
  });
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p('')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  await insertWithSlashMenu(page, editorHandle, 1, 'Grid');
  await page.keyboard.type('Left');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.type('/');
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  // A paragraph goes in above the grid: the image isn't drawn again, but it
  // is no longer where it was.
  await page.evaluate((editor: any) => {
    editor.tf.insertNodes(
      { type: 'p', children: [{ text: 'Above the grid' }] },
      { at: [1] },
    );
  }, editorHandle);

  const column = page.getByRole('group', { name: 'Column 2 of 2' });
  await column.getByRole('button', { name: 'Pick an existing image' }).click();
  // The browser starts in the page: the image is at the site root.
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('link', { name: 'Home' }).click();
  await dialog.getByRole('row', { name: /^Grid picked image/ }).click();

  // The image replaces the placeholder, and the block stores it.
  await expect(
    column.locator('img[src*="/grid-picked-image/@@images/image"]'),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const value = await page.evaluate(
        (editor: any) => editor.children,
        editorHandle,
      );
      const grid = value.find((node: any) => node.type === 'grid');
      return grid?.children[1].children[0].url;
    })
    .toMatch(/\/grid-picked-image$/);
});
