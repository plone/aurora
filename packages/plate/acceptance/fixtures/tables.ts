import { expect, type Locator, type Page } from '@playwright/test';
import { getEditorHandle } from '@platejs/playwright';

import { selectPlateEditorPoint } from '../../../tooling/playwright/plate';
import { getValue, nodeText, type EditorNode } from './editor';

/** Wide enough for the editor to have room for every width step. */
export const WIDE_VIEWPORT = { width: 2600, height: 1000 };

export const paragraph = (text: string): EditorNode => ({
  type: 'p',
  children: [{ text }],
});

export const cell = (type: string, text: string, props = {}): EditorNode => ({
  type,
  children: [paragraph(text)],
  ...props,
});

export const row = (type: string, texts: string[], props = {}): EditorNode => ({
  type: 'tr',
  children: texts.map((text) => cell(type, text)),
  ...props,
});

export const table = (rows: EditorNode[], props = {}): EditorNode => ({
  type: 'table',
  children: rows,
  ...props,
});

/** A table with a header row and two body rows of `columns` columns. */
export const numberedTable = (columns: number, props = {}) =>
  table(
    ['th', 'td', 'td'].map((type, r) =>
      row(
        type,
        Array.from({ length: columns }, (_, c) => `${r}/${c}`),
      ),
    ),
    props,
  );

/** Table `index` of the page, in the view and in the editor. */
export const tableAt = (page: Page, index = 0) =>
  page.locator('[data-slate-editor] table').nth(index);

/** Cell `col` of row `index`, without the editor's gutter cell. */
export const cellAt = (tableLocator: Locator, index: number, col: number) =>
  tableLocator
    .locator('tr')
    .nth(index)
    .locator('> .slate-th, > .slate-td')
    .nth(col);

/** The text of every cell, row by row. */
export const cellTexts = (tableLocator: Locator) =>
  tableLocator
    .locator('tr')
    .evaluateAll((rows) =>
      rows.map((item) =>
        [...item.querySelectorAll('.slate-th, .slate-td')].map(
          (element) => element.textContent?.replace(/\uFEFF/g, '').trim() ?? '',
        ),
      ),
    );

export const blockOf = (tableLocator: Locator) =>
  tableLocator.locator('xpath=ancestor::*[contains(@class, "slate-table")][1]');

/** The inner container, whose width is the table's width on the page. */
export const frameOf = (tableLocator: Locator) =>
  tableLocator.locator(
    'xpath=ancestor::*[contains(@class, "block-inner-container")][1]',
  );

export const scrollerOf = (tableLocator: Locator) =>
  tableLocator.locator(
    'xpath=ancestor::*[contains(@class, "block-table__scroll")][1]',
  );

export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element is not visible');
  return { ...box, right: box.x + box.width };
}

export const widthOf = async (locator: Locator) =>
  Math.round((await boxOf(locator)).width);

/** The top-level tables of the editor's value. */
export async function getTables(page: Page) {
  const value = await getValue(page, await getEditorHandle(page));
  return value.filter((node) => node.type === 'table');
}

export const getTable = async (page: Page, index = 0) =>
  (await getTables(page))[index];

/** The cell texts of a table node, row by row. */
export const nodeTexts = (node: EditorNode | undefined) =>
  (node?.children ?? []).map((item) => (item.children ?? []).map(nodeText));

/**
 * Puts the caret in a cell with a click, so the editor has the focus and shows
 * the toolbar of the table, and then at the start or the end of its text.
 * `block` is the top-level index of the table.
 */
export async function caretInCell(
  page: Page,
  [block, index, col]: [number, number, number],
  where: 'start' | 'end' = 'end',
) {
  const editor = await getEditorHandle(page);
  const value = await getValue(page, editor);
  const tableIndex = value
    .slice(0, block)
    .filter((node) => node.type === 'table').length;
  await cellAt(tableAt(page, tableIndex), index, col)
    .locator('.slate-p')
    .first()
    .click();
  const text = nodeText(value[block].children![index].children![col]);
  await selectPlateEditorPoint(page, editor, {
    path: [block, index, col, 0, 0],
    offset: where === 'start' ? 0 : text.length,
  });
}

/** A button of the cell toolbar. */
export const toolbarButton = (page: Page, name: string | RegExp) =>
  page
    .locator('.block-table__toolbar')
    .getByLabel(name, typeof name === 'string' ? { exact: true } : {});

export const widthTrigger = (page: Page) =>
  page
    .locator('.block-table__toolbar')
    .getByRole('button', { name: /^Width: / });

/** Picks an item of a dropdown menu of the cell toolbar. */
export async function chooseFromMenu(
  page: Page,
  trigger: Locator,
  name: string,
) {
  await trigger.click();
  await page.getByRole('menuitemradio', { name, exact: true }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
}

/** The handle of the table's width, right of the frame. */
export const tableHandle = (tableLocator: Locator) =>
  frameOf(tableLocator).getByRole('separator', { name: 'Resize table' });

/** The last column's edge. */
export const lastColumnEdge = (tableLocator: Locator) =>
  frameOf(tableLocator).getByRole('separator', {
    name: 'Resize the last column',
  });

/** The border right of column `col`. */
export const columnBorder = (tableLocator: Locator, col: number) =>
  cellAt(tableLocator, 1, col).getByRole('separator', {
    name: 'Resize column',
  });

/**
 * Drags a width handle by `by` pixels. `beforeRelease` runs with the mouse
 * button still down. Returns the pointer's last `x`.
 */
export async function dragHandle(
  page: Page,
  handle: Locator,
  by: number,
  beforeRelease?: () => Promise<void>,
) {
  await handle.hover();
  const box = await boxOf(handle);
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + Math.min(box.height / 2, 30));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(handle).toHaveAttribute('data-resizing', 'true');
  await page.mouse.move(x + by, y, { steps: 8 });
  await beforeRelease?.();
  await page.mouse.up();
  await expect(handle).not.toHaveAttribute('data-resizing', 'true');
  return x + by;
}

/** Whether the page itself scrolls sideways. */
export const pageOverflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
