/**
 * The number notation of a language: what the table calculations and the
 * sorting read from cells and write into them.
 *
 * The language is the content language (the language of the page), so a
 * stored result does not depend on who edits or reads the page.
 */
import { NumberParser } from '@internationalized/number';

import { defaultLanguage } from '../i18n';

export type NumberNotation = {
  /** The language tag the notation is taken from. */
  language: string;
  /**
   * The characters between thousands, as the content of a character class
   * (`.` for German, `,` for English), or `''` when the language puts a
   * space there: white space is removed before a number is read.
   */
  group: string;
  /** The decimal separator, escaped for a regular expression. */
  decimal: string;
  /** "1.455.000,5": thousands in groups of three, optional decimals. */
  grouped: RegExp;
  /** "1455000,5": no groups, optional decimals. */
  plain: RegExp;
  /** A group of three digits after a separator (the decimals cut off). */
  hasGroups: (value: string) => boolean;
  /** The number of a text that matches `grouped` or `plain`. */
  read: (value: string) => number;
  /**
   * A number written with `decimals` decimals, given as the whole number of
   * its last decimal (1.500,75 with two decimals is 150075). The minus sign
   * comes apart, for a result that has a currency between the two. Every
   * digit is written as it is: the number does not pass through a binary
   * fraction.
   */
  write: (
    units: bigint,
    options: { decimals: number; grouped: boolean },
  ) => { sign: string; digits: string };
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');

/**
 * A language tag `Intl` knows, or the default language: without this, `Intl`
 * would silently use the language of the machine it runs on.
 */
export function supportedLanguage(language: string): string {
  try {
    const tag = language.replace(/_/g, '-');
    return Intl.NumberFormat.supportedLocalesOf(tag)[0] ?? defaultLanguage;
  } catch {
    return defaultLanguage;
  }
}

const notations = new Map<string, NumberNotation>();

/** The notation of `language` (of the default language for an unknown one). */
export function numberNotation(language: string): NumberNotation {
  const cached = notations.get(language);
  if (cached) return cached;

  const tag = supportedLanguage(language);
  // Western digits in every language: they are what the patterns read.
  const parts = new Intl.NumberFormat(tag, {
    numberingSystem: 'latn',
  }).formatToParts(1234567.8);
  const symbol = (type: string, fallback: string) =>
    parts.find((part) => part.type === type)?.value ?? fallback;
  const groupSymbol = symbol('group', '');
  const group = /^\s*$/.test(groupSymbol)
    ? ''
    : // Both apostrophes, typed and typographic ("1'234" and "1’234").
      /^['’]$/.test(groupSymbol)
      ? "'’"
      : escape(groupSymbol);
  const decimalSymbol = symbol('decimal', '.');
  const decimal = escape(decimalSymbol);
  const wholeNumbers = (useGrouping: boolean) =>
    new Intl.NumberFormat(tag, {
      numberingSystem: 'latn',
      maximumFractionDigits: 0,
      useGrouping,
    });
  const groupedWhole = wholeNumbers(true);
  const plainWhole = wholeNumbers(false);
  // What the language writes in front of a negative number.
  const minusSign = plainWhole.format(-1).replace(/1.*$/, '');
  const decimals = `(${decimal}\\d+)?`;
  const groupOf3 = new RegExp(`\\d[${group}\\s]\\d{3}(\\D|$)`);
  const decimalsAtEnd = new RegExp(`${decimal}\\d+$`);
  const parser = new NumberParser(tag, { numberingSystem: 'latn' });

  const notation: NumberNotation = {
    language: tag,
    group,
    decimal,
    grouped: group
      ? new RegExp(`^[+-]?\\d{1,3}([${group}]\\d{3})+${decimals}$`)
      : // Never matches: the spaces between the groups are already removed.
        /(?!)/,
    plain: new RegExp(`^[+-]?\\d+${decimals}$`),
    hasGroups: (value) => groupOf3.test(value.replace(decimalsAtEnd, '')),
    read: (value) => parser.parse(value),
    write: (units, { decimals, grouped }) => {
      const negative = units < BigInt(0);
      const all = (negative ? -units : units)
        .toString()
        .padStart(decimals + 1, '0');
      const whole = all.slice(0, all.length - decimals);
      // `Intl` groups a whole number of any length exactly.
      const written = (grouped ? groupedWhole : plainWhole).format(
        BigInt(whole),
      );
      return {
        sign: negative ? minusSign : '',
        digits: decimals
          ? `${written}${decimalSymbol}${all.slice(all.length - decimals)}`
          : written,
      };
    },
  };
  notations.set(language, notation);
  return notation;
}

/**
 * A unit after a number ("1.200 €", "5 %", "1,200 USD"), and a currency in
 * front of one ("$1,200", "EUR 1.200").
 */
const UNIT_AFTER = /(€|\$|%|EUR|CHF|USD)$/i;
const CURRENCY_BEFORE = /^([+-]?)(€|\$|EUR|CHF|USD)/i;

/**
 * The text of a cell as a bare number: without white space and without its
 * unit, the sign kept ("-$1,200", "$-1,200" and "- 1,200 $" are "-1,200").
 * Not yet checked to be a number.
 */
const bareNumber = (text: string): string =>
  text
    .replace(/[\s\u00a0]/g, '')
    .replace(UNIT_AFTER, '')
    .replace(CURRENCY_BEFORE, '$1');

export type ReadNumber = {
  value: number;
  /** The decimals the number is written with ("12,50 €" → 2). */
  decimals: number;
  /**
   * The number as the whole number of its last decimal, taken from the
   * digits of the text ("12,50 €" → 1250), for calculations that are exact
   * for a number of any length.
   */
  units: bigint;
};

/** The whole number that the digits of a bare number are, with its sign. */
const unitsOf = (bare: string): bigint =>
  BigInt(`${bare.startsWith('-') ? '-' : ''}0${bare.replace(/\D/g, '')}`);

/**
 * The number a cell text is in the notation of `language`, with or without
 * a unit, or null when it is none. A plain "1234.5" is a number in every
 * language.
 *
 * The value and the decimals come from one reading of the same bare number,
 * so they cannot disagree about what a separator means: in "$1,200" the
 * comma is between thousands for both.
 */
export function readNumber(text: string, language: string): ReadNumber | null {
  const bare = bareNumber(text);
  if (!bare) return null;
  const notation = numberNotation(language);
  if (notation.grouped.test(bare) || notation.plain.test(bare)) {
    const value = notation.read(bare);
    if (Number.isNaN(value)) return null;
    const decimals = bare.match(new RegExp(`${notation.decimal}(\\d+)$`));
    return {
      value,
      decimals: decimals ? decimals[1].length : 0,
      units: unitsOf(bare),
    };
  }
  if (/^[+-]?\d*\.\d+$/.test(bare)) {
    return {
      value: Number(bare),
      decimals: bare.split('.')[1].length,
      units: unitsOf(bare),
    };
  }
  return null;
}

/**
 * Whether a cell text is digits with separators, as a number of some
 * notation is, with or without a unit ("1.200,50 €", "1,200.50", "12.5.3").
 */
export const looksLikeNumber = (text: string): boolean =>
  /^[+-]?\d([\d.,'’]*\d)?$/.test(bareNumber(text));
