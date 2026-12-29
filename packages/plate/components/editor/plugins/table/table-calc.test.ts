import { describe, expect, it } from 'vitest';
import { NodeApi, type TElement } from 'platejs';

import type { TranslateFunction } from '../i18n';
import {
  bodyRowRange,
  hasTableCalculation,
  footerRowOver as footerRowOverIn,
  formatCalc as formatCalcIn,
  calcUpdates as calcUpdatesIn,
} from './table-calc';

// The tests below, down to the ones that name a language, are about German
// content.
const formatCalc = (
  kind: Parameters<typeof formatCalcIn>[0],
  values: string[],
  t?: TranslateFunction,
) => formatCalcIn(kind, values, 'de', t);
const footerRowOver = (footer: TElement, bodyRows: TElement[]) =>
  footerRowOverIn(footer, bodyRows, 'de');
const calcUpdates = (table: TElement) => calcUpdatesIn(table, 'de');

const cell = (type: string, text: string, props = {}) =>
  ({
    type,
    children: [{ type: 'p', children: [{ text }] }],
    ...props,
  }) as TElement;
const row = (type: string, texts: string[], props = {}) =>
  ({
    type: 'tr',
    children: texts.map((t) => cell(type, t)),
    ...props,
  }) as TElement;
const table = (rows: TElement[]) =>
  ({ type: 'table', children: rows }) as TElement;

const formatSum = (values: string[]) => formatCalc('sum', values);

describe('formatCalc: sum', () => {
  it('adds German amounts and keeps their format and unit', () => {
    expect(
      formatSum([
        '180.000 €',
        '420.000 €',
        '650.000 €',
        '95.000 €',
        '110.000 €',
      ]),
    ).toBe('1.455.000 €');
  });

  it('keeps decimals', () => {
    expect(formatSum(['1,5', '2,25'])).toBe('3,75');
    expect(formatSum(['12,50 €', '7,50 €'])).toBe('20,00 €');
  });

  it('writes plain numbers plainly', () => {
    expect(formatSum(['120000', '250000', '80000'])).toBe('450000');
  });

  it('skips cells that are not numbers and drops a unit they do not share', () => {
    expect(formatSum(['10 %', 'n/a', '5'])).toBe('15 (1 skipped)');
    expect(formatSum(['10 %', '', '5 %'])).toBe('15 %');
  });

  it('is null without numbers', () => {
    expect(formatSum(['im Plan', ''])).toBeNull();
    expect(formatSum([])).toBeNull();
  });
});

describe('formatCalc', () => {
  const hours = ['6', '0,5', '12', '1', '3,5', '2', '', '8'];
  const amounts = [
    '180.000 €',
    '420.000 €',
    '650.000 €',
    '95.000 €',
    '110.000 €',
  ];

  it('averages with one more decimal than the column', () => {
    expect(formatCalc('average', hours)).toBe('4,71');
    expect(formatCalc('average', amounts)).toBe('291.000,0 €');
    expect(formatCalc('average', ['2', '3'])).toBe('2,5');
  });

  it('gives min and max as the cell text of the extreme value', () => {
    expect(formatCalc('min', hours)).toBe('0,5');
    expect(formatCalc('max', hours)).toBe('12');
    expect(formatCalc('max', amounts)).toBe('650.000 €');
    expect(formatCalc('min', ['n/a', ' 7 €', '9 €'])).toBe('7 € (1 skipped)');
  });

  it('counts the non-empty cells, numbers or not', () => {
    expect(formatCalc('count', hours)).toBe('7');
    expect(formatCalc('count', ['im Plan', '', 'offen'])).toBe('2');
    expect(formatCalc('count', ['', ' '])).toBeNull();
  });

  it('sums', () => {
    expect(formatCalc('sum', hours)).toBe('33,0');
  });

  it('is null without numbers', () => {
    expect(formatCalc('average', ['a', 'b'])).toBeNull();
    expect(formatCalc('min', [])).toBeNull();
  });

  it('says how many non-empty cells were skipped', () => {
    expect(formatCalc('sum', ['6', 'n/a', '2', ''])).toBe('8 (1 skipped)');
    expect(formatCalc('average', ['1', 'x', 'y', '3'])).toBe('2,0 (2 skipped)');
    expect(formatCalc('max', ['1', '?', '3'])).toBe('3 (1 skipped)');
    // Empty cells are not skipped cells; count never skips.
    expect(formatCalc('sum', ['1', '', '2'])).toBe('3');
    expect(formatCalc('count', ['1', 'x', ''])).toBe('2');
  });

  it('translates the note about skipped cells', () => {
    const t: TranslateFunction = (key, options) =>
      `${key}:${options?.count as number}`;
    expect(formatCalc('sum', ['6', 'n/a', '2'], t)).toBe(
      '8 (plate.table.skippedCells:1)',
    );
    expect(formatCalc('sum', ['6', '2'], t)).toBe('8');
  });

  it('takes min and max of a date column as dates', () => {
    const due = ['15.10.2026', '02.10.2026', '30.11.2026', '', '09.10.2026'];
    expect(formatCalc('min', due)).toBe('02.10.2026');
    expect(formatCalc('max', due)).toBe('30.11.2026');
    expect(formatCalc('min', ['15.10.2026', 'offen', '02.10.2026'])).toBe(
      '02.10.2026 (1 skipped)',
    );
    expect(formatCalc('sum', due)).toBeNull();
  });
});

