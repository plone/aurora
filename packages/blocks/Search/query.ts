import type {
  GetQuerystringResponse,
  QuerystringParameter,
  SearchDateRange,
  SearchFacetOption,
} from '@plone/types';
import { hasValue, type FacetDefinition, type SearchChoices } from './address';

type Criterion = { i: string; o: string; v: any };
type IndexInfo = { values?: unknown; operations?: string[] | null };

const OPERATION = 'plone.app.querystring.operation.';
const TEXT = 'SearchableText';

const ANY = `${OPERATION}selection.any`;
const NONE = `${OPERATION}selection.none`;
export const IS_TRUE = `${OPERATION}boolean.isTrue`;
const IS_FALSE = `${OPERATION}boolean.isFalse`;
const LARGER_THAN = `${OPERATION}date.largerThan`;
const LESS_THAN = `${OPERATION}date.lessThan`;

/** The operations that find the content with any of the values. */
export const ANY_OPERATIONS = [
  'selection.any',
  'selection.is',
  'list.contains',
  'string.is',
].map((name) => OPERATION + name);

const toList = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .filter((item) => item !== undefined && item !== null && item !== '')
    .map(String);

/**
 * The text of a search without what the catalog doesn't take as words: the
 * operators `and`, `or` and `not`, parentheses, and a quotation mark without
 * its pair. What is between quotation marks stays as it is.
 */
export function cleanText(text: string): string {
  const parts = text.replace(/[“”„«»]/g, '"').split('"');
  // An odd number of marks leaves the last one without its pair.
  const lastPair = parts.length % 2 ? parts.length : parts.length - 1;
  return parts
    .map((part, index) => {
      if (index % 2 && index < lastPair) {
        return part.trim() && `"${part.trim()}"`;
      }
      return part
        .replace(/[()?*+-]/g, ' ')
        .split(/\s+/)
        .filter((word) => word && !/^(and|or|not)$/i.test(word))
        .join(' ');
    })
    .filter(Boolean)
    .join(' ');
}

const isExclusion = ({ o }: Criterion) => o === NONE;

/** The criteria of the block's query on an index, apart from exclusions. */
const criteriaOn = (query: Criterion[], index: string) =>
  query.filter((criterion) => criterion.i === index && !isExclusion(criterion));

/* Values */

/**
 * The values of an index that the block's query allows: a list, `null` for any
 * of them, or `undefined` if the query looks for the index in a way that can't
 * be narrowed by values, such as "all of these".
 *
 * The catalog uses the last criterion on an index, and not all of them.
 */
function getAllowedValues(
  query: Criterion[],
  index: string,
): string[] | null | undefined {
  const last = criteriaOn(query, index).at(-1);
  if (!last) return null;
  return ANY_OPERATIONS.includes(last.o) ? toList(last.v) : undefined;
}

const getExcludedValues = (query: Criterion[], index: string) =>
  query
    .filter((criterion) => criterion.i === index && isExclusion(criterion))
    .flatMap(({ v }) => toList(v));

/**
 * The values to choose from in a filter: the ones of the index that the
 * block's query can find, in the order of the site, and the ones that are
 * already chosen.
 */
export function getFacetOptions(
  query: Criterion[],
  field: string,
  index: IndexInfo | undefined,
  chosen: string[],
): SearchFacetOption[] {
  const allowed = getAllowedValues(query, field);
  const excluded = getExcludedValues(query, field);
  const known = Object.entries(
    (index?.values ?? {}) as Record<string, { title?: string }>,
  ).map(([value, info]) => ({
    value,
    // Plone adds the id to the title of a state: "Published [published]".
    label: (info?.title || value).replace(` [${value}]`, ''),
  }));
  const options = known.filter(
    ({ value }) =>
      (!allowed || allowed.includes(value)) && !excluded.includes(value),
  );
  // An index without a list of its values, such as the creator.
  if (!known.length && allowed) {
    options.push(...allowed.map((value) => ({ value, label: value })));
  }
  const missing = chosen
    .filter((value) => !options.some((option) => option.value === value))
    .map(
      (value) =>
        known.find((option) => option.value === value) ?? {
          value,
          label: value,
        },
    );
  return [...options, ...missing];
}

/* Dates */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
// The time zones go from 12 hours behind UTC to 14 ahead.
const ANY_ZONE = 14 * 60 * MINUTE;

/**
 * An end of a range, in milliseconds. The day of a relative date, such as
 * "today", starts at the midnight of the backend, whose time zone it doesn't
 * tell: the end is then between `min` and `max`.
 */
type Bound = { min: number; max: number };

const exactly = (time: number): Bound => ({ min: time, max: time });

