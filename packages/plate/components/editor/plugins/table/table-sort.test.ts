import { describe, expect, it } from 'vitest';
import { formatCalc } from './table-calc';
import {
  columnKind as columnKindIn,
  filterRowIndices,
  parseDate,
  parseNumber as parseNumberIn,
  sortRowIndices as sortRowIndicesIn,
  type SortDirection,
} from './table-sort';

// The tests below, down to the ones that name a language, are about German
// content.
const parseNumber = (text: string) => parseNumberIn(text, 'de');
const columnKind = (values: string[]) => columnKindIn(values, 'de');
const sortRowIndices = (
  rows: string[][],
  col: number,
  direction: SortDirection,
  language = 'de',
) => sortRowIndicesIn(rows, col, direction, language);

describe('parseNumber', () => {
  it('reads German numbers and amounts', () => {
    expect(parseNumber('1.455.000 €')).toBe(1455000);
    expect(parseNumber('922.500 €')).toBe(922500);
    expect(parseNumber('-3,5 %')).toBe(-3.5);
    expect(parseNumber('+12 %')).toBe(12);
    expect(parseNumber('120')).toBe(120);
    expect(parseNumber('1234.5')).toBe(1234.5);
  });
  it('rejects text and dates', () => {
    expect(parseNumber('im Plan')).toBeNull();
    expect(parseNumber('31.07.2026')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });
});

describe('parseDate', () => {
  it('reads German and ISO dates', () => {
    expect(parseDate('31.07.2026')).toBe(Date.UTC(2026, 6, 31));
    expect(parseDate('1.2.26')).toBe(Date.UTC(2026, 1, 1));
    expect(parseDate('2026-07-31')).toBe(Date.UTC(2026, 6, 31));
  });
  it('rejects impossible dates and text', () => {
    expect(parseDate('31.02.2026')).toBeNull();
    expect(parseDate('KW 38')).toBeNull();
  });
});

describe('columnKind', () => {
  it('ignores empty cells', () => {
    expect(columnKind(['1.000 €', '', '20 €'])).toBe('number');
    expect(columnKind(['01.02.2026', '15.01.2026'])).toBe('date');
    expect(columnKind(['10', 'zehn'])).toBe('text');
    expect(columnKind(['', ''])).toBe('text');
  });
});

describe('sortRowIndices', () => {
  const rows = [
    ['Beta', '10', '15.01.2026'],
    ['alpha', '1.455.000 €', ''],
    ['Gamma', '20', '31.12.2025'],
    ['Äpfel', '', '01.02.2026'],
  ];
  it('sorts text by the rules of the language, case-insensitively', () => {
    expect(sortRowIndices(rows, 0, 'ascending', 'de')).toEqual([1, 3, 0, 2]);
    expect(sortRowIndices(rows, 0, 'descending', 'de')).toEqual([2, 0, 3, 1]);
  });
  it('sorts numbers numerically, empty cells last', () => {
    expect(sortRowIndices(rows, 1, 'ascending')).toEqual([0, 2, 1, 3]);
    expect(sortRowIndices(rows, 1, 'descending')).toEqual([1, 2, 0, 3]);
  });
  it('sorts dates chronologically, empty cells last', () => {
    expect(sortRowIndices(rows, 2, 'ascending')).toEqual([2, 0, 3, 1]);
  });
  it('is stable for equal values', () => {
    expect(sortRowIndices([['a'], ['b'], ['a']], 0, 'ascending')).toEqual([
      0, 2, 1,
    ]);
  });
});

describe('filterRowIndices', () => {
  const rows = [
    ['Dr. Ada Example', 'Library', 'Coordination'],
    ['Dr. Bea Sample', 'Museum North', 'WP3'],
    ['Cem Tester', 'Archive', 'WP5'],
  ];
  it('matches all words, case-insensitively, across cells', () => {
    expect(filterRowIndices(rows, 'museum')).toEqual([1]);
    expect(filterRowIndices(rows, 'dr wp3')).toEqual([1]);
    expect(filterRowIndices(rows, 'DR')).toEqual([0, 1]);
    expect(filterRowIndices(rows, 'nothing')).toEqual([]);
  });
  it('an empty query keeps all rows', () => {
    expect(filterRowIndices(rows, '  ')).toEqual([0, 1, 2]);
  });
});

describe('parseNumber in English content', () => {
  const en = (text: string) => parseNumberIn(text, 'en');

  it('reads English numbers and amounts', () => {
    expect(en('1,234.56')).toBe(1234.56);
    expect(en('1,200')).toBe(1200);
    expect(en('1,455,000 €')).toBe(1455000);
    expect(en('$1,200.50')).toBe(1200.5);
    expect(en('-3.5 %')).toBe(-3.5);
    expect(en('+12')).toBe(12);
    expect(en('1234.5')).toBe(1234.5);
    expect(en('.5')).toBe(0.5);
  });

  it('rejects German notation, dates and text', () => {
    expect(en('1,5')).toBeNull();
    expect(en('1.234,56')).toBeNull();
    expect(en('1,23,456')).toBeNull();
    expect(en('31.07.2026')).toBeNull();
    expect(en('1.2.3')).toBeNull();
    expect(en('on track')).toBeNull();
  });
});

describe('parseNumber', () => {
  it('reads English notation when no language is given', () => {
    expect(parseNumberIn('1,200')).toBe(1200);
    expect(parseNumberIn('1.200')).toBe(1.2);
  });

  it('reads English notation for a language that does not exist', () => {
    expect(parseNumberIn('1,200', 'not a language')).toBe(1200);
  });

  it('reads the same text differently by language', () => {
    expect(parseNumberIn('1.200', 'de')).toBe(1200);
    expect(parseNumberIn('1.200', 'en')).toBe(1.2);
    expect(parseNumberIn('1,200', 'de')).toBe(1.2);
    expect(parseNumberIn('1 200,5', 'fr')).toBe(1200.5);
    expect(parseNumberIn("1'200.5", 'de-CH')).toBe(1200.5);
  });
});

describe('sortRowIndices in English content', () => {
  it('finds a column of English numbers and sorts it numerically', () => {
    const rows = [['1,200'], ['300'], ['1,234.56'], ['']];
    expect(columnKindIn(['1,200', '300', '1,234.56'], 'en')).toBe('number');
    expect(sortRowIndicesIn(rows, 0, 'ascending', 'en')).toEqual([1, 0, 2, 3]);
    expect(sortRowIndicesIn(rows, 0, 'descending', 'en')).toEqual([2, 0, 1, 3]);
  });

  it('sorts numbers of another notation as text', () => {
    expect(columnKindIn(['1,5', '2,25'], 'en')).toBe('text');
    expect(columnKindIn(['1,5', '2,25'], 'de')).toBe('number');
  });

  it('reads English notation when no language is given', () => {
    expect(sortRowIndicesIn([['1,200'], ['300']], 0, 'ascending')).toEqual([
      1, 0,
    ]);
  });
});

describe('parseNumber with a unit', () => {
  const de = (text: string) => parseNumberIn(text, 'de');
  const en = (text: string) => parseNumberIn(text, 'en');

  it('reads a unit after the number, with any space or none', () => {
    expect(de('1.200 €')).toBe(1200);
    expect(de('1.200\u00a0€')).toBe(1200);
    expect(de('1.200€')).toBe(1200);
    expect(de('1.200,50 €')).toBe(1200.5);
    expect(de('1.200 EUR')).toBe(1200);
    expect(en('1,200 USD')).toBe(1200);
    expect(en('1,200.50 chf')).toBe(1200.5);
    expect(en('12.5 %')).toBe(12.5);
  });

  it('reads a currency in front of the number, with any space or none', () => {
    expect(en('$1,200')).toBe(1200);
    expect(en('$ 1,200')).toBe(1200);
    expect(en('$\u00a01,200.50')).toBe(1200.5);
    expect(en('USD 1,200')).toBe(1200);
    expect(de('€1.200')).toBe(1200);
    expect(de('€ 1.200,50')).toBe(1200.5);
    expect(de('EUR 1.200')).toBe(1200);
    expect(de('CHF 1.200')).toBe(1200);
    expect(de('eur 12,5')).toBe(12.5);
  });

  it('reads the sign before or after the currency', () => {
    expect(en('-$1,200')).toBe(-1200);
    expect(en('$-1,200')).toBe(-1200);
    expect(en('- $ 1,200.50')).toBe(-1200.5);
    expect(de('-€ 1.200')).toBe(-1200);
    expect(de('€ -1.200')).toBe(-1200);
    expect(de('-1.200 €')).toBe(-1200);
    expect(de('+EUR 5')).toBe(5);
  });

  it('rejects two signs, a percent sign in front, parentheses and a lone unit', () => {
    expect(en('-$-1,200')).toBeNull();
    expect(en('%5')).toBeNull();
    expect(de('(1.200 €)')).toBeNull();
    expect(de('€')).toBeNull();
    expect(de('EUR')).toBeNull();
  });

  it('sorts a column that mixes cells with and without a currency', () => {
    expect(
      sortRowIndicesIn(
        [['$1,200'], ['300'], ['USD 5'], ['-$2']],
        0,
        'ascending',
        'en',
      ),
    ).toEqual([3, 2, 1, 0]);
  });
});

// The notation follows the content language with its region, as `Intl` has
// it, and nothing more.
describe('parseNumber in the notation of a region', () => {
  const read = (language: string, ...texts: string[]) =>
    texts.map((text) => parseNumberIn(text, language));

  it('German: points between thousands, a decimal comma', () => {
    for (const language of ['de', 'de-DE', 'de-de']) {
      expect(read(language, '1.200', '1.200,50', '1,5', "1'200.50")).toEqual([
        1200,
        1200.5,
        1.5,
        null,
      ]);
    }
  });

  it('German of Austria: a space between thousands, a decimal comma', () => {
    // "1.200" is not grouped there: it is the plain number 1.2.
    expect(
      read('de-AT', '1 200', '1 200,50', '1,5', '1.200', '1.200,50'),
    ).toEqual([1200, 1200.5, 1.5, 1.2, null]);
  });

  it('German of Switzerland: apostrophes between thousands, a decimal point', () => {
    expect(
      read('de-CH', "1'200", '1’200.50', '1.5', '1.200', '1,5', '1.200,50'),
    ).toEqual([1200, 1200.5, 1.5, 1.2, null, null]);
  });

  it('English: commas between thousands, a decimal point', () => {
    for (const language of ['en', 'en-US', 'en-GB', 'en-gb']) {
      expect(read(language, '1,200', '1,200.50', '1.5', '1,5')).toEqual([
        1200,
        1200.5,
        1.5,
        null,
      ]);
    }
  });

  it('writes a result in the notation of the region', () => {
    expect(formatCalc('sum', ['1.200,50', '300'], 'de')).toBe('1.500,50');
    expect(formatCalc('sum', ['1,200.50', '300'], 'en-GB')).toBe('1,500.50');
    // The space and the apostrophe depend on the `Intl` data.
    expect(formatCalc('sum', ['1 200,50', '300'], 'de-AT')).toMatch(
      /^1\s500,50$/,
    );
    expect(formatCalc('sum', ["1'200.50", '300'], 'de-CH')).toMatch(
      /^1['’]500\.50$/,
    );
  });
});