describe('footerRowOver', () => {
  const footer = {
    type: 'tr',
    footer: true,
    id: 'f',
    children: [
      cell('td', 'Summe'),
      cell('td', '33,0', { calc: 'sum' }),
      cell('td', '8', { calc: 'count' }),
    ],
  } as TElement;
  const body = [row('td', ['a', '6', 'offen']), row('td', ['b', '2', ''])];

  it('recomputes the calculated cells over the given rows and keeps ids', () => {
    const over = footerRowOver(footer, body);
    expect(over.id).toBe('f');
    expect(over.children.map((c) => (c as TElement).id)).toEqual(
      footer.children.map((c) => (c as TElement).id),
    );
    const text = (c: TElement) =>
      ((c.children[0] as TElement).children[0] as { text: string }).text;
    expect((over.children as TElement[]).map(text)).toEqual([
      'Summe',
      '8',
      '1',
    ]);
  });

  it('returns the same row when nothing changes', () => {
    const same = footerRowOver(footer, [
      row('td', ['a', '33,0', 'x']),
      ...Array.from({ length: 7 }, (_, i) => row('td', [String(i), '', 'y'])),
    ]);
    expect(same).toBe(footer);
  });
});

describe('bodyRowRange', () => {
  it('leaves out the header and the footer row', () => {
    const t = table([
      row('th', ['a']),
      row('td', ['1']),
      row('td', ['2']),
      row('td', ['Summe'], { footer: true }),
    ]);
    expect(bodyRowRange(t)).toEqual([1, 3]);
  });

  it('takes every row without header and footer', () => {
    expect(bodyRowRange(table([row('td', ['1']), row('td', ['2'])]))).toEqual([
      0, 2,
    ]);
  });
});