/** The start of the day of the backend, some days from now. */
function startOfDay(now: number, days: number): Bound {
  const start = Math.floor(now / DAY) * DAY + days * DAY;
  // The day in UTC can be the one before or after in the backend.
  return { min: start - ANY_ZONE, max: start + ANY_ZONE };
}

const endOfDay = (now: number, days: number): Bound => {
  const next = startOfDay(now, days + 1);
  return { min: next.min - 1000, max: next.max - 1000 };
};

/** A date as Plone reads it: in UTC, unless it says otherwise. */
function parseDate(value: unknown): Bound | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return undefined;
  }
  const text = value.trim().replace(' ', 'T');
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(text.slice(10));
  const time = Date.parse(text.length > 10 && !hasZone ? `${text}Z` : text);
  return Number.isNaN(time) ? undefined : exactly(time);
}

type Range = { from?: Bound; to?: Bound };

/** The range of a date criterion, as `plone.app.querystring` reads it. */
function getCriterionRange(
  { o, v }: Criterion,
  now: number,
): Range | undefined {
  const days = Number.parseInt(String(v), 10) || 0;
  switch (o.replace(`${OPERATION}date.`, '')) {
    case 'largerThan': {
      const from = parseDate(v);
      return from && { from };
    }
    case 'lessThan': {
      const to = parseDate(v);
      return to && { to };
    }
    case 'between':
      return Array.isArray(v)
        ? {
            from: parseDate(v[0]) ?? exactly(0),
            to: parseDate(v[1]) ?? exactly(now),
          }
        : undefined;
    case 'today':
      return { from: startOfDay(now, 0), to: endOfDay(now, 0) };
    case 'afterToday':
      return { from: exactly(now) };
    case 'beforeToday':
      return { to: exactly(now) };
    case 'lessThanRelativeDate':
      return { from: startOfDay(now, 0), to: endOfDay(now, days) };
    case 'largerThanRelativeDate':
      return { from: startOfDay(now, -days), to: endOfDay(now, 0) };
    case 'beforeRelativeDate':
      return { to: startOfDay(now, -days) };
    case 'afterRelativeDate':
      return { from: startOfDay(now, days) };
    default:
      return undefined;
  }
}

/**
 * The range that the block's query allows on an index, or `undefined` if it
 * has a criterion that isn't a range.
 *
 * It joins several ranges as the backend does: an open start and an open end
 * close each other, and any others become one range that has them all, with
 * the open end of the first.
 */
function getAllowedRange(
  query: Criterion[],
  index: string,
  now: number,
): Range | undefined {
  let hasFrom = false;
  let hasTo = false;
  const bounds: Bound[] = [];
  for (const criterion of criteriaOn(query, index)) {
    const range = getCriterionRange(criterion, now);
    if (!range) return undefined;
    const { from, to } = range;
    const opposite = (hasFrom && !from) || (hasTo && !to);
    if (!bounds.length || opposite) {
      hasFrom ||= !!from;
      hasTo ||= !!to;
    }
    bounds.push(...[from, to].filter((bound) => !!bound));
  }
  const outermost = (pick: typeof Math.min): Bound => ({
    min: pick(...bounds.map(({ min }) => min)),
    max: pick(...bounds.map(({ max }) => max)),
  });
  return {
    ...(hasFrom && { from: outermost(Math.min) }),
    ...(hasTo && { to: outermost(Math.max) }),
  };
}

/** The time of a wall clock in a time zone, in milliseconds. */
function toTime(day: string, time: string, timeZone: string): number {
  const utc = Date.parse(`${day}T${time}Z`);
  const offsetAt = (moment: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
      })
        .formatToParts(moment)
        .map(({ type, value }) => [type, Number(value)]),
    );
    return (
      Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
      ) - moment
    );
  };
  // Again with the offset of the result, for the days when the clock changes.
  return utc - offsetAt(utc - offsetAt(utc));
}

const toPloneDate = (time: number) =>
  new Date(time).toISOString().replace(/\.\d+Z$/, 'Z');

/**
 * Narrows the dates of the block's query to the days that the visitor chose,
 * in the time zone of the site. Returns `null` if nothing can be in both.
 */
