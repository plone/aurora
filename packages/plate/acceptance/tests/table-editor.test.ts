import type { Locator, Page } from '@playwright/test';
import { getEditorHandle } from '@platejs/playwright';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { getValue, pasteData, type EditorNode } from '../fixtures/editor';
import {
  createNativeBlocksPage,
  getStoredValue,
  openInEditor,
  openInView,
  savePage,
  setSiteLanguage,
} from '../fixtures/pages';
import {
  caretInCell,
  cell,
  cellAt,
  cellTexts,
  chooseFromMenu,
  getTable,
  nodeTexts,
  numberedTable,
  paragraph,
  row,
  table,
  tableAt,
  toolbarButton,
} from '../fixtures/tables';

test.describe.configure({ timeout: 30_000 });

/** The title block is block 0, the first table block 1. */
const openWith = async (page: Page, ...extra: EditorNode[]) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], { extra });
  await openInEditor(page, pageId);
  return pageId;
};

const names = (props = {}) =>
  table(
    [
      row('th', ['Name', 'Hours', 'Due']),
      row('td', ['Alpha', '1,5', '01.02.2026']),
      row('td', ['Beta', '2', '15.01.2026']),
      row('td', ['Gamma', 'open', '31.12.2025']),
    ],
    { colSizes: [400, 240, 300], ...props },
  );

const firstColumn = async (page: Page) =>
  nodeTexts(await getTable(page)).map((texts) => texts[0]);

const firstRow = async (page: Page) => nodeTexts(await getTable(page))[0];

test.describe('the keys in a table', () => {
  test('Tab and Shift+Tab move between the cells, and Tab in the last one adds a row', async ({
    page,
  }) => {
    await openWith(page, numberedTable(2));
    await caretInCell(page, [1, 1, 0]);
    await page.keyboard.press('Tab');
    await page.keyboard.type('a');
    await page.keyboard.press('Tab');
    await page.keyboard.type('b');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.type('c');
    await expect
      .poll(async () => nodeTexts(await getTable(page)))
      .toEqual([
        ['0/0', '0/1'],
        ['1/0', '1/1ac'],
        ['2/0b', '2/1'],
      ]);

    await caretInCell(page, [1, 2, 1]);
    await page.keyboard.press('Tab');
    await expect.poll(() => firstColumn(page)).toHaveLength(4);
  });

  test('Backspace and Delete at the edge of a cell keep the cells apart', async ({
    page,
  }) => {
    await openWith(page, numberedTable(3));
    const before = nodeTexts(await getTable(page));
    await caretInCell(page, [1, 1, 1], 'start');
    await page.keyboard.press('Backspace');
    expect(nodeTexts(await getTable(page))).toEqual(before);
    await caretInCell(page, [1, 1, 1], 'end');
    await page.keyboard.press('Delete');
    expect(nodeTexts(await getTable(page))).toEqual(before);
  });
});

