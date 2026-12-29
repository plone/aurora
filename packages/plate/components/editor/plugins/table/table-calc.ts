/**
 * Footer row and column calculations of tables.
 *
 * A table's last row can be its footer row (`footer: true` on the row): it
 * is not sorted or filtered in the view. A footer cell with a `calc` (`sum`,
 * `average`, `min`, `max` or `count`) shows that calculation over its column
 * (the body rows between header and footer). The editor writes the result
 * into the cell whenever the table changes (see `table-calc-plugin.ts`), so
 * the stored page holds it as text.
 *
 * Numbers are read in the notation of the content language (see
 * `parseNumber`) and results are written like the numbers of their column.
 * The note about skipped cells is in the content language too: all of it is
 * stored with the page.
 */
import { NodeApi, type TElement } from 'platejs';

import {
  defaultLanguage,
  fallbackTranslate,
  type TranslateFunction,
} from '../i18n';
import { cellsOf, isHeaderRow } from './table-moves';
import {
  looksLikeNumber,
  numberNotation,
  readNumber,
  type NumberNotation,
  type ReadNumber,
} from './table-number-notation';
import { parseDate } from './table-sort';

/**
 * Appended to a result when non-empty cells could not be used. `lng` asks
 * `t` for the text in the content language (as i18next's `t` takes it).
 */
const skippedNote = (
  skipped: number,
  language: string,
  t: TranslateFunction,
) =>
  skipped > 0
    ? ` (${t('plate.table.skippedCells', {
        defaultValue: '{{count}} skipped',
        count: skipped,
        lng: language,
      })})`
    : '';

export const FOOTER_KEY = 'footer';
export const CALC_KEY = 'calc';

/** The calculations a footer cell can show, in menu order. */
export const CALC_KINDS = ['sum', 'average', 'min', 'max', 'count'] as const;
export type CalcKind = (typeof CALC_KINDS)[number];

export const isFooterRow = (row: TElement | undefined): boolean =>
  !!row && row[FOOTER_KEY] === true;

/** The calculation of a footer cell, or `null`. */
export const calcOf = (cell: TElement | undefined): CalcKind | null => {
  const kind = cell?.[CALC_KEY];
  return CALC_KINDS.includes(kind as CalcKind) ? (kind as CalcKind) : null;
};

/**
 * Whether a document has a table that calculates: a table, at any depth,
 * whose footer row has a cell with a calculation. Such a page writes text
 * in the content language (see `formatCalc`).
 */
export function hasTableCalculation(
  nodes: unknown,
  tableType = 'table',
): boolean {
  if (!Array.isArray(nodes)) return false;
  return nodes.some((node) => {
    const element = node as TElement;
    if (!Array.isArray(element?.children)) return false;
    if (element.type === tableType) {
      const footer = (element.children as TElement[]).at(-1);
      if (isFooterRow(footer) && cellsOf(footer).some(calcOf)) return true;
    }
    return hasTableCalculation(element.children, tableType);
  });
}

/** The index range `[from, to)` of the body rows of a table. */
export function bodyRowRange(table: TElement): [number, number] {
  const rows = table.children as TElement[];
  const from = isHeaderRow(rows[0]) ? 1 : 0;
  const to = isFooterRow(rows.at(-1)) ? rows.length - 1 : rows.length;
  return [from, Math.max(from, to)];
}

/**
 * The sum of the numeric `values` of a column, or their average, written
 * like them: the grouping and decimals of the `notation` when the values
 * use them (an average with one decimal more), the common unit kept where
 * the values write it: after the number ("1.500 €") or in front of it
 * ("$1,500").
 */