function narrowDates(
  query: Criterion[],
  index: string,
  { from, to }: SearchDateRange,
  timeZone: string,
  now: number,
): Criterion[] | null {
  const allowed = getAllowedRange(query, index, now);
  if (!allowed) return query;
  const chosenFrom = from ? toTime(from, '00:00:00', timeZone) : undefined;
  const chosenTo = to ? toTime(to, '23:59:59', timeZone) : undefined;

  // The end of the visitor, if it's inside the range of the block for sure.
  // Else the one of the block, where it's the narrowest.
  const start =
    chosenFrom !== undefined &&
    (!allowed.from || chosenFrom >= allowed.from.max)
      ? chosenFrom
      : allowed.from?.max;
  const end =
    chosenTo !== undefined && (!allowed.to || chosenTo <= allowed.to.min)
      ? chosenTo
      : allowed.to?.min;
  // The backend sorts the ends of a range, so it never finds this one empty.
  if (start !== undefined && end !== undefined && start > end) return null;

  // Two open ranges, one for each end, are the range between them.
  return [
    ...query.filter(
      (criterion) => criterion.i !== index || isExclusion(criterion),
    ),
    ...(start === undefined
      ? []
      : [{ i: index, o: LARGER_THAN, v: toPloneDate(start) }]),
    ...(end === undefined
      ? []
      : [{ i: index, o: LESS_THAN, v: toPloneDate(end) }]),
  ];
}

/* The query */

/**
 * Whether the block can have a filter on an index: not if its query looks for
 * the index in a way that the choices of the visitor can't narrow.
 */
export function canFilter(
  query: Criterion[],
  { field, kind }: Pick<FacetDefinition, 'field' | 'kind'>,
): boolean {
  if (kind === 'values') return getAllowedValues(query, field) !== undefined;
  if (kind === 'dateRange') {
    return getAllowedRange(query, field, Date.now()) !== undefined;
  }
  const last = criteriaOn(query, field).at(-1);
  return !last || [IS_TRUE, IS_FALSE].includes(last.o);
}

/** The criteria of the block: without any, it searches the whole site. */
export function getBlockQuery(querystring?: QuerystringParameter) {
  const query = (querystring?.query ?? []) as Criterion[];
  return query.length
    ? query
    : [{ i: 'path', o: `${OPERATION}string.path`, v: '/' }];
}

/**
 * The query of the block, narrowed to what the visitor chose: it never finds
 * content that the block's own query doesn't.
 *
 * The backend doesn't narrow a query that has several criteria on an index:
 * the last one replaces the others, and two ranges become one that has both.
 * So this gives it a single one with what they have in common. Returns `null`
 * if they have nothing in common, so there's nothing to search.
 */
export function narrowQuery({
  querystring,
  choices,
  facets,
  indexes = {},
  timeZone = 'UTC',
  now = Date.now(),
}: {
  querystring?: QuerystringParameter;
  choices: SearchChoices;
  facets: FacetDefinition[];
  indexes?: Partial<Record<string, IndexInfo>>;
  timeZone?: string;
  now?: number;
}): QuerystringParameter | null {
  const blockQuery = getBlockQuery(querystring);
  let query = blockQuery;

  const text = cleanText(choices.text);
  if (text) {
    // The catalog finds the content with all the words, so the words of the
    // visitor narrow the ones of the block.
    const blockText = criteriaOn(query, TEXT).at(-1);
    query = [
      ...query.filter(({ i }) => i !== TEXT),
      {
        i: TEXT,
        o: `${OPERATION}string.contains`,
        v: [cleanText(String(blockText?.v ?? '')), text]
          .filter(Boolean)
          .join(' '),
      },
    ];
  }

  for (const facet of facets) {
    const { field, kind } = facet;
    const value = choices.facets[field];
    if (!hasValue(value) || !canFilter(blockQuery, facet)) continue;

    if (kind === 'dateRange') {
      const narrowed = narrowDates(
        query,
        field,
        value as SearchDateRange,
        timeZone,
        now,
      );
      if (!narrowed) return null;
      query = narrowed;
      continue;
    }

    const rest = query.filter(
      (criterion) => criterion.i !== field || isExclusion(criterion),
    );
    if (kind === 'boolean') {
      if (criteriaOn(query, field).at(-1)?.o === IS_FALSE) return null;
      query = [...rest, { i: field, o: IS_TRUE, v: '' }];
      continue;
    }

    const allowed = getAllowedValues(query, field);
    const excluded = getExcludedValues(query, field);
    const values = (value as string[]).filter(
      (item) =>
        (!allowed || allowed.includes(item)) && !excluded.includes(item),
    );
    if (!values.length) return null;
    const operations = indexes[field]?.operations ?? [];
    const operation =
      ANY_OPERATIONS.find((name) => operations.includes(name)) ?? ANY;
    query = [...rest, { i: field, o: operation, v: values }];
  }

  const narrowed = { ...querystring, query } as QuerystringParameter;
  if (choices.sort) {
    narrowed.sort_on = choices.sort.replace(/^-/, '');
    narrowed.sort_order = choices.sort.startsWith('-')
      ? 'descending'
      : 'ascending';
  } else if (text) {
    // Without an order, the catalog gives the most relevant ones first.
    delete narrowed.sort_on;
    delete narrowed.sort_order;
  }
  return narrowed;
}

export type Indexes = GetQuerystringResponse['indexes'];
