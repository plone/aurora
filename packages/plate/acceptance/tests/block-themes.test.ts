import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  selectPlateEditorPoint,
  selectPlateEditorText,
} from '../../../tooling/playwright/plate';
import { getEditorHandle } from '@platejs/playwright';

import { getBlock } from '../fixtures/editor';
import {
  createNativeBlocksPage,
  getStoredValue,
  openInEditor,
  openInView,
  savePage,
} from '../fixtures/pages';

// Block themes: every block offers a Theme from `config.blocks.themes`, and
// is painted with it. The blocks inside a container take the container's
// theme.

const DATA_URI =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

const p = (text: string, extra: Record<string, unknown> = {}) => ({
  type: 'p',
  ...extra,
  children: [{ text }],
});
const image = (id: string, extra: Record<string, unknown> = {}) => ({
  type: 'ploneBlock',
  '@type': 'image',
  id,
  url: DATA_URI,
  alt: 'A gallery',
  ...extra,
  children: [{ text: '' }],
});
const grid = (extra: Record<string, unknown>, ...blocks: object[]) => ({
  type: 'grid',
  id: 'themed-grid',
  gap: 'm',
  stack: true,
  ...extra,
  children: [
    { type: 'grid_column', id: 'a', size: 1, children: blocks },
    { type: 'grid_column', id: 'b', size: 1, children: [p('Second')] },
  ],
});

const backgroundOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).backgroundColor);

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

const sidebarOf = (page: Page) =>
  page.getByRole('complementary', { name: 'Sidebar' });

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('paints the blocks with their theme in the published view', async ({
  page,
}) => {
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      p('Plain'),
      p('Grey text', { theme: 'grey' }),
      grid({ theme: 'grey' }, p('Inside', { theme: 'grey' })),
      image('themed-image', { theme: 'grey' }),
    ],
  });
  await openInView(page, pageId);

  const plain = page.locator('.slate-p', { hasText: 'Plain' });
  const greyText = page.locator('.slate-p', { hasText: 'Grey text' });
  const themedGrid = page.locator('.slate-grid');
  const inside = themedGrid.locator('.slate-p', { hasText: 'Inside' });
  const themedImage = page.locator('[data-style-theme="grey"].block-image');

  // A block without a theme follows the page.
  await expect(plain).not.toHaveAttribute('data-surface');
  await expect(plain).toHaveAttribute('data-style-theme', 'default');

  // A block with one is a block theme, painted with it.
  for (const block of [greyText, themedGrid, themedImage]) {
    await expect(block).toHaveAttribute('data-surface', 'block');
  }
  const grey = await backgroundOf(greyText);
  expect(grey).not.toBe(TRANSPARENT);
  expect(await backgroundOf(themedGrid)).toBe(grey);
  expect(await backgroundOf(themedImage)).toBe(grey);

  // A block inside the grid takes the grid's theme: it isn't painted on its
  // own, even with a stored theme.
  await expect(inside).not.toHaveAttribute('data-surface');
  await expect(inside).not.toHaveAttribute('data-style-theme');
  expect(await backgroundOf(inside)).toBe(TRANSPARENT);
});

test('paints an indented block to the edge, with its text in the same place', async ({
  page,
}) => {
  const item = (text: string, extra: Record<string, unknown> = {}) =>
    p(text, { indent: 1, listStyleType: 'disc', ...extra });
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      p('Not indented', { theme: 'grey' }),
      item('Plain item'),
      item('Grey item', { theme: 'grey' }),
      p('Grey indented', { theme: 'grey', indent: 2 }),
      p('Plain indented', { indent: 2 }),
      {
        type: 'blockquote',
        theme: 'grey',
        children: [p('Quoted'), item('Quoted item')],
      },
    ],
  });
  const block = (text: string) =>
    page.locator('.slate-p', { hasText: new RegExp(`^\\s*${text}`) });
  const edges = (text: string) =>
    block(text).evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { left, right };
    });
  const textLeft = (text: string) =>
    page
      .getByText(text, { exact: true })
      .last()
      .evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().left;
      });

  for (const open of [openInView, openInEditor]) {
    await open(page, pageId);
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 720 });
      const band = await edges('Not indented');
      expect(await edges('Grey item')).toEqual(band);
      expect(await edges('Grey indented')).toEqual(band);
      expect(await textLeft('Grey item')).toBeCloseTo(
        await textLeft('Plain item'),
        1,
      );
      expect(await textLeft('Grey indented')).toBeCloseTo(
        await textLeft('Plain indented'),
        1,
      );
      // Inside a block theme, an indent is still a margin.
      expect(await textLeft('Quoted item')).toBeGreaterThan(
        await textLeft('Quoted'),
      );
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
});