function formatLike(
  numeric: string[],
  notation: NumberNotation,
  average = false,
): string {
  const cells = numeric.map(
    (value) =>
      readNumber(value, notation.language) ?? {
        value: 0,
        decimals: 0,
        units: BigInt(0),
      },
  );
  const cellDecimals = Math.max(...cells.map((cell) => cell.decimals));
  const decimals = cellDecimals + (average ? 1 : 0);
  const { sign, digits } = notation.write(
    exactResult(cells, cellDecimals, average),
    { decimals, grouped: numeric.some(notation.hasGroups) },
  );
  const before = common(numeric, CURRENCY_BEFORE);
  // The minus sign goes before the currency ("-$900"), or after it when
  // every negative cell writes it there ("$-900").
  const negative = numeric.filter((_value, index) => cells[index].value < 0);
  const signAfter =
    !!before &&
    negative.length > 0 &&
    negative.every((value) => SIGN_AFTER_CURRENCY.test(value));
  const number = signAfter
    ? `${before}${sign}${digits}`
    : `${sign}${before}${digits}`;
  return `${number}${common(numeric, UNIT_AFTER)}`;
}

/**
 * The sum of the cells as the whole number of their last decimal, or their
 * average as the whole number of one decimal more.
 *
 * It is counted in whole numbers from the digits of the cells, and never in
 * binary fractions, so it is exact for numbers of any length: 0,1 + 0,2 is
 * 0,3. An average is divided with a remainder, and one that ends in a 5 or
 * more beyond its last decimal is rounded away from zero. A result that
 * rounds to zero is zero, so it gets no minus sign.
 */
function exactResult(
  cells: ReadNumber[],
  cellDecimals: number,
  average: boolean,
): bigint {
  const ten = BigInt(10);
  const total = cells.reduce(
    (sum, cell) =>
      sum + cell.units * ten ** BigInt(cellDecimals - cell.decimals),
    BigInt(0),
  );
  if (!average) return total;
  const count = BigInt(cells.length);
  const tenths = (total < BigInt(0) ? -total : total) * ten;
  const remainder = tenths % count;
  const rounded =
    tenths / count + (remainder * BigInt(2) >= count ? BigInt(1) : BigInt(0));
  return total < BigInt(0) ? -rounded : rounded;
}

/** A unit after a number with the space before it (" €", " %", "USD"). */
const UNIT_AFTER = /(\s*(€|\$|%|EUR|CHF|USD))$/i;
/** A currency in front of a number with the space after it ("$", "€ "). */
const CURRENCY_BEFORE = /^\s*[+-]?\s*((€|\$|EUR|CHF|USD)\s*)/i;
/** A negative number with the minus sign after the currency ("$-1,200"). */
const SIGN_AFTER_CURRENCY = /^\s*(€|\$|EUR|CHF|USD)\s*-/i;

/** A no-break space and a narrow no-break space as a plain space. */
const plainSpaces = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

/**
 * What all numeric values write in that place, or "": a result has the unit
 * of its cells only when they agree on it. A space, a no-break space and a
 * narrow no-break space are the same; the result has the one of the first
 * cell.
 */
function common(values: string[], place: RegExp): string {
  const units = values.map((value) => value.match(place)?.[1] ?? '');
  const first = units[0] ?? '';
  return units.every((unit) => plainSpaces(unit) === plainSpaces(first))
    ? first
    : '';
}

/**
 * The calculation `kind` over `values`: sum and average written like the
 * numbers (the average with one more decimal), min and max as the cell
 * text of the smallest or largest value (numbers, or dates in a date
 * column), count as the number of non-empty cells. Non-empty cells that
 * cannot be used are skipped and the result says how many (`t` translates
 * that note). `null` when the calculation has nothing to work on.
 *
 * `language` is the content language: numbers are read and written in its
 * notation, and the note is asked from `t` in it.
 */
