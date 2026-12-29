import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import type { EditorNode } from '../fixtures/editor';
import {
  createNativeBlocksPage,
  getStoredValue,
  openInEditor,
  openInView,
  savePage,
} from '../fixtures/pages';
import {
  blockOf,
  boxOf,
  caretInCell,
  cellAt,
  chooseFromMenu,
  columnBorder,
  dragHandle,
  frameOf,
  getTable,
  lastColumnEdge,
  numberedTable,
  pageOverflow,
  paragraph,
  scrollerOf,
  tableAt,
  tableHandle,
  toolbarButton,
  WIDE_VIEWPORT,
  widthOf,
  widthTrigger,
} from '../fixtures/tables';

// The widths of the theme in pixels (`--default-container-width` and
// `--layout-container-width` of Agave), and the table's own step.
const TEXT = 940;
const MEDIUM = 1040;
const WIDE = 1200;

/** The margin right of a table's frame. */
const EDITOR_MARGIN = 32;
const VIEW_MARGIN = 10;

test.describe.configure({ timeout: 30_000 });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(WIDE_VIEWPORT);
  await login(page);
});

/** The title block is block 0, the first table block 1. */
const openWith = async (page: Page, ...extra: EditorNode[]) => {
  const pageId = await createNativeBlocksPage(page, [], { extra });
  await openInEditor(page, pageId);
  return pageId;
};

const label = (page: Page) => page.locator('.block-table__resize-label');

/** The room the theme leaves on both sides of the page, inside the block. */
const gutterOf = (tableLocator: Locator) =>
  blockOf(tableLocator).evaluate((element) =>
    parseFloat(getComputedStyle(element).paddingLeft),
  );

const storedWidth = async (page: Page) => {
  const { blockWidth, colSizes, tableWidth } = await getTable(page);
  return { blockWidth, colSizes, tableWidth };
};