test("sets the grid's theme in its settings", async ({ page }) => {
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [grid({}, p('Inside')), p('After')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  const sidebar = sidebarOf(page);

  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0, 0, 0],
    offset: 0,
  });
  await sidebar
    .getByRole('navigation', { name: 'Selection' })
    .getByRole('button', { name: 'Grid' })
    .click();
  const theme = sidebar.getByRole('radiogroup', { name: 'Theme' });
  await theme.getByRole('radio', { name: 'Grey' }).click({ force: true });
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.theme)
    .toBe('grey');
  await expect(page.locator('.slate-editor .slate-grid')).toHaveAttribute(
    'data-surface',
    'block',
  );

  await savePage(page);
  const stored = await getStoredValue(page, pageId);
  expect(stored.find((node: any) => node.type === 'grid')).toMatchObject({
    theme: 'grey',
  });
  // Only a theme an editor chose is saved.
  expect(stored.find((node: any) => node.type === 'p')).not.toHaveProperty(
    'theme',
  );
});

test('offers a Plone block a Theme, but not inside a grid', async ({
  page,
}) => {
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [image('top-image'), grid({}, image('inner-image'))],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  const sidebar = sidebarOf(page);

  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0],
    offset: 0,
  });
  // The width, the alignment and the size leave the image's own settings for
  // its Layout, and the Theme is in its Appearance, both after them.
  const layout = sidebar.locator('[data-block-settings-section="layout"]');
  await expect(
    layout.getByRole('radiogroup', { name: 'Block width' }),
  ).toBeVisible();
  await expect(
    layout.getByRole('radiogroup', { name: 'Alignment' }),
  ).toBeVisible();
  await expect(
    sidebar.locator('form').getByRole('radiogroup', { name: 'Block width' }),
  ).toHaveCount(0);
  await expect(
    sidebar.locator('form').getByRole('radiogroup', { name: 'Image size' }),
  ).toHaveCount(0);
  await layout
    .getByRole('radiogroup', { name: 'Image size' })
    .getByRole('radio', { name: 'Small' })
    .click({ force: true });
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.size)
    .toBe('s');
  await layout
    .getByRole('radiogroup', { name: 'Alignment' })
    .getByRole('radio', { name: 'Left' })
    .click({ force: true });
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.align)
    .toBe('left');
  const properties = sidebar.locator(
    '[data-block-settings-section="appearance"]',
  );
  const theme = properties.getByRole('radiogroup', { name: 'Theme' });
  await expect(theme).toBeVisible();
  const [altBox, themeBox] = await Promise.all([
    sidebar.getByLabel('Alt text').boundingBox(),
    theme.boundingBox(),
  ]);
  expect(themeBox!.y).toBeGreaterThan(altBox!.y);
  await theme.getByRole('radio', { name: 'Grey' }).click({ force: true });
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.theme)
    .toBe('grey');

  // Inside the grid, the image takes the grid's theme.
  await selectPlateEditorPoint(page, editorHandle, {
    path: [2, 0, 0, 0],
    offset: 0,
  });
  await expect(sidebar.getByLabel('Alt text')).toBeVisible();
  await expect(sidebar.getByRole('radiogroup', { name: 'Theme' })).toHaveCount(
    0,
  );
  // Its settings show the theme it takes, and lead to the grid's.
  await expect(sidebar.locator('[data-block-theme-inherited]')).toContainText(
    'Default, from the Grid',
  );
  await sidebar.getByRole('button', { name: 'Change it in the Grid' }).click();
  await expect(
    sidebar.getByRole('radiogroup', { name: 'Theme' }),
  ).toBeVisible();
});

test('gives a paragraph settings with its Theme', async ({ page }) => {
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p('A paragraph')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  const sidebar = sidebarOf(page);

  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0],
    offset: 0,
  });
  await expect(
    sidebar.locator('[data-block-settings-header] h2'),
  ).not.toBeEmpty();
  const theme = sidebar.getByRole('radiogroup', { name: 'Theme' });
  await theme.getByRole('radio', { name: 'Grey' }).click({ force: true });
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.theme)
    .toBe('grey');

  // Back to the default: the block stores no theme.
  await sidebar.getByRole('button', { name: 'Reset to default' }).click();
  await expect
    .poll(async () => getBlock(page, editorHandle, 1))
    .not.toHaveProperty('theme');

  // Choosing the default theme does the same.
  await theme.getByRole('radio', { name: 'Grey' }).click({ force: true });
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.theme)
    .toBe('grey');
  await theme.getByRole('radio', { name: 'Default' }).click({ force: true });
  await expect
    .poll(async () => getBlock(page, editorHandle, 1))
    .not.toHaveProperty('theme');
});

