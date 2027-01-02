import { describe, expect, it } from 'vitest';
import type { FacetDefinition } from './address';
import { canFilter, cleanText, getFacetOptions, narrowQuery } from './query';

const op = (name: string) => `plone.app.querystring.operation.${name}`;
const any = (i: string, v: string[]) => ({ i, o: op('selection.any'), v });
const none = (i: string, v: string[]) => ({ i, o: op('selection.none'), v });

const facets: FacetDefinition[] = [
  { field: 'Subject', kind: 'values', multiple: true },
  { field: 'portal_type', kind: 'values', multiple: true },
  { field: 'effective', kind: 'dateRange', multiple: false },
  { field: 'isFolderish', kind: 'boolean', multiple: false },
];

// Noon in UTC.
const now = Date.parse('2027-01-02T12:00:00Z');

/** The criteria of a search, or `null` if it can't find anything. */
const narrow = (
  query: any[],
  choices: { text?: string; sort?: string; facets?: Record<string, any> },
  options: Record<string, any> = {},
) =>
  narrowQuery({
    querystring: { query },
    choices: { text: '', sort: '', view: '', facets: {}, ...choices },
    facets,
    now,
    ...options,
  })?.query ?? null;

describe('the block query', () => {
  it('is the one of the block without choices', () => {
    const query = [any('portal_type', ['Document'])];
    expect(narrow(query, {})).toEqual(query);
  });

  it('is the whole site without criteria', () => {
    expect(narrow([], {})).toEqual([
      { i: 'path', o: op('string.path'), v: '/' },
    ]);
  });
});

describe('the values', () => {
  it('adds the chosen values to the criteria', () => {
    expect(
      narrow([any('portal_type', ['Document'])], {
        facets: { Subject: ['a', 'b'] },
      }),
    ).toEqual([any('portal_type', ['Document']), any('Subject', ['a', 'b'])]);
  });

  it('keeps the values that the block allows, in one criterion', () => {
    expect(
      narrow([any('portal_type', ['Document', 'Event'])], {
        facets: { portal_type: ['Event', 'File'] },
      }),
    ).toEqual([any('portal_type', ['Event'])]);
  });

  it('finds nothing with only values that the block does not allow', () => {
    expect(
      narrow([any('portal_type', ['Document'])], {
        facets: { portal_type: ['File'] },
      }),
    ).toBeNull();
  });

  it('narrows the last criterion, the one that the backend uses', () => {
    const query = [any('Subject', ['a', 'b']), any('Subject', ['b', 'c'])];
    expect(narrow(query, { facets: { Subject: ['a'] } })).toBeNull();
    expect(narrow(query, { facets: { Subject: ['c'] } })).toEqual([
      any('Subject', ['c']),
    ]);
  });

  it('keeps the exclusions of the block', () => {
    const query = [none('portal_type', ['File'])];
    expect(
      narrow(query, { facets: { portal_type: ['File', 'Event'] } }),
    ).toEqual([...query, any('portal_type', ['Event'])]);
    expect(narrow(query, { facets: { portal_type: ['File'] } })).toBeNull();
  });

  it('ignores a filter on a criterion that values cannot narrow', () => {
    const query = [{ i: 'Subject', o: op('selection.all'), v: ['a', 'b'] }];
    expect(canFilter(query, facets[0])).toBe(false);
    expect(narrow(query, { facets: { Subject: ['a'] } })).toEqual(query);
  });

  it('uses the operation that the index has', () => {
    expect(
      narrow(
        [],
        { facets: { Subject: ['a'] } },
        { indexes: { Subject: { operations: [op('list.contains')] } } },
      )?.at(-1),
    ).toEqual({ i: 'Subject', o: op('list.contains'), v: ['a'] });
  });

  it('ignores a choice for what is not a filter', () => {
    const query = [any('portal_type', ['Document'])];
    expect(narrow(query, { facets: { review_state: ['private'] } })).toEqual(
      query,
    );
  });
});