describe('calcUpdates', () => {
  const budget = (gesamt: string) =>
    table([
      row('th', ['Arbeitspaket', 'Budget', 'Status']),
      row('td', ['WP1', '180.000 €', 'im Plan']),
      row('td', ['WP2', '420.000 €', 'im Plan']),
      {
        type: 'tr',
        footer: true,
        children: [
          cell('td', 'Gesamt'),
          cell('td', gesamt, { calc: 'sum' }),
          cell('td', ''),
        ],
      } as TElement,
    ]);

  it('reports a sum cell whose text is out of date', () => {
    expect(calcUpdates(budget('0 €'))).toEqual([
      { row: 3, col: 1, text: '600.000 €' },
    ]);
  });

  it('reports nothing when the sum is current', () => {
    expect(calcUpdates(budget('600.000 €'))).toEqual([]);
  });

  it('reports nothing without a footer row', () => {
    const t = budget('0 €');
    delete (t.children[3] as TElement).footer;
    expect(calcUpdates(t)).toEqual([]);
  });

  it('updates every kind of calculated cell', () => {
    const t = table([
      row('th', ['Aufgabe', 'Aufwand (h)', 'Status']),
      row('td', ['a', '6', 'offen']),
      row('td', ['b', '2', '']),
      {
        type: 'tr',
        footer: true,
        children: [
          cell('td', '', { calc: 'count' }),
          cell('td', '', { calc: 'average' }),
          cell('td', 'alt', { calc: 'max' }),
        ],
      } as TElement,
    ]);
    expect(calcUpdates(t)).toEqual([
      { row: 3, col: 0, text: '2' },
      { row: 3, col: 1, text: '4,0' },
      { row: 3, col: 2, text: '' },
    ]);
  });

  it('empties a sum cell of a column without numbers', () => {
    const t = table([
      row('td', ['a', 'x']),
      {
        type: 'tr',
        footer: true,
        children: [cell('td', 'alt', { calc: 'sum' }), cell('td', '')],
      } as TElement,
    ]);
    expect(calcUpdates(t)).toEqual([{ row: 1, col: 0, text: '' }]);
  });
});

describe('formatCalc in English content', () => {
  const en = (
    kind: Parameters<typeof formatCalcIn>[0],
    values: string[],
    t?: TranslateFunction,
  ) => formatCalcIn(kind, values, 'en', t);

  it('adds English amounts and keeps their format and unit', () => {
    expect(en('sum', ['1,234.56', '1,000.44'])).toBe('2,235.00');
    expect(en('sum', ['180,000 €', '420,000 €'])).toBe('600,000 €');
    expect(en('sum', ['12.50 €', '7.50 €'])).toBe('20.00 €');
  });

  it('reads a comma before three digits as thousands', () => {
    expect(en('sum', ['1,200', '1'])).toBe('1,201');
    expect(en('max', ['1,200', '999'])).toBe('1,200');
  });

  it('writes plain numbers plainly', () => {
    expect(en('sum', ['120000', '250000.5'])).toBe('370000.5');
  });

  it('averages with one more decimal than the column', () => {
    expect(en('average', ['2', '3'])).toBe('2.5');
    expect(en('average', ['1,000', '2,001'])).toBe('1,500.5');
  });

  it('skips numbers in German notation', () => {
    expect(en('sum', ['1,5', '2'])).toBe('2 (1 skipped)');
    expect(en('sum', ['1.234,56', '2'])).toBe('2 (1 skipped)');
  });

  it('asks the note about skipped cells in the content language', () => {
    const t: TranslateFunction = (key, options) =>
      `${options?.lng}:${options?.count as number}`;
    expect(en('sum', ['6', 'n/a', '2'], t)).toBe('8 (en:1)');
    expect(formatCalcIn('sum', ['6', 'n/a', '2'], 'de', t)).toBe('8 (de:1)');
  });
});

describe('the content language of calculations', () => {
  it('is English when none is given', () => {
    expect(formatCalcIn('sum', ['1,200', '0.5'])).toBe('1,200.5');
    expect(formatCalcIn('sum', ['6', 'n/a'])).toBe('6 (1 skipped)');
  });

  it('is English for a language that does not exist', () => {
    expect(formatCalcIn('sum', ['1,200', '0.5'], 'not a language')).toBe(
      '1,200.5',
    );
  });

  it('takes a language with a region, however it is written', () => {
    expect(formatCalcIn('sum', ['1.200', '0,5'], 'de-DE')).toBe('1.200,5');
    expect(formatCalcIn('sum', ['1.200', '0,5'], 'pt_BR')).toBe('1.200,5');
  });

  it('reads a space between thousands in every language', () => {
    expect(formatCalcIn('sum', ['1 200', '300'], 'en')).toBe('1,500');
    // The space French puts between thousands depends on the `Intl` data.
    expect(formatCalcIn('sum', ['1 200,5', '300'], 'fr')).toMatch(/^1\s500,5$/);
  });

  it('writes the results of a table in it', () => {
    const budget = table([
      row('th', ['Work package', 'Budget']),
      row('td', ['WP1', '180,000.50']),
      row('td', ['WP2', '420,000.25']),
      {
        type: 'tr',
        footer: true,
        children: [cell('td', 'Total'), cell('td', '', { calc: 'sum' })],
      } as TElement,
    ]);
    expect(calcUpdatesIn(budget, 'en')).toEqual([
      { row: 3, col: 1, text: '600,000.75' },
    ]);
    expect(
      NodeApi.string(
        footerRowOverIn(
          budget.children[3] as TElement,
          [budget.children[1] as TElement],
          'en',
        ).children[1],
      ),
    ).toBe('180,000.50');
  });
});