test.describe('the rows and columns of a table', () => {
  test('the header row is switched on and off, and inserted rows are body rows', async ({
    page,
  }) => {
    await openWith(page, numberedTable(2));
    const types = async () =>
      (await getTable(page)).children!.map((item) => item.children![0].type);
    await caretInCell(page, [1, 1, 0]);
    await expect(toolbarButton(page, 'Header row')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await toolbarButton(page, 'Insert row before').click();
    await expect.poll(types).toEqual(['th', 'td', 'td', 'td']);
    await toolbarButton(page, 'Header row').click();
    await expect.poll(types).toEqual(['td', 'td', 'td', 'td']);
    await toolbarButton(page, 'Header row').click();
    await expect.poll(types).toEqual(['th', 'td', 'td', 'td']);
  });

  test('buttons move a row and a column, with its width', async ({ page }) => {
    await openWith(page, names());
    await caretInCell(page, [1, 1, 0]);
    await expect(toolbarButton(page, 'Move row up')).toBeDisabled();
    await expect(toolbarButton(page, 'Move column left')).toBeDisabled();

    await toolbarButton(page, 'Move row down').click();
    await expect
      .poll(() => firstColumn(page))
      .toEqual(['Name', 'Beta', 'Alpha', 'Gamma']);
    // The caret moves along.
    await toolbarButton(page, 'Move row down').click();
    await expect
      .poll(() => firstColumn(page))
      .toEqual(['Name', 'Beta', 'Gamma', 'Alpha']);
    await expect(toolbarButton(page, 'Move row down')).toBeDisabled();

    await toolbarButton(page, 'Move column right').click();
    await expect.poll(() => firstRow(page)).toEqual(['Hours', 'Name', 'Due']);
    expect((await getTable(page)).colSizes).toEqual([240, 400, 300]);
  });

  test('a row is dragged by its grip, and the order is saved', async ({
    page,
  }) => {
    const pageId = await openWith(page, names());
    const editorTable = tableAt(page);
    const grips = editorTable.getByRole('button', {
      name: 'Drag to move the row',
    });
    // The header row has none.
    await expect(grips).toHaveCount(3);
    const dragRow = async (from: number, to: Locator) => {
      await editorTable.locator('tr').nth(from).hover();
      await grips.nth(from - 1).dragTo(to, {
        sourcePosition: { x: 3, y: 5 },
        targetPosition: { x: 60, y: 10 },
      });
    };

    await dragRow(3, editorTable.locator('tr').nth(1));
    await expect
      .poll(() => firstColumn(page))
      .toEqual(['Name', 'Gamma', 'Alpha', 'Beta']);

    // The caret is in the moved row, so undo reaches the editor.
    await page.keyboard.press('ControlOrMeta+z');
    await expect
      .poll(() => firstColumn(page))
      .toEqual(['Name', 'Alpha', 'Beta', 'Gamma']);

    // Nothing lands above the header row.
    await dragRow(2, editorTable.locator('tr').nth(0));
    const order = ['Name', 'Beta', 'Alpha', 'Gamma'];
    await expect.poll(() => firstColumn(page)).toEqual(order);

    await savePage(page);
    await openInView(page, pageId);
    expect((await cellTexts(tableAt(page))).map(([name]) => name)).toEqual(
      order,
    );
  });

  test('a column is dragged by its grip, with its width', async ({ page }) => {
    await openWith(page, names());
    const editorTable = tableAt(page);
    const source = cellAt(editorTable, 0, 2);
    await source.hover();
    // The grip sits on the top edge of the cell, in its middle.
    const grip = source.getByRole('button', {
      name: 'Drag to move the column',
    });
    const gripBox = (await grip.boundingBox())!;
    const cellBox = (await source.boundingBox())!;
    expect(gripBox.width).toBe(29);
    expect(gripBox.height).toBe(12);
    expect(gripBox.y + gripBox.height).toBeCloseTo(cellBox.y, 0);
    expect(gripBox.x + gripBox.width / 2).toBeCloseTo(
      cellBox.x + cellBox.width / 2,
      0,
    );
    await source
      .getByRole('button', { name: 'Drag to move the column' })
      .dragTo(cellAt(editorTable, 0, 0), {
        sourcePosition: { x: 3, y: 3 },
        targetPosition: { x: 4, y: 10 },
      });
    await expect.poll(() => firstRow(page)).toEqual(['Due', 'Name', 'Hours']);
    expect((await getTable(page)).colSizes).toEqual([300, 400, 240]);
  });

  test('a row is dragged with the keyboard', async ({ page }) => {
    await openWith(page, names());
    await tableAt(page)
      .getByRole('button', { name: 'Drag to move the row' })
      .first()
      .focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect
      .poll(() => firstColumn(page))
      .not.toEqual(['Name', 'Alpha', 'Beta', 'Gamma']);
    const order = await firstColumn(page);
    expect(order[0]).toBe('Name');
    expect([...order].sort()).toEqual(['Alpha', 'Beta', 'Gamma', 'Name']);
  });

  test('the columns of a table with merged cells cannot be moved', async ({
    page,
  }) => {
    await openWith(
      page,
      table([
        row('th', ['a', 'b']),
        { type: 'tr', children: [cell('td', 'both', { colSpan: 2 })] },
        row('td', ['c', 'd']),
      ]),
    );
    await expect(
      tableAt(page).getByRole('button', { name: 'Drag to move the column' }),
    ).toHaveCount(0);
    await caretInCell(page, [1, 2, 0]);
    await expect(toolbarButton(page, 'Move column right')).toBeDisabled();
  });
});

test.describe('the footer row', () => {
  test('calculates its columns while editing, and is saved', async ({
    page,
  }) => {
    // The numbers of this table are German.
    await setSiteLanguage(page, 'de');
    const pageId = await openWith(page, names());
    const editorTable = tableAt(page);
    const result = cellAt(editorTable, 4, 1);
    const calculate = async (name: string) =>
      chooseFromMenu(page, toolbarButton(page, 'Calculation'), name);

    await caretInCell(page, [1, 1, 1]);
    await expect(toolbarButton(page, 'Calculation')).toHaveCount(0);
    await toolbarButton(page, 'Footer row').click();
    await expect(editorTable.locator('tr')).toHaveCount(5);
    await expect(editorTable.locator('tr').last()).toHaveClass(
      /block-table__footer/,
    );

    await caretInCell(page, [1, 4, 1]);
    await calculate('Maximum');
    await expect(result).toHaveText('2 (1 skipped)');
    await calculate('Count');
    await expect(result).toHaveText('3');
    await calculate('Sum');
    await expect(result).toHaveText('3,5 (1 skipped)');

    // Typed text is replaced by the result, which follows the column.
    await caretInCell(page, [1, 4, 1]);
    await page.keyboard.type('9');
    await expect(result).toHaveText('3,5 (1 skipped)');
    await caretInCell(page, [1, 2, 1]);
    await page.keyboard.type('0');
    await expect(result).toHaveText('21,5 (1 skipped)');

    // The footer row stays last.
    await caretInCell(page, [1, 3, 0]);
    await expect(toolbarButton(page, 'Move row down')).toBeDisabled();

    await savePage(page);
    const stored = (await getStoredValue(page, pageId)) as EditorNode[];
    const footer = stored
      .find((node) => node.type === 'table')!
      .children!.at(-1)!;
    expect(footer.footer).toBe(true);
    expect(footer.children![1].calc).toBe('sum');

    await openInView(page, pageId);
    expect((await cellTexts(tableAt(page))).at(-1)).toEqual([
      '',
      '21,5 (1 skipped)',
      '',
    ]);
  });

  test('calculates in the notation of the content language', async ({
    page,
  }) => {
    // The site, and so the page, is English: "1,5" is no number.
    const pageId = await openWith(
      page,
      table([
        row('th', ['Name', 'Amount']),
        row('td', ['Alpha', '1,200.50']),
        row('td', ['Beta', '2']),
        row('td', ['Gamma', '1,5']),
        {
          type: 'tr',
          footer: true,
          children: [cell('td', 'Total'), cell('td', '', { calc: 'sum' })],
        },
      ]),
    );
    const result = cellAt(tableAt(page), 4, 1);
    await caretInCell(page, [1, 2, 1]);
    await page.keyboard.type('0');
    await expect(result).toHaveText('1,220.50 (1 skipped)');

    await savePage(page);
    await openInView(page, pageId);
    expect((await cellTexts(tableAt(page))).at(-1)).toEqual([
      'Total',
      '1,220.50 (1 skipped)',
    ]);
  });

  test('is removed with the same button', async ({ page }) => {
    await openWith(page, names());
    await caretInCell(page, [1, 1, 0]);
    await toolbarButton(page, 'Footer row').click();
    await expect(tableAt(page).locator('tr')).toHaveCount(5);
    await toolbarButton(page, 'Footer row').click();
    await expect(tableAt(page).locator('tr')).toHaveCount(4);
  });
});

test('a pasted table with many columns gets a wider step', async ({ page }) => {
  await openWith(page, paragraph(''), paragraph('After'));
  const editor = await getEditorHandle(page);
  const html = (columns: number) =>
    `<table><tbody><tr>${'<td>x</td>'.repeat(columns)}</tr></tbody></table>`;
  const widthAfterPasting = async (columns: number) => {
    await page.evaluate((instance: any) => {
      instance.tf.select(instance.api.end([]));
      instance.tf.insertNodes(
        { type: 'p', children: [{ text: '' }] },
        { select: true },
      );
    }, editor);
    await pasteData(page, editor, { 'text/html': html(columns) });
    const value = await getValue(page, editor);
    return value.filter((node) => node.type === 'table').at(-1)?.blockWidth;
  };
  expect(await widthAfterPasting(3)).toBe('default');
  expect(await widthAfterPasting(6)).toBe('medium');
  expect(await widthAfterPasting(8)).toBe('layout');
  expect(await widthAfterPasting(10)).toBe('full');
});