export function formatCalc(
  kind: CalcKind,
  values: string[],
  language: string = defaultLanguage,
  t: TranslateFunction = fallbackTranslate,
): string | null {
  const notation = numberNotation(language);
  const parseNumber = (value: string) =>
    readNumber(value, language)?.value ?? null;
  const filled = values.filter((value) => value.trim() !== '');
  if (kind === 'count') {
    return filled.length > 0 ? String(filled.length) : null;
  }
  // A date column: more cells read as dates than as numbers (a stray text
  // cell does not make it a text column).
  const dates =
    (kind === 'min' || kind === 'max') &&
    filled.filter((value) => parseDate(value) !== null).length >
      filled.filter((value) => parseNumber(value) !== null).length;
  const parse = dates ? parseDate : parseNumber;
  const usable = filled.filter((value) => parse(value) !== null);
  const numbers = usable.map((value) => parse(value) as number);
  if (numbers.length === 0) return null;
  const note = skippedNote(filled.length - usable.length, language, t);
  // The first of the largest (1) or smallest (-1) cells. Numbers are
  // compared by their digits, as the sum adds them, so two long numbers that
  // are the same binary number are still told apart.
  const extreme = (direction: 1 | -1): number => {
    if (dates) {
      const pick = direction > 0 ? Math.max : Math.min;
      return numbers.indexOf(pick(...numbers));
    }
    const cells = usable.map((value) => readNumber(value, language));
    const decimals = Math.max(...cells.map((cell) => cell?.decimals ?? 0));
    const units = cells.map((cell) =>
      cell
        ? cell.units * BigInt(10) ** BigInt(decimals - cell.decimals)
        : BigInt(0),
    );
    let best = 0;
    units.forEach((value, index) => {
      if (direction > 0 ? value > units[best] : value < units[best]) {
        best = index;
      }
    });
    return best;
  };
  switch (kind) {
    case 'sum':
      return formatLike(usable, notation) + note;
    case 'average':
      return formatLike(usable, notation, true) + note;
    case 'min':
      return usable[extreme(-1)].trim() + note;
    case 'max':
      return usable[extreme(1)].trim() + note;
  }
}

/** Cell texts of column `col` of `rows`. */
const columnTexts = (rows: TElement[], col: number): string[] =>
  rows.map((row) => NodeApi.string(cellsOf(row)[col] ?? { text: '' }));

/**
 * A copy of the footer row whose calculated cells show the results over
 * `bodyRows` (for the view, where a filter hides rows: the results then
 * cover the visible rows). Cells without a calculation are kept as they
 * are; ids are kept, so the static renderer treats the copy as the same
 * row.
 */
export function footerRowOver(
  footer: TElement,
  bodyRows: TElement[],
  language?: string,
  t?: TranslateFunction,
): TElement {
  let changed = false;
  const children = cellsOf(footer).map((cell, col) => {
    const kind = calcOf(cell);
    if (!kind) return cell;
    const text =
      formatCalc(kind, columnTexts(bodyRows, col), language, t) ?? '';
    if (NodeApi.string(cell) === text) return cell;
    changed = true;
    const paragraph = cell.children[0] as TElement;
    return {
      ...cell,
      children: [{ ...paragraph, children: [{ text }] }],
    };
  });
  return changed ? { ...footer, children } : footer;
}

export type CalcUpdate = { row: number; col: number; text: string };

/**
 * Whether the column looks like numbers of a notation that is not read:
 * every cell with text looks like a number, and is no date.
 */
const looksLikeNumbers = (values: string[]): boolean => {
  const filled = values.filter((value) => value.trim() !== '');
  return (
    filled.length > 0 &&
    filled.every((value) => looksLikeNumber(value) && parseDate(value) === null)
  );
};

/**
 * The calculated cells of the table's footer row whose text is out of
 * date, with the text they should show.
 *
 * `language` is the content language the host gave, and undefined when it
 * gave none. The numbers are then read as English ones, and a column of
 * German numbers cannot be read: its result, which was calculated when the
 * numbers could be read, is not emptied, as long as every cell of the
 * column looks like a number. With a content language, a column that
 * cannot be read empties its result.
 */
export function calcUpdates(
  table: TElement,
  language?: string,
  t?: TranslateFunction,
): CalcUpdate[] {
  const rows = table.children as TElement[];
  const footer = rows.at(-1);
  if (!isFooterRow(footer)) return [];
  const [from, to] = bodyRowRange(table);
  const updates: CalcUpdate[] = [];
  cellsOf(footer).forEach((cell, col) => {
    const kind = calcOf(cell);
    if (!kind) return;
    const values = columnTexts(rows.slice(from, to), col);
    const result = formatCalc(kind, values, language, t);
    if (result === null && language === undefined && looksLikeNumbers(values)) {
      return;
    }
    const text = result ?? '';
    if (NodeApi.string(cell) !== text) {
      updates.push({ row: rows.length - 1, col, text });
    }
  });
  return updates;
}