describe('formatCalc with a currency in front of the numbers', () => {
  const de = (kind: Parameters<typeof formatCalcIn>[0], values: string[]) =>
    formatCalcIn(kind, values, 'de');
  const en = (kind: Parameters<typeof formatCalcIn>[0], values: string[]) =>
    formatCalcIn(kind, values, 'en');

  it('reads the separator between thousands as one, not as a decimal one', () => {
    expect(en('sum', ['$1,200', '$300'])).toBe('$1,500');
    expect(en('sum', ['USD 1,200', 'USD 300'])).toBe('USD 1,500');
    expect(en('average', ['$1,200', '$300'])).toBe('$750.0');
    expect(de('sum', ['$1.200', '$300'])).toBe('$1.500');
    expect(de('sum', ['€ 1.200', '€ 300'])).toBe('€ 1.500');
    expect(de('sum', ['EUR 1.200', 'EUR 300'])).toBe('EUR 1.500');
    expect(de('average', ['€1.200', '€300'])).toBe('€750,0');
    expect(de('sum', ['€ 1.234.567', '€ 1'])).toBe('€ 1.234.568');
  });

  it('keeps the decimals the numbers are written with', () => {
    expect(en('sum', ['$1,200.50', '$300'])).toBe('$1,500.50');
    expect(en('average', ['$1,200.50', '$300'])).toBe('$750.250');
    expect(de('sum', ['€ 1.200,50', '€ 300'])).toBe('€ 1.500,50');
    expect(de('sum', ['€ 12,5', '€ 0,25'])).toBe('€ 12,75');
    // Three real decimals stay three decimals.
    expect(en('sum', ['$1.200', '$1'])).toBe('$2.200');
    expect(de('sum', ['€ 1,200', '€ 1'])).toBe('€ 2,200');
  });

  it('reads negative amounts, the sign before or after the currency', () => {
    expect(en('sum', ['-$1,200', '$300'])).toBe('-$900');
    expect(de('sum', ['-€ 1.200', '€ 300'])).toBe('-€ 900');
    expect(de('min', ['-€ 1.200', '€ 300'])).toBe('-€ 1.200');
  });

  it('skips amounts in parentheses', () => {
    expect(de('sum', ['(1.200 €)', '300 €'])).toBe('300 € (1 skipped)');
  });

  it('writes the currency in front of the result as the cells write it', () => {
    expect(en('sum', ['$5', '$6'])).toBe('$11');
    expect(en('sum', ['$ 5', '$ 6'])).toBe('$ 11');
    expect(de('sum', ['€ 5', '€ 6'])).toBe('€ 11');
    expect(de('sum', ['€\u00a05', '€\u00a06'])).toBe('€\u00a011');
    // Minimum and maximum are the text of a cell.
    expect(en('max', ['$1,200', '$300'])).toBe('$1,200');
    expect(de('max', ['EUR 1.200', 'EUR 300'])).toBe('EUR 1.200');
  });

  it('writes the minus sign of the result where the negative cells write it', () => {
    // After the currency, when every negative cell has it there.
    expect(en('sum', ['$-1,200', '$300'])).toBe('$-900');
    expect(en('average', ['$-1,200', '$300'])).toBe('$-450.0');
    expect(de('sum', ['€ -1.200', '€ 300'])).toBe('€ -900');
    expect(de('sum', ['€ -1.200', '€ -300'])).toBe('€ -1.500');
    expect(formatCalcIn('sum', ["CHF -1'200.50", 'CHF 300'], 'de-CH')).toBe(
      'CHF -900.50',
    );
    // Before the currency otherwise.
    expect(en('sum', ['-$1,200', '$300'])).toBe('-$900');
    expect(en('sum', ['-$1,200', '$-300'])).toBe('-$1,500');
    expect(de('sum', ['-€ 1.200', '€ 300'])).toBe('-€ 900');
    // A result that is not negative has no sign.
    expect(en('sum', ['$-300', '$1,200'])).toBe('$900');
  });

  it('takes a space, a no-break space and a narrow one as the same', () => {
    // The result has the space of the first cell.
    expect(en('sum', ['$ 1,200', '$\u00a0300'])).toBe('$ 1,500');
    expect(en('sum', ['$\u00a01,200', '$ 300'])).toBe('$\u00a01,500');
    expect(de('sum', ['1.200 €', '300\u00a0€'])).toBe('1.500 €');
    expect(de('sum', ['1\u00a0€', '1 €', '1\u202f€'])).toBe('3\u00a0€');
    expect(de('sum', ['€\u00a01.200', '€ 300'])).toBe('€\u00a01.500');
    // A space and no space are not the same, and no other white space is.
    expect(en('sum', ['$5', '$ 6'])).toBe('11');
    expect(de('sum', ['12,50\t€', '7,50 €'])).toBe('20,00');
    expect(de('sum', ['12,50\u2009€', '7,50 €'])).toBe('20,00');
    expect(de('sum', ['12,50\t€', '7,50\t€'])).toBe('20,00\t€');
    expect(de('sum', ['1.200 €', '300€'])).toBe('1.500');
  });

  it('writes no currency when the cells do not write the same one in front', () => {
    expect(en('sum', ['$5', '6'])).toBe('11');
    expect(en('sum', ['$5', '€6'])).toBe('11');
    expect(en('sum', ['$5', '6 $'])).toBe('11');
    expect(de('sum', ['EUR 5', 'eur 6'])).toBe('11');
  });

  it('adds a column that mixes cells with and without a currency', () => {
    expect(en('sum', ['$1,200', '300', '1,000.5'])).toBe('2,500.5');
    expect(de('sum', ['€ 1.200', '300', '1.000,5 €'])).toBe('2.500,5');
    expect(de('sum', ['€ 1.200', '1.300 €'])).toBe('2.500');
  });
});