describe('a yes', () => {
  it('asks for it, and finds nothing if the block asks for the contrary', () => {
    const isTrue = { i: 'isFolderish', o: op('boolean.isTrue'), v: '' };
    const isFalse = { i: 'isFolderish', o: op('boolean.isFalse'), v: '' };
    const chosen = { facets: { isFolderish: true } };
    expect(narrow([any('Subject', ['a'])], chosen)).toEqual([
      any('Subject', ['a']),
      isTrue,
    ]);
    expect(narrow([isTrue], chosen)).toEqual([isTrue]);
    expect(narrow([isFalse], chosen)).toBeNull();
    expect(narrow([isFalse], { facets: { isFolderish: false } })).toEqual([
      isFalse,
    ]);
  });
});

describe('the text', () => {
  const contains = (v: string) => ({
    i: 'SearchableText',
    o: op('string.contains'),
    v,
  });

  it('adds the words to the ones of the block', () => {
    expect(narrow([contains('report')], { text: 'annual' })).toEqual([
      contains('report annual'),
    ]);
  });

  it('gives the most relevant first, without an order', () => {
    const querystring = { query: [], sort_on: 'effective', sort_order: true };
    const search = (text: string, sort = '') =>
      narrowQuery({
        querystring,
        choices: { text, sort, view: '', facets: {} },
        facets: [],
      });
    expect(search('')).toMatchObject({ sort_on: 'effective' });
    expect(search('zebra')).not.toHaveProperty('sort_on');
    expect(search('zebra', '-created')).toMatchObject({
      sort_on: 'created',
      sort_order: 'descending',
    });
    expect(search('', 'sortable_title')).toMatchObject({
      sort_on: 'sortable_title',
      sort_order: 'ascending',
    });
  });

  it.each([
    ['zebra and', 'zebra'],
    ['bread AND butter or jam', 'bread butter jam'],
    ['"bread and butter"', '"bread and butter"'],
    ['the "annual report', 'the annual report'],
    ['“annual report” 2026', '"annual report" 2026'],
    ['"', ''],
    ['""', ''],
    ['(zebra)', 'zebra'],
    ['what?*', 'what'],
    ['  two   words ', 'two words'],
    ['sand', 'sand'],
  ])('cleans %s', (text, cleaned) => {
    expect(cleanText(text)).toBe(cleaned);
  });
});

