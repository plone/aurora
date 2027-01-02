import { beforeEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import type { BlocksConfig, SearchFacetSettings } from '@plone/types';
import SearchBlockInfo from '@plone/blocks/Search';
import {
  getFieldOptions,
  getFilterProblem,
  getStarters,
  getSuitedTypes,
  offersMultiple,
  withField,
  withType,
} from './filters';
import { indexes } from './fixtures';

beforeEach(() => {
  config.set('blocks', {
    blocksConfig: { search: SearchBlockInfo },
  } as unknown as BlocksConfig);
});

const ids = (field: string) =>
  getSuitedTypes(field, indexes).map(({ id }) => id);

describe('the types that suit a field', () => {
  it('depend on what the index can search', () => {
    expect(ids('Subject')).toEqual(['selectFacet', 'checkboxFacet']);
    expect(ids('effective')).toEqual(['daterangeFacet']);
    expect(ids('isFolderish')).toEqual(['toggleFacet']);
  });

  it('are none for an index without values to choose from', () => {
    expect(ids('getId')).toEqual([]);
    expect(ids('gone')).toEqual([]);
  });
});

it('offers the fields that a filter can use, and the one it has', () => {
  const options = (current?: string) =>
    getFieldOptions(indexes, current).map(({ id }) => id);
  expect(options()).toEqual([
    'effective',
    'isFolderish',
    'modified',
    'Subject',
    'portal_type',
  ]);
  expect(options('getId')).toContain('getId');
});

describe('changing the field', () => {
  it('chooses a type for a new filter', () => {
    expect(withField({ '@id': '1' }, 'Subject', indexes)).toEqual({
      '@id': '1',
      field: 'Subject',
      type: 'checkboxFacet',
      multiple: true,
    });
  });

  it('keeps a type that suits the new field, and not the label', () => {
    expect(
      withField(
        { '@id': '1', field: 'Subject', title: 'Topic', type: 'selectFacet' },
        'portal_type',
        indexes,
      ),
    ).toEqual({ '@id': '1', field: 'portal_type', type: 'selectFacet' });
  });

  it('changes a type that does not suit the new field', () => {
    expect(
      withField(
        { '@id': '1', field: 'Subject', type: 'checkboxFacet', multiple: true },
        'effective',
        indexes,
      ),
    ).toEqual({ '@id': '1', field: 'effective', type: 'daterangeFacet' });
  });

  it('keeps the label that was there before the field', () => {
    expect(
      withField({ '@id': '1', title: 'Topic' }, 'Subject', indexes),
    ).toMatchObject({ title: 'Topic' });
  });
});

it('has one value in a dropdown, unless the block already has several', () => {
  const [dropdown] = getSuitedTypes('Subject', indexes);
  const facet = { '@id': '1', field: 'Subject', multiple: true };
  expect(withType(facet, dropdown)).toEqual({
    '@id': '1',
    field: 'Subject',
    type: 'selectFacet',
  });
  expect(offersMultiple({ type: 'selectFacet' })).toBe(false);
  expect(offersMultiple({ type: 'selectFacet', multiple: true })).toBe(true);
  expect(offersMultiple({ type: 'checkboxFacet' })).toBe(true);
  expect(offersMultiple({ type: 'daterangeFacet' })).toBe(false);
});

it('starts from the common filters that the site can have', () => {
  expect(getStarters(indexes)).toEqual(['portal_type', 'Subject', 'effective']);
  const { portal_type, effective } = indexes;
  expect(getStarters({ portal_type, effective })).toEqual([
    'portal_type',
    'effective',
  ]);
  expect(getStarters({})).toEqual([]);
});

describe('the problems of a filter', () => {
  const problem = (
    facets: Partial<SearchFacetSettings>[],
    position = 0,
    query: any[] = [],
    found = indexes,
  ) =>
    getFilterProblem(facets as SearchFacetSettings[], position, found, {
      query,
    });
  const topic = { field: 'Subject', type: 'checkboxFacet' };

  it('are none for a filter that visitors see', () => {
    expect(problem([topic])).toBeUndefined();
  });

  it('are a field that is missing, or that the site has not', () => {
    expect(problem([{}])).toBe('noField');
    expect(problem([{ field: 'gone' }])).toBe('unknownField');
  });

  it('wait for the fields of the site', () => {
    expect(problem([{ field: 'gone' }], 0, [], {})).toBeUndefined();
  });

  it('are a field that another filter has, for the second one', () => {
    expect(problem([topic, topic], 0)).toBeUndefined();
    expect(problem([topic, topic], 1)).toBe('repeated');
  });

  it('are a type for other fields', () => {
    expect(problem([{ field: 'effective', type: 'checkboxFacet' }])).toBe(
      'unsuited',
    );
  });

  it('are a query that the filter cannot narrow', () => {
    const o = 'plone.app.querystring.operation.selection.all';
    expect(problem([topic], 0, [{ i: 'Subject', o, v: ['Finance'] }])).toBe(
      'inQuery',
    );
  });
});