test('shows the whole theme preview at the end of the sidebar', async ({
  page,
}) => {
  // An image's settings are longer than this sidebar.
  await page.setViewportSize({ width: 1280, height: 500 });
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [image('top-image')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  const sidebar = sidebarOf(page);

  await selectPlateEditorPoint(page, editorHandle, {
    path: [1, 0],
    offset: 0,
  });
  const swatch = sidebar.locator('[data-block-theme-swatch="grey"]');
  await expect(swatch).toBeVisible();
  await sidebar.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const scrollHeight = () =>
    sidebar.evaluate((element) => element.scrollHeight);
  const before = await scrollHeight();

  await swatch.hover();
  await expect(
    page.locator('[data-block-theme-preview="grey"]'),
  ).toBeInViewport({ ratio: 1 });
  // It doesn't make the sidebar scroll further.
  expect(await scrollHeight()).toBe(before);
});

test('sets the theme of a paragraph from the toolbar', async ({ page }) => {
  const text = 'A paragraph to color';
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p(text)],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  await selectPlateEditorText(
    page,
    editorHandle,
    {
      anchor: { path: [1, 0], offset: 0 },
      focus: { path: [1, 0], offset: text.length },
    },
    text,
  );
  const toolbar = page.getByLabel('Editor toolbar');
  await expect(toolbar).toBeVisible();
  // The button shows the current theme, and opens a short list of them.
  await toolbar.getByLabel('Theme: Default').click();
  const menu = page.getByRole('menu');
  await menu.getByRole('menuitemradio', { name: 'Grey' }).click();
  await expect(menu).toBeHidden();
  await expect
    .poll(async () => (await getBlock(page, editorHandle, 1))?.theme)
    .toBe('grey');
  await expect(
    page.locator('.slate-editor .slate-p', { hasText: text }),
  ).toHaveAttribute('data-surface', 'block');
  await expect(toolbar.getByLabel('Theme: Grey')).toBeVisible();

  // The default removes it, with the text still selected.
  await toolbar.getByLabel('Theme: Grey').click();
  await expect(menu.getByRole('menuitemradio', { name: 'Grey' })).toBeChecked();
  await menu.getByRole('menuitemradio', { name: 'Default' }).click();
  await expect
    .poll(async () => getBlock(page, editorHandle, 1))
    .not.toHaveProperty('theme');
  await expect(toolbar.getByLabel('Theme: Default')).toBeVisible();
});

test('sets the theme of several paragraphs from the toolbar', async ({
  page,
}) => {
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p('First'), p('Second', { theme: 'grey' }), p('Third'), p('Last')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  await selectPlateEditorText(
    page,
    editorHandle,
    {
      anchor: { path: [1, 0], offset: 0 },
      focus: { path: [3, 0], offset: 'Third'.length },
    },
    'First\nSecond\nThird',
  );
  const toolbar = page.getByLabel('Editor toolbar');
  await toolbar.getByLabel('Theme: Mixed').click();
  await page.getByRole('menuitemradio', { name: 'Grey' }).click();
  for (const index of [1, 2, 3]) {
    await expect
      .poll(async () => (await getBlock(page, editorHandle, index))?.theme)
      .toBe('grey');
  }
  expect(await getBlock(page, editorHandle, 4)).not.toHaveProperty('theme');
});

// The room at the top and the bottom of each top-level block, by its text.
const roomOf = (page: Page) =>
  page.locator('.slate-editor').evaluate((editor) =>
    Object.fromEntries(
      Array.from(editor.children, (block) => {
        const { paddingTop, paddingBottom } = getComputedStyle(block);
        return [
          (block as HTMLElement).innerText.trim(),
          [parseFloat(paddingTop), parseFloat(paddingBottom)],
        ];
      }),
    ),
  );

test('gives a change of theme more room, in the editor and the published view', async ({
  page,
}) => {
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      p('Plain'),
      p('Next plain'),
      p('Grey one', { theme: 'grey' }),
      p('Grey two', { theme: 'grey' }),
      p('Grey three', { theme: 'grey' }),
      p('Plain again'),
      p('Last'),
    ],
  });
  await openInView(page, pageId);
  const room = await roomOf(page);
  const gap = room.Plain[1];
  const change = 80;
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(change);
  const expected = {
    Plain: [0, gap],
    'Next plain': [0, change],
    // Neighbours with the same theme keep their usual gap.
    'Grey one': [change, gap],
    'Grey two': [0, gap],
    'Grey three': [0, change],
    'Plain again': [change, gap],
    Last: [0, gap],
  };
  expect(room).toMatchObject(expected);

  await page.setViewportSize({ width: 375, height: 720 });
  expect((await roomOf(page))['Grey one'][0]).toBe(60);
  await page.setViewportSize({ width: 1280, height: 720 });

  await openInEditor(page, pageId);
  await expect.poll(() => roomOf(page)).toMatchObject(expected);

  // Changing the theme of a block updates its neighbours.
  const editorHandle = await getEditorHandle(page);
  await selectPlateEditorPoint(page, editorHandle, {
    path: [4, 0],
    offset: 0,
  });
  await sidebarOf(page)
    .getByRole('radiogroup', { name: 'Theme' })
    .getByRole('radio', { name: 'Default' })
    .click({ force: true });
  await expect
    .poll(() => roomOf(page))
    .toMatchObject({
      'Grey one': [change, change],
      'Grey two': [change, change],
      'Grey three': [change, change],
    });

  // So does removing a block.
  await page.evaluate(
    (editor) => (editor as any).tf.removeNodes({ at: [4] }),
    editorHandle,
  );
  await expect
    .poll(() => roomOf(page))
    .toMatchObject({
      'Grey one': [change, gap],
      'Grey three': [0, change],
    });
});