describe('formatCalc with a unit after the numbers', () => {
  const de = (kind: Parameters<typeof formatCalcIn>[0], values: string[]) =>
    formatCalcIn(kind, values, 'de');
  const en = (kind: Parameters<typeof formatCalcIn>[0], values: string[]) =>
    formatCalcIn(kind, values, 'en');

  it('writes the unit that every number has, as the cells write it', () => {
    expect(de('sum', ['1.200 €', '300 €'])).toBe('1.500 €');
    expect(de('sum', ['1.200\u00a0€', '300\u00a0€'])).toBe('1.500\u00a0€');
    expect(de('sum', ['1.200€', '300€'])).toBe('1.500€');
    expect(de('sum', ['1.200,50 €', '300 €'])).toBe('1.500,50 €');
    expect(de('sum', ['-1.200 €', '300 €'])).toBe('-900 €');
    expect(en('sum', ['1,200 USD', '300 USD'])).toBe('1,500 USD');
    expect(en('sum', ['1,200.50 EUR', '300 EUR'])).toBe('1,500.50 EUR');
  });

  it('writes no unit when the cells do not write the same one', () => {
    expect(de('sum', ['1.200 €', '300'])).toBe('1.500');
    expect(de('sum', ['1.200 €', '300 $'])).toBe('1.500');
    expect(de('sum', ['1.200 €', '300€'])).toBe('1.500');
  });
});

