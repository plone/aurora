import { describe, expect, it } from 'vitest';
import {
  getChosen,
  getNames,
  getParameterName,
  getSearchHref,
  readAddress,
  toDay,
  type FacetDefinition,
} from './address';

const facets: FacetDefinition[] = [
  { field: 'Subject', kind: 'values', multiple: true },
  { field: 'portal_type', kind: 'values', multiple: false },
  { field: 'effective', kind: 'dateRange', multiple: false },
  { field: 'isFolderish', kind: 'boolean', multiple: false },
];

const nothing = {
  text: '',
  sort: '',
  view: '',
  facets: {
    Subject: [],
    portal_type: [],
    effective: { from: '', to: '' },
    isFolderish: false,
  },
};

const read = (
  search: string,
  options: { several?: boolean; readPlain?: boolean; blockId?: string } = {},
) =>
  readAddress(new URLSearchParams(search), {
    blockId: 'b-1',
    several: false,
    readPlain: true,
    facets,
    sortOptions: ['effective', '-effective'],
    views: ['summary'],
    ...options,
  });

describe('readAddress', () => {
  it('reads a parameter for each field', () => {
    expect(
      read(
        'SearchableText=annual+report&Subject=a&Subject=b&portal_type=Document' +
          '&effective.from=2026-01-01&isFolderish=true&sort=-effective',
      ).choices,
    ).toEqual({
      text: 'annual report',
      sort: '-effective',
      view: '',
      facets: {
        Subject: ['a', 'b'],
        portal_type: ['Document'],
        effective: { from: '2026-01-01', to: '' },
        isFolderish: true,
      },
    });
  });

  it('takes one value for a filter with one, and no value twice', () => {
    const { choices } = read(
      'portal_type=Document&portal_type=Event&Subject=a&Subject=a&Subject=',
    );
    expect(choices.facets.portal_type).toEqual(['Document']);
    expect(choices.facets.Subject).toEqual(['a']);
  });

  it('ignores a date and a sort order that it does not know', () => {
    expect(
      read('effective.from=soon&effective.to=2026-02-31&sort=Creator').choices,
    ).toEqual(nothing);
  });

  it('reads a view that the block offers, and ignores any other', () => {
    expect(read('view=summary').choices.view).toBe('summary');
    expect(read('view=cards').choices.view).toBe('');
    expect(read('view=cards').otherParams).toEqual([]);
    expect(
      read('view_b_1=summary&view=x', { several: true, readPlain: false }),
    ).toMatchObject({
      choices: { view: 'summary' },
      otherParams: [['view', 'x']],
    });
  });

  it('leaves the parameters of others apart, and drops its own page', () => {
    const { choices, otherParams } = read(
      'review_state=private&utm=x&page=3&Subject=a',
    );
    expect(choices).toEqual({
      ...nothing,
      facets: { ...nothing.facets, Subject: ['a'] },
    });
    expect(otherParams).toEqual([
      ['review_state', 'private'],
      ['utm', 'x'],
    ]);
  });

  it('reads the parameters with its id when the page has several', () => {
    const { choices, otherParams } = read(
      'Subject_b_1=a&effective.to_b_1=2026-01-01&Subject_other=c&page_b_1=2',
      { several: true },
    );
    expect(choices.facets).toEqual({
      ...nothing.facets,
      Subject: ['a'],
      effective: { from: '', to: '2026-01-01' },
    });
    expect(otherParams).toEqual([['Subject_other', 'c']]);
  });

  it('gives an address without an id to the first block only', () => {
    const search = 'Subject=a';
    expect(read(search, { several: true }).choices.facets.Subject).toEqual([
      'a',
    ]);
    const second = read(search, { several: true, readPlain: false });
    expect(second.choices).toEqual(nothing);
    expect(second.otherParams).toEqual([['Subject', 'a']]);
  });
});

