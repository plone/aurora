import { beforeEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import type { BlocksConfig, QuerystringIndexInfo } from '@plone/types';
import SearchBlockInfo from './index';
import {
  getIndexKinds,
  getSortLabel,
  getSortOptions,
  getUsableFacets,
} from './indexes';

const op = (name: string) => `plone.app.querystring.operation.${name}`;
const indexes: Record<string, QuerystringIndexInfo> = {
  Subject: {
    title: 'Tag',
    operations: [op('selection.any')],
    values: {},
    vocabulary: 'plone.app.vocabularies.Keywords',
  },
  effective: { title: 'Effective date', operations: [op('date.between')] },
  isFolderish: { title: 'Folderish', operations: [op('boolean.isTrue')] },
  getId: { title: 'Short name', operations: [op('string.is')], values: {} },
  Title: { title: 'Title' },
  sortable_title: { title: 'Sortable Title' },
  getObjPositionInParent: { title: 'Order in folder' },
};

beforeEach(() => {
  config.set('blocks', {
    blocksConfig: { search: SearchBlockInfo },
  } as unknown as BlocksConfig);
});

describe('getIndexKinds', () => {
  it('says what a visitor can choose in a filter on the index', () => {
    expect(getIndexKinds(indexes.Subject)).toEqual(['values']);
    expect(getIndexKinds(indexes.effective)).toEqual(['dateRange']);
    expect(getIndexKinds(indexes.isFolderish)).toEqual(['boolean']);
    expect(getIndexKinds(indexes.getId)).toEqual([]);
    expect(getIndexKinds(undefined)).toEqual([]);
  });
});

describe('getUsableFacets', () => {
  const data = {
    facets: [
      { '@id': '1', field: 'Subject' },
      { '@id': '2', field: 'gone' },
    ],
  };
  const fields = (...args: Parameters<typeof getUsableFacets>) =>
    getUsableFacets(...args).map(({ field }) => field);

  it('leaves out the fields that the site has not', () => {
    expect(fields(data, indexes)).toEqual(['Subject']);
  });

  it('keeps all of them if the indexes are not known', () => {
    expect(fields(data, {})).toEqual(['Subject', 'gone']);
  });
});

describe('the orders', () => {
  const t = (key: string, options?: Record<string, unknown>) =>
    [key.replace('blocks.search.sort.', ''), options?.title]
      .filter(Boolean)
      .join(': ');
  const labels = (names: string[], severalDates = false) =>
    getSortOptions(names, indexes).map((option) =>
      getSortLabel(option, t, severalDates),
    );

  it('are both directions of each index, with the newest first', () => {
    expect(labels(['effective', 'sortable_title'])).toEqual([
      'newest',
      'oldest',
      'ascending: Title',
      'descending: Title',
    ]);
  });

  it('name the date if there are several', () => {
    expect(labels(['effective'], true)).toEqual([
      'date-descending: Effective date',
      'date-ascending: Effective date',
    ]);
  });

  it('are not alphabetical for the order in the folder', () => {
    expect(labels(['getObjPositionInParent'])).toEqual([
      'position-ascending: Order in folder',
      'position-descending: Order in folder',
    ]);
  });
});