describe('the dates', () => {
  const date = (name: string, v: any = '') => ({
    i: 'effective',
    o: op(`date.${name}`),
    v,
  });
  const from = (v: string) => date('largerThan', v);
  const to = (v: string) => date('lessThan', v);
  const choose = (query: any[], start: string, end: string, options = {}) =>
    narrow(query, { facets: { effective: { from: start, to: end } } }, options);
  const others = [any('Subject', ['a'])];

  it('takes both ends, or one', () => {
    expect(choose(others, '2026-01-01', '2026-01-31')).toEqual([
      ...others,
      from('2026-01-01T00:00:00Z'),
      to('2026-01-31T23:59:59Z'),
    ]);
    expect(choose(others, '2026-01-01', '')).toEqual([
      ...others,
      from('2026-01-01T00:00:00Z'),
    ]);
    expect(choose(others, '', '2026-01-31')).toEqual([
      ...others,
      to('2026-01-31T23:59:59Z'),
    ]);
  });

  it('starts and ends the days in the time zone of the site', () => {
    expect(
      choose(others, '2026-03-29', '2026-03-29', { timeZone: 'Europe/Madrid' }),
    ).toEqual([
      ...others,
      // The clocks change on that day.
      from('2026-03-28T23:00:00Z'),
      to('2026-03-29T21:59:59Z'),
    ]);
  });

  it('finds nothing in a range that ends before it starts', () => {
    expect(choose(others, '2026-02-01', '2026-01-01')).toBeNull();
  });

  it('stays inside the range of the block', () => {
    const query = [date('between', ['2026-01-01', '2026-12-31'])];
    expect(choose(query, '2025-01-01', '2027-12-31')).toEqual([
      from('2026-01-01T00:00:00Z'),
      to('2026-12-31T00:00:00Z'),
    ]);
    expect(choose(query, '2026-05-01', '')).toEqual([
      from('2026-05-01T00:00:00Z'),
      to('2026-12-31T00:00:00Z'),
    ]);
    expect(choose(query, '2027-05-01', '')).toBeNull();
    expect(choose(query, '', '2025-05-01')).toBeNull();
  });

  it('joins the ranges of the block as the backend does', () => {
    // An open start and an open end are the range between them.
    expect(
      choose([from('2026-01-01'), to('2026-12-31')], '2025-01-01', ''),
    ).toEqual([from('2026-01-01T00:00:00Z'), to('2026-12-31T00:00:00Z')]);
    // Two open ends start at the first of them.
    expect(
      choose([from('2026-06-01'), from('2026-01-01')], '2025-01-01', ''),
    ).toEqual([from('2026-01-01T00:00:00Z')]);
  });

  it('stays after now, for what comes', () => {
    const query = [date('afterToday')];
    expect(choose(query, '2026-01-01', '')).toEqual([
      from('2027-01-02T12:00:00Z'),
    ]);
    expect(choose(query, '2027-01-03', '')).toEqual([
      from('2027-01-03T00:00:00Z'),
    ]);
    expect(choose(query, '', '2027-01-01')).toBeNull();
  });

  // The backend doesn't tell the time zone of its days.
  it('stays inside the relative days of the block in any time zone', () => {
    // From the midnight of today to the one 30 days from now.
    const query = [date('lessThanRelativeDate', '30')];
    const first = Date.parse('2027-01-02T00:00:00Z');
    const last = Date.parse('2027-02-01T23:59:59Z');
    const hours = 60 * 60 * 1000;
    const [start, end] = choose(query, '2020-01-01', '2030-01-01')!;
    expect(Date.parse(start.v as string)).toBe(first + 14 * hours);
    expect(Date.parse(end.v as string)).toBe(last - 14 * hours);
    expect(choose(query, '2027-01-10', '2027-01-20')).toEqual([
      from('2027-01-10T00:00:00Z'),
      to('2027-01-20T23:59:59Z'),
    ]);
  });

  it('ignores a filter on a criterion that is not a range', () => {
    const query = [date('largerThan', 'yesterday-ish')];
    expect(canFilter(query, facets[2])).toBe(false);
    expect(choose(query, '2020-01-01', '')).toEqual(query);
  });
});

describe('getFacetOptions', () => {
  const index = {
    values: {
      zebra: { title: 'Zebra' },
      published: { title: 'Published [published]' },
      ant: { title: 'Ant' },
    },
  };
  const values = (...args: Parameters<typeof getFacetOptions>) =>
    getFacetOptions(...args).map(({ value }) => value);

  it('keeps the order of the site, and its titles without the id', () => {
    expect(getFacetOptions([], 'Subject', index, [])).toEqual([
      { value: 'zebra', label: 'Zebra' },
      { value: 'published', label: 'Published' },
      { value: 'ant', label: 'Ant' },
    ]);
  });

  it('has only the values that the block can find, and the chosen ones', () => {
    const query = [any('Subject', ['ant', 'zebra']), none('Subject', ['ant'])];
    expect(values(query, 'Subject', index, [])).toEqual(['zebra']);
    expect(getFacetOptions(query, 'Subject', index, ['ant', 'x'])).toEqual([
      { value: 'zebra', label: 'Zebra' },
      { value: 'ant', label: 'Ant' },
      { value: 'x', label: 'x' },
    ]);
  });

  it('has the values of the block for an index without a list of them', () => {
    expect(values([any('Creator', ['ana'])], 'Creator', {}, [])).toEqual([
      'ana',
    ]);
    expect(values([], 'Creator', undefined, [])).toEqual([]);
  });
});