describe('the addresses of Volto', () => {
  const volto = (query: unknown, rest = '') =>
    read(`query=${encodeURIComponent(JSON.stringify(query))}${rest}`);

  it('reads the criteria, the text and the order', () => {
    const { choices, otherParams } = volto(
      [
        { i: 'SearchableText', o: 'paqo.string.contains', v: 'report' },
        { i: 'Subject', o: 'paqo.selection.any', v: ['a', 'b'] },
        { i: 'portal_type', o: 'paqo.selection.any', v: 'Document' },
        {
          i: 'effective',
          o: 'paqo.date.between',
          v: ['2026-01-01T00:00:00.000Z', null],
        },
        { i: 'isFolderish', o: 'paqo.boolean.isTrue', v: '' },
      ],
      '&sort_on=effective&sort_order=descending&b_size=10&limit=5&depth=1',
    );
    expect(choices).toEqual({
      text: 'report',
      sort: '-effective',
      view: '',
      facets: {
        Subject: ['a', 'b'],
        portal_type: ['Document'],
        effective: { from: '2026-01-01', to: '' },
        isFolderish: true,
      },
    });
    // The next address is a readable one.
    expect(otherParams).toEqual([]);
  });

  it('ignores the criteria on what is not a filter of the block', () => {
    expect(
      volto([
        { i: 'path', o: 'paqo.string.absolutePath', v: '/private' },
        { i: 'review_state', o: 'paqo.selection.any', v: ['private'] },
      ]).choices,
    ).toEqual(nothing);
  });

  it.each(['query=nonsense', 'query={}', 'query=[1,null]', 'query=null'])(
    'reads nothing from %s',
    (search) => {
      expect(read(search).choices).toEqual(nothing);
    },
  );
});

describe('the address of a search', () => {
  const state = (several = false) => ({
    path: '/publications',
    names: getNames('b-1', several),
    otherParams: [['utm', 'x']] as Array<[string, string]>,
    facets: facets.map(({ field }) => ({
      field,
      name: getParameterName(field, 'b-1', several),
    })),
  });
  const choices = {
    text: ' annual report ',
    sort: '-effective',
    view: '',
    facets: {
      Subject: ['a', 'b & c'],
      portal_type: [],
      effective: { from: '2026-01-01', to: '' },
      isFolderish: true,
    },
  };

  it('has what the visitor chose, without a page', () => {
    expect(getSearchHref(state(), choices)).toBe(
      '/publications?utm=x&SearchableText=annual+report&Subject=a' +
        '&Subject=b+%26+c&effective.from=2026-01-01&isFolderish=true' +
        '&sort=-effective',
    );
  });

  it.each([false, true])('can be read back (several: %s)', (several) => {
    const href = getSearchHref(state(several), choices);
    const result = read(href.split('?')[1], { several });
    expect(result.choices).toEqual({ ...choices, text: 'annual report' });
    expect(result.otherParams).toEqual([['utm', 'x']]);
  });

  it('is the one of the page without choices', () => {
    expect(getSearchHref({ ...state(), otherParams: [] }, nothing)).toBe(
      '/publications',
    );
  });
});

it('reads the day of a date', () => {
  expect(toDay('2026-11-20')).toBe('2026-11-20');
  expect(toDay('2026-11-20T10:00:00Z')).toBe('2026-11-20');
  expect(toDay('2026-13-20')).toBe('');
  expect(toDay(null)).toBe('');
});

it('gives each chosen value without it', () => {
  const choices = {
    ...nothing,
    facets: {
      ...nothing.facets,
      Subject: ['a', 'b'],
      effective: { from: '2026-01-01', to: '' },
    },
  };
  const chosen = getChosen(
    {
      facets: facets.map((facet) => ({
        ...facet,
        title: facet.field,
        options: [{ value: 'a', label: 'Apples' }],
      })),
    } as any,
    choices,
  );
  expect(chosen.map(({ label }) => label)).toEqual([
    'Apples',
    'b',
    'effective',
  ]);
  expect(chosen[0].without.facets.Subject).toEqual(['b']);
  expect(chosen[2].without.facets).toEqual({
    ...choices.facets,
    effective: { from: '', to: '' },
  });
});