describe('calcUpdates of a column in another notation', () => {
  const amounts = (stored: string, ...cells: string[]) =>
    table([
      ...cells.map((text) => row('td', ['x', text])),
      {
        type: 'tr',
        footer: true,
        children: [cell('td', 'Total'), cell('td', stored, { calc: 'sum' })],
      } as TElement,
    ]);

  it('keeps a stored result that cannot be read, without a content language', () => {
    // German numbers are read as English ones then.
    expect(calcUpdatesIn(amounts('1.500,00', '1.200,00', '300,00'))).toEqual(
      [],
    );
    expect(
      calcUpdatesIn(amounts('1.500,00 €', '1.200,00 €', '', '300,00 €')),
    ).toEqual([]);
  });

  it('empties it with a content language: the cells are no numbers then', () => {
    // An English page, and the amounts are typed again the German way.
    expect(calcUpdatesIn(amounts('300', '1,5', '2,5'), 'en')).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
    expect(
      calcUpdatesIn(amounts('1.500,00 €', '1.200,00 €', '300,00 €'), 'en'),
    ).toEqual([{ row: 2, col: 1, text: '' }]);
    expect(
      calcUpdatesIn(amounts('3,500.50', '1,200.25', '2,300.25'), 'de'),
    ).toEqual([{ row: 2, col: 1, text: '' }]);
  });

  it('empties it when not every cell looks like a number', () => {
    for (const cells of [
      ['192.168.0.1', '10.0.0.1'],
      ['1.2.3', '2.0.1'],
      ['12.5.3', 'abc'],
      ['n/a', '1.200,00'],
    ]) {
      expect(calcUpdatesIn(amounts('300', ...cells), 'en')).toEqual([
        { row: 2, col: 1, text: '' },
      ]);
    }
    // Without a content language too, when a cell is text.
    expect(calcUpdatesIn(amounts('300', '12.5.3', 'abc'))).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
    expect(calcUpdatesIn(amounts('300', 'n/a', '1.200,00'))).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
  });

  it('writes the result again once the cells can be read', () => {
    expect(
      calcUpdatesIn(amounts('1.500,00', '1.200,00', '400,00'), 'de'),
    ).toEqual([{ row: 2, col: 1, text: '1.600,00' }]);
  });

  it('still empties the result of a column of text or of dates', () => {
    expect(calcUpdatesIn(amounts('5', 'open', 'done'))).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
    expect(calcUpdatesIn(amounts('5', '31.07.2026', '01.08.2026'))).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
    expect(calcUpdatesIn(amounts('5', '', ''))).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
    expect(calcUpdatesIn(amounts('5', 'open', 'done'), 'en')).toEqual([
      { row: 2, col: 1, text: '' },
    ]);
  });

  it('still writes the result of a column that can be read in part', () => {
    expect(calcUpdatesIn(amounts('1.500,00', '1.200,00', '300'), 'en')).toEqual(
      [{ row: 2, col: 1, text: '300 (1 skipped)' }],
    );
  });
});

// The rows measured in the application before the fix, and what they give
// now.
describe('formatCalc of amounts with a currency', () => {
  it('in German content', () => {
    const sum = (...values: string[]) => formatCalcIn('sum', values, 'de');
    expect(sum('1.200', '300')).toBe('1.500');
    expect(sum('1.200 €', '300 €')).toBe('1.500 €');
    // Was "1.500,000".
    expect(sum('$1.200', '$300')).toBe('$1.500');
    expect(sum('€ 1.200', '€ 300')).toBe('€ 1.500');
    // Was "1.500,75".
    expect(sum('$1.200,50', '$300,25')).toBe('$1.500,75');
    expect(formatCalcIn('average', ['€ 1.200', '€ 300'], 'de')).toBe('€ 750,0');
    expect(formatCalcIn('max', ['€ 1.200', '€ 300'], 'de')).toBe('€ 1.200');
    expect(formatCalcIn('min', ['$1.200', '$300'], 'de')).toBe('$300');
  });

  it('in English content', () => {
    const sum = (...values: string[]) => formatCalcIn('sum', values, 'en');
    expect(sum('1,200', '300')).toBe('1,500');
    expect(sum('1,200 €', '300 €')).toBe('1,500 €');
    expect(sum('$1,200', '$300')).toBe('$1,500');
    expect(sum('€ 1,200', '€ 300')).toBe('€ 1,500');
    expect(sum('$1,200.50', '$300.25')).toBe('$1,500.75');
    expect(formatCalcIn('average', ['$1,200', '$300'], 'en')).toBe('$750.0');
    expect(formatCalcIn('max', ['$1,200', '$300'], 'en')).toBe('$1,200');
  });
});

