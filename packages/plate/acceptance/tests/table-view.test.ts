import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { contractViolations } from '../../../tooling/playwright/contract';
import {
  measureOwnedStyles,
  removeBaseLayer,
  SIMPLE_RESET,
} from '../../../tooling/playwright/resets';
import {
  createNativeBlocksPage,
  openInView,
  setSiteLanguage,
} from '../fixtures/pages';
import {
  boxOf,
  cell,
  cellAt,
  cellTexts,
  frameOf,
  row,
  scrollerOf,
  table,
  tableAt,
} from '../fixtures/tables';

// Sorting and filtering a table in the published view.

const HEADER = ['Name', 'Amount', 'Due'];
const BODY = [
  ['Printer', '1.200,50 €', '31.07.2026'],
  ['Desk', '180 €', '01.02.2026'],
  ['Monitor', '420 €', ''],
  ['Cable', '9,90 €', '15.12.2025'],
  ['Chair', '95 €', '02.02.2026'],
  ['Monitor arm', '70 €', '03.03.2026'],
];
const FOOTER = {
  type: 'tr',
  footer: true,
  children: [
    cell('td', 'Total'),
    cell('td', '1.975,40 €', { calc: 'sum' }),
    cell('td', '5', { calc: 'count' }),
  ],
};

test('a table is sorted and filtered, and the footer row follows', async ({
  page,
}) => {
  test.setTimeout(30_000);
  await login(page);
  // The numbers of this table are German.
  await setSiteLanguage(page, 'de');
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      table([
        row('th', HEADER),
        ...BODY.map((texts) => row('td', texts)),
        FOOTER,
      ]),
    ],
  });
  await openInView(page, pageId);

  const view = tableAt(page);
  const column = async (index: number) =>
    (await cellTexts(view)).slice(1, -1).map((texts) => texts[index]);
  const stored = BODY.map(([name]) => name);
  const sortBy = (name: string) =>
    view.getByRole('button', { name: `Sort by ${name}` });

  // Numbers sort as numbers, and the footer row stays last. The first click
  // waits for the page to hydrate.
  await expect(async () => {
    await sortBy('Amount').click();
    await expect(cellAt(view, 0, 1)).toHaveAttribute('aria-sort', 'ascending', {
      timeout: 500,
    });
  }).toPass();
  expect(await column(0)).toEqual([
    'Cable',
    'Monitor arm',
    'Chair',
    'Desk',
    'Monitor',
    'Printer',
  ]);
  expect((await cellTexts(view)).at(-1)![0]).toBe('Total');

  // Dates sort as dates, empty cells last in both directions.
  await sortBy('Due').click();
  expect((await column(0)).at(0)).toBe('Cable');
  expect((await column(0)).at(-1)).toBe('Monitor');
  await sortBy('Due').click();
  await expect(cellAt(view, 0, 2)).toHaveAttribute('aria-sort', 'descending');
  expect((await column(0)).at(0)).toBe('Printer');
  expect((await column(0)).at(-1)).toBe('Monitor');

  // The third click restores the stored order, with the keyboard too.
  await sortBy('Due').focus();
  await page.keyboard.press('Enter');
  await expect(cellAt(view, 0, 2)).toHaveAttribute('aria-sort', 'none');
  await expect(sortBy('Due')).toBeFocused();
  expect(await column(0)).toEqual(stored);

  // Every word must match, in any cell of the row.
  const filter = page.getByRole('searchbox', { name: 'Filter table' });
  await filter.fill('monitor');
  await expect(page.getByText('2 of 6 rows')).toBeVisible();
  expect(await column(0)).toEqual(['Monitor', 'Monitor arm']);
  expect((await cellTexts(view)).at(-1)).toEqual(['Total', '490 €', '1']);
  await filter.fill('monitor 2026');
  await expect(page.getByText('1 of 6 rows')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filter' }).click();
  expect(await column(0)).toEqual(stored);
  expect((await cellTexts(view)).at(-1)).toEqual(['Total', '1.975,40 €', '5']);

  expect(await contractViolations(page)).toEqual({});
});

test('a table of English content sorts and calculates English numbers', async ({
  page,
}) => {
  test.setTimeout(30_000);
  await login(page);
  const body = [
    ['Printer', '1,200.50'],
    ['Desk', '180'],
    ['Monitor', '2.5'],
    ['Cable', '9.90'],
    ['Chair', '95'],
    ['Lamp', '1,075.10'],
  ];
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      table([
        row('th', ['Name', 'Amount']),
        ...body.map((texts) => row('td', texts)),
        {
          type: 'tr',
          footer: true,
          children: [
            cell('td', 'Total'),
            cell('td', '2,563.00', { calc: 'sum' }),
          ],
        },
      ]),
    ],
  });
  await openInView(page, pageId);

  const view = tableAt(page);
  const names = async () =>
    (await cellTexts(view)).slice(1, -1).map((texts) => texts[0]);

  // "1,200.50" is a number, the largest. The first click waits for the page
  // to hydrate.
  await expect(async () => {
    await view.getByRole('button', { name: 'Sort by Amount' }).click();
    await expect(cellAt(view, 0, 1)).toHaveAttribute('aria-sort', 'ascending', {
      timeout: 500,
    });
  }).toPass();
  expect(await names()).toEqual([
    'Monitor',
    'Cable',
    'Chair',
    'Desk',
    'Lamp',
    'Printer',
  ]);

  // The result over the rows that match is written in English notation.
  await page.getByRole('searchbox', { name: 'Filter table' }).fill('r');
  await expect(page.getByText('3 of 6 rows')).toBeVisible();
  expect(await names()).toEqual(['Monitor', 'Chair', 'Printer']);
  expect((await cellTexts(view)).at(-1)).toEqual(['Total', '1,298.00']);
});

test('a printed table is as wide as the page', async ({ page }) => {
  await login(page);
  const texts = Array.from({ length: 12 }, (_, index) => `Column ${index}`);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      table([row('th', texts), row('td', texts)], {
        colSizes: texts.map(() => 200),
        tableWidth: 2400,
      }),
    ],
  });
  await openInView(page, pageId);
  const overflow = () =>
    scrollerOf(tableAt(page)).evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
  expect(await overflow()).toBeGreaterThan(500);

  await page.emulateMedia({ media: 'print' });
  await expect.poll(overflow).toBeLessThan(500);
  const frame = await boxOf(frameOf(tableAt(page)));
  const wrapper = await boxOf(tableAt(page).locator('..'));
  expect(Math.round(wrapper.right - frame.right)).toBe(0);
});

test('the controls render the same under any public theme reset', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      table([row('th', HEADER), ...BODY.map((texts) => row('td', texts))]),
    ],
  });
  await openInView(page, pageId);

  const box = [
    'display',
    'width',
    'height',
    'padding',
    'margin',
    'border-top-width',
    'border-radius',
    'background-color',
  ];
  const owned = {
    '.block-table__sort': [...box, 'position', 'color', 'cursor'],
    '.block-table__filter-input': [...box.slice(3), 'box-sizing', 'color'],
    '.block-table__filter': ['display', 'margin', 'gap'],
  };
  const withPreflight = await measureOwnedStyles(page, owned);
  for (const [selector, styles] of Object.entries(withPreflight)) {
    expect(styles, `${selector} renders`).not.toBeNull();
  }
  expect(await removeBaseLayer(page)).toBeGreaterThan(0);
  expect(await measureOwnedStyles(page, owned)).toEqual(withPreflight);
  await page.addStyleTag({ content: SIMPLE_RESET });
  expect(await measureOwnedStyles(page, owned)).toEqual(withPreflight);
});