test('the width menu sets a step, which starts at the text column', async ({
  page,
}) => {
  const pageId = await openWith(page, numberedTable(4));
  const frame = frameOf(tableAt(page));
  const { x: textColumn } = await boxOf(frame);
  expect(await widthOf(frame)).toBe(TEXT);

  await caretInCell(page, [1, 1, 1]);
  await widthTrigger(page).click();
  await expect(page.getByRole('menuitemradio')).toHaveText([
    'Text width',
    'Medium',
    'Wide',
    'Full width',
  ]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  for (const [name, step, width] of [
    ['Medium', 'medium', MEDIUM],
    ['Wide', 'layout', WIDE],
  ] as const) {
    await chooseFromMenu(page, widthTrigger(page), name);
    await expect(widthTrigger(page)).toHaveAccessibleName(`Width: ${name}`);
    expect((await storedWidth(page)).blockWidth).toBe(step);
    await expect.poll(() => widthOf(frame)).toBe(width);
    expect((await boxOf(frame)).x).toBeCloseTo(textColumn, 0);
  }

  await chooseFromMenu(page, widthTrigger(page), 'Full width');
  const block = await boxOf(blockOf(tableAt(page)));
  await expect
    .poll(async () => Math.round(block.right - (await boxOf(frame)).right))
    .toBe(EDITOR_MARGIN);
  expect((await boxOf(frame)).x).toBeCloseTo(textColumn, 0);

  await savePage(page);
  await openInView(page, pageId);
  const viewFrame = await boxOf(frameOf(tableAt(page)));
  const title = await boxOf(
    page.locator('.slate-title .block-inner-container'),
  );
  expect(viewFrame.x).toBeCloseTo(title.x, 0);
  expect(
    Math.round((await boxOf(blockOf(tableAt(page)))).right - viewFrame.right),
  ).toBe((await gutterOf(tableAt(page))) + VIEW_MARGIN);
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
});

test('the handle of the table sets a custom width, or the step it ends on', async ({
  page,
}) => {
  const pageId = await openWith(page, numberedTable(4));
  const editorTable = tableAt(page);
  const frame = frameOf(editorTable);

  const pointerX = await dragHandle(
    page,
    tableHandle(editorTable),
    160,
    async () => {
      await expect(label(page)).toHaveText('1100px');
      await expect.poll(() => widthOf(frame)).toBe(1100);
    },
  );
  await expect(label(page)).toHaveCount(0);
  const handle = await boxOf(tableHandle(editorTable));
  expect(Math.abs(handle.x + handle.width / 2 - pointerX)).toBeLessThan(3);
  await expect
    .poll(() => storedWidth(page))
    .toEqual({
      blockWidth: 'default',
      colSizes: [275, 275, 275, 275],
      tableWidth: 1100,
    });
  await caretInCell(page, [1, 1, 1]);
  await expect(widthTrigger(page)).toHaveAccessibleName('Width: 1100px');

  await savePage(page);
  await openInView(page, pageId);
  expect(await widthOf(tableAt(page))).toBe(1100);

  // Four pixels short of a step.
  await openInEditor(page, pageId);
  await dragHandle(page, tableHandle(tableAt(page)), -56, async () => {
    await expect(label(page)).toHaveText(`Medium (${MEDIUM}px)`);
  });
  await expect
    .poll(() => storedWidth(page))
    .toEqual({
      blockWidth: 'medium',
      colSizes: [260, 260, 260, 260],
      tableWidth: undefined,
    });

  // One undo step
  await caretInCell(page, [1, 1, 1]);
  await page.keyboard.press('ControlOrMeta+z');
  await expect
    .poll(async () => (await storedWidth(page)).tableWidth)
    .toBe(1100);

  // A step from the menu removes the custom width.
  await chooseFromMenu(page, widthTrigger(page), 'Text width');
  await expect
    .poll(() => storedWidth(page))
    .toEqual({
      blockWidth: 'default',
      colSizes: [235, 235, 235, 235],
      tableWidth: undefined,
    });
});

test('a border between two columns shares their width', async ({ page }) => {
  await openWith(page, numberedTable(4));
  const editorTable = tableAt(page);

  // The grip of the row under the pointer shows on hover, but not while a
  // border is dragged.
  const rowGrip = cellAt(editorTable, 1, 0)
    .locator('xpath=..')
    .getByRole('button', { name: 'Drag to move the row' });
  await cellAt(editorTable, 1, 1).hover();
  await expect(rowGrip).toHaveCSS('opacity', '1');
  await dragHandle(page, columnBorder(editorTable, 0), 60, async () => {
    await expect(label(page)).toHaveText('295px | 175px');
    await expect(rowGrip).toHaveCSS('opacity', '0');
  });
  await cellAt(editorTable, 1, 1).hover();
  await expect(rowGrip).toHaveCSS('opacity', '1');
  await expect
    .poll(() => storedWidth(page))
    .toEqual({
      blockWidth: 'default',
      colSizes: [295, 175, 235, 235],
      tableWidth: undefined,
    });
  expect(await widthOf(frameOf(editorTable))).toBe(TEXT);

  // The neighbor stops at its minimum, then the table grows.
  await dragHandle(page, columnBorder(editorTable, 0), 100);
  await expect
    .poll(() => storedWidth(page))
    .toEqual({
      blockWidth: 'default',
      colSizes: [395, 120, 235, 235],
      tableWidth: 985,
    });
});

test('the edge of the last column resizes that column', async ({ page }) => {
  await openWith(page, numberedTable(4));
  const editorTable = tableAt(page);
  const edge = lastColumnEdge(editorTable);

  await dragHandle(page, edge, 50, async () => {
    await expect(label(page)).toHaveText('285px · Table 990px');
  });
  await expect
    .poll(() => storedWidth(page))
    .toEqual({
      blockWidth: 'default',
      colSizes: [235, 235, 235, 285],
      tableWidth: 990,
    });

  // The arrow keys move a handle too.
  await edge.focus();
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(async () => (await storedWidth(page)).tableWidth)
    .toBe(1000);
});

test('a table held past the room keeps growing, and scrolls in its frame', async ({
  page,
}) => {
  const pageId = await openWith(page, numberedTable(3));
  const editorTable = tableAt(page);
  const { right } = await boxOf(blockOf(editorTable));
  const edge = await boxOf(frameOf(editorTable));
  const room = right - EDITOR_MARGIN - edge.x;
  const shown = async () =>
    Number.parseInt((await label(page).textContent()) ?? '', 10);

  await dragHandle(
    page,
    tableHandle(editorTable),
    Math.round(right - EDITOR_MARGIN - edge.right + 40),
    async () => {
      await expect(label(page)).toHaveText(/››$/);
      await expect.poll(shown).toBeGreaterThan(room + 300);
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    },
  );
  const { tableWidth } = await storedWidth(page);
  expect(tableWidth).toBeGreaterThan(room + 300);
  await savePage(page);

  // In the view the frame takes the area left of the text column, and the
  // table starts at the text column until it's scrolled.
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openInView(page, pageId);
  const view = tableAt(page);
  const block = await boxOf(blockOf(view));
  const frame = await boxOf(frameOf(view));
  const title = await boxOf(
    page.locator('.slate-title .block-inner-container'),
  );
  const gutter = await gutterOf(view);
  expect(Math.round(frame.x - block.x)).toBe(gutter + VIEW_MARGIN);
  expect(Math.round(block.right - frame.right)).toBe(gutter + VIEW_MARGIN);
  expect((await boxOf(cellAt(view, 0, 0))).x).toBeCloseTo(title.x, 0);
  await scrollerOf(view).evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect
    .poll(async () => Math.round((await boxOf(view)).right - frame.right))
    .toBe(0);
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
});

test('a table is centered on the page', async ({ page }) => {
  const pageId = await openWith(
    page,
    numberedTable(3, { tableWidth: 1200, colSizes: [400, 400, 400] }),
  );
  const margins = async () => {
    const block = await boxOf(blockOf(tableAt(page)));
    const frame = await boxOf(frameOf(tableAt(page)));
    return [frame.x - block.x, block.right - frame.right];
  };
  const offCenter = async () => {
    const [left, right] = await margins();
    return Math.abs(left - right);
  };
  expect(await offCenter()).toBeGreaterThan(100);

  await caretInCell(page, [1, 1, 1]);
  const toggle = toolbarButton(page, 'Center table');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect((await getTable(page)).tableAlign).toBe('center');
  await expect.poll(offCenter).toBeLessThanOrEqual(2);

  // The left edge stays while the width is dragged, then it's centered again.
  const { x } = await boxOf(frameOf(tableAt(page)));
  await dragHandle(page, tableHandle(tableAt(page)), 100, async () => {
    await expect(label(page)).toHaveText('1300px');
    expect((await boxOf(frameOf(tableAt(page)))).x).toBeCloseTo(x, 0);
  });
  await expect
    .poll(async () => Math.round(x - (await boxOf(frameOf(tableAt(page)))).x))
    .toBe(50);

  await savePage(page);
  await openInView(page, pageId);
  expect(await widthOf(tableAt(page))).toBe(1300);
  expect(await offCenter()).toBeLessThanOrEqual(2);
});

test('inserted and deleted columns keep a custom width in step', async ({
  page,
}) => {
  await openWith(
    page,
    numberedTable(4, { tableWidth: 1200, colSizes: [300, 300, 300, 300] }),
  );
  await caretInCell(page, [1, 1, 1]);
  await toolbarButton(page, 'Insert column after').click();
  await expect
    .poll(() => storedWidth(page))
    .toMatchObject({ colSizes: [240, 240, 240, 240, 240], tableWidth: 1200 });
  await toolbarButton(page, 'Delete column').click();
  await expect
    .poll(() => storedWidth(page))
    .toMatchObject({ colSizes: [240, 240, 240, 240], tableWidth: 960 });
});

test('a table in a column fills it and has no width of its own', async ({
  page,
}) => {
  await openWith(page, {
    type: 'column_group',
    children: [
      { type: 'column', width: '50%', children: [numberedTable(2)] },
      { type: 'column', width: '50%', children: [paragraph('Right')] },
    ],
  });
  const nested = tableAt(page);
  expect(await widthOf(nested)).toBe(await widthOf(blockOf(nested)));
  await expect(
    nested.page().getByRole('separator', { name: 'Resize table' }),
  ).toHaveCount(0);

  await cellAt(nested, 1, 0).locator('.slate-p').click();
  await expect(widthTrigger(page)).toBeDisabled();
  await expect(toolbarButton(page, 'Center table')).toBeDisabled();
});

test('a small screen has no handles, and the table fits it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const pageId = await openWith(
    page,
    numberedTable(3, { tableWidth: 1500, colSizes: [500, 500, 500] }),
  );
  await expect(tableHandle(tableAt(page))).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 800 });
  await openInView(page, pageId);
  expect((await boxOf(frameOf(tableAt(page)))).right).toBeLessThanOrEqual(390);
  expect(await widthOf(tableAt(page))).toBe(1500);
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
});

test('a stored width survives an unedited save', async ({ page }) => {
  const pageId = await openWith(
    page,
    numberedTable(3, {
      blockWidth: 'medium',
      colSizes: [400, 400, 300],
      tableAlign: 'center',
      tableWidth: 1100,
    }),
  );
  await savePage(page);
  const stored = await getStoredValue(page, pageId);
  expect(stored.find((node) => node.type === 'table')).toMatchObject({
    blockWidth: 'medium',
    colSizes: [400, 400, 300],
    tableAlign: 'center',
    tableWidth: 1100,
  });
});