describe('formatCalc: the last decimal', () => {
  const de = (kind: Parameters<typeof formatCalcIn>[0], ...values: string[]) =>
    formatCalcIn(kind, values, 'de');

  it('writes a result that rounds to zero without a minus sign', () => {
    // -0,1 - 0,2 + 0,3 is a tiny negative number in binary fractions.
    expect(de('sum', '-0,1', '-0,2', '0,3')).toBe('0,0');
    expect(de('average', '-0,1', '-0,2', '0,3')).toBe('0,00');
    expect(de('sum', '$-0,1', '$-0,2', '$0,3')).toBe('$0,0');
    expect(de('sum', '-0,1 €', '-0,2 €', '0,3 €')).toBe('0,0 €');
    expect(de('sum', '-5', '5')).toBe('0');
    expect(de('average', '-0,01', '0')).toBe('-0,005');
    expect(formatCalcIn('sum', ['-0.1', '-0.2', '0.3'], 'en')).toBe('0.0');
  });

  it('adds decimals exactly', () => {
    expect(de('sum', '0,1', '0,2')).toBe('0,3');
    expect(de('sum', '1,005', '2,005')).toBe('3,010');
    expect(de('sum', '0,07', '0,01', '0,06')).toBe('0,14');
    expect(de('sum', '1,1', '2,2', '3,3')).toBe('6,6');
  });

  it('rounds an average that ends in a 5 away from zero', () => {
    // 3.511.097,41 / 4 = 877.774,3525, which is below the half as a binary
    // fraction.
    expect(
      de('average', '705669,73', '463,77', '1.977.545,72', '827.418,19'),
    ).toBe('877.774,353');
    expect(de('average', '-638,883', '1462', '252,140', '-1108,97')).toBe(
      '-8,4283',
    );
    expect(de('average', '1', '2', '2', '2')).toBe('1,8');
    expect(de('average', '0,1', '0,2')).toBe('0,15');
  });

  it('is exact for numbers with sixteen and more digits', () => {
    expect(de('sum', '9007199254740993', '1')).toBe('9007199254740994');
    expect(de('average', '700.000.000,000000', '0', '0')).toBe(
      '233.333.333,3333333',
    );
    expect(
      de(
        'average',
        '233.333.333,333333',
        '233.333.333,333333',
        '233.333.333,333334',
      ),
    ).toBe('233.333.333,3333333');
    expect(
      de(
        'average',
        '95.516.128,943761',
        '592.963.326,997434',
        '7.747.913,984625',
      ),
    ).toBe('232.075.789,9752733');
    expect(
      formatCalcIn(
        'sum',
        ['419146969.29', '71703763441901.89', '-76192492552429.87'],
        'en',
      ),
    ).toBe('-4488309963558.69');
  });

  it('finds the smallest and the largest of long numbers by their digits', () => {
    // The same binary number, and the sum tells them apart.
    expect(de('max', '10000000000000000', '10000000000000001')).toBe(
      '10000000000000001',
    );
    expect(de('min', '10000000000000001', '10000000000000000')).toBe(
      '10000000000000000',
    );
    expect(de('sum', '10000000000000000', '10000000000000001')).toBe(
      '20000000000000001',
    );
    expect(
      de('max', '0,10000000000000000001', '0,1', '0,10000000000000000002 €'),
    ).toBe('0,10000000000000000002 €');
    expect(
      de('min', '-99999999999999999999,9', '-99999999999999999999,8'),
    ).toBe('-99999999999999999999,9');
    // As before: the cell text, the first of equal cells, dates, the note.
    expect(de('max', '1,50', '1,5', '0,7')).toBe('1,50');
    expect(de('min', ' 7 €', '7,0 €', 'n/a')).toBe('7 € (1 skipped)');
    expect(de('max', '15.10.2026', '02.10.2026')).toBe('15.10.2026');
    expect(de('min', '-3', '2', '-3,0')).toBe('-3');
  });

  it('is exact for numbers of any length', () => {
    expect(
      de(
        'sum',
        '123.456.789.012.345.678.901.234.567.890,123456789',
        '0,000000001',
      ),
    ).toBe('123.456.789.012.345.678.901.234.567.890,123456790');
    expect(de('sum', '99999999999999999999999999', '1', '-0,5')).toBe(
      '99999999999999999999999999,5',
    );
    expect(
      de(
        'average',
        '100000000000000000000000001',
        '100000000000000000000000002',
      ),
    ).toBe('100000000000000000000000001,5');
    expect(de('average', '-10000000000000000000000,05', '0', '0')).toBe(
      '-3333333333333333333333,350',
    );
    expect(
      formatCalcIn('sum', ['$1,000,000,000,000,000,000,000.01', '$0.99'], 'en'),
    ).toBe('$1,000,000,000,000,000,000,001.00');
    // The largest and the smallest cell are found as before.
    expect(de('max', '99999999999999999999999999', '1')).toBe(
      '99999999999999999999999999',
    );
  });
});

describe('hasTableCalculation', () => {
  const calculating = table([
    row('td', ['1']),
    {
      type: 'tr',
      footer: true,
      children: [cell('td', '1', { calc: 'sum' })],
    } as TElement,
  ]);

  it('finds a table whose footer row calculates, at any depth', () => {
    expect(hasTableCalculation([calculating])).toBe(true);
    expect(
      hasTableCalculation([
        { type: 'p', children: [{ text: 'x' }] },
        { type: 'blockquote', children: [calculating] },
      ]),
    ).toBe(true);
    expect(
      hasTableCalculation([table([row('td', ['a']), calculatingCell()])]),
    ).toBe(true);
  });

  it('reads stored content that is not well formed', () => {
    const rowWithout = { type: 'tr', footer: true } as unknown as TElement;
    expect(hasTableCalculation([table([row('td', ['1']), rowWithout])])).toBe(
      false,
    );
    expect(
      hasTableCalculation([
        { type: 'table' },
        { type: 'table', children: [] },
        { type: 'table', children: [null, 'text', { type: 'tr' }] },
        null,
        calculating,
      ]),
    ).toBe(true);
    // The other helpers that read a row.
    expect(calcUpdatesIn(table([row('td', ['1']), rowWithout]), 'en')).toEqual(
      [],
    );
    expect(
      footerRowOverIn(
        rowWithout,
        [{ type: 'tr' } as unknown as TElement],
        'en',
      ),
    ).toBe(rowWithout);
    expect(
      bodyRowRange(table([{ type: 'tr' } as unknown as TElement, rowWithout])),
    ).toEqual([0, 1]);
  });

  it('finds none in other documents', () => {
    expect(hasTableCalculation(undefined)).toBe(false);
    expect(hasTableCalculation([])).toBe(false);
    expect(
      hasTableCalculation([table([row('td', ['1']), row('td', ['2'])])]),
    ).toBe(false);
    // A footer row without a calculation, and a calculation outside of one.
    expect(
      hasTableCalculation([
        table([row('td', ['1']), row('td', ['2'], { footer: true })]),
        table([
          {
            type: 'tr',
            children: [cell('td', '1', { calc: 'sum' })],
          } as TElement,
        ]),
      ]),
    ).toBe(false);
  });
});

/** A row with a table in its cell, which calculates. */
function calculatingCell(): TElement {
  return {
    type: 'tr',
    children: [
      {
        type: 'td',
        children: [
          table([
            row('td', ['1']),
            {
              type: 'tr',
              footer: true,
              children: [cell('td', '1', { calc: 'max' })],
            } as TElement,
          ]),
        ],
      },
    ],
  } as TElement;
}
