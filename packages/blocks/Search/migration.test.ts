import { describe, expect, it } from 'vitest';
import { migrateSearchBlocks, migrateSearchData } from './migration';

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['Document'],
  },
];

// A block as Volto saves it, with all of its settings.
const volto = {
  '@type': 'search',
  headline: 'Publications',
  query: { query, sort_on: 'effective', sort_order: 'descending', b_size: '5' },
  facetsTitle: 'Narrow it down',
  facets: [
    {
      '@id': 'a',
      title: 'Topic',
      field: { label: 'Tag', value: 'Subject' },
      type: 'checkboxFacet',
      multiple: true,
      hidden: false,
      advanced: false,
    },
    { '@id': 'b', title: 'Type', field: 'portal_type', advanced: true },
    { '@id': 'c', field: { value: 'review_state' }, hidden: true },
    { '@id': 'd', field: 'Creator', hidden: true, advanced: true },
  ],
  showSearchInput: true,
  showSearchButton: false,
  searchButtonLabel: 'Find',
  searchInputPrompt: 'What are you looking for?',
  showSortOn: true,
  sortOnOptions: ['effective', { value: 'sortable_title', label: 'Title' }],
  showTotalResults: false,
  availableViews: ['default', 'summary'],
  listingBodyTemplate: 'summary',
  variation: 'facetsTopSide',
};

describe('migrateSearchData', () => {
  it('converts the data of Volto', () => {
    const { query: voltoQuery, ...kept } = volto;
    expect(migrateSearchData(volto)).toEqual({
      ...kept,
      showSearchButton: undefined,
      showSearchInput: undefined,
      searchInputPrompt: undefined,
      searchButtonLabel: undefined,
      showSortOn: undefined,
      querystring: voltoQuery,
      facets: [
        {
          '@id': 'a',
          title: 'Topic',
          field: 'Subject',
          type: 'checkboxFacet',
          multiple: true,
        },
        {
          '@id': 'b',
          title: 'Type',
          field: 'portal_type',
          visibility: 'advanced',
        },
        { '@id': 'c', field: 'review_state', visibility: 'hidden' },
        { '@id': 'd', field: 'Creator', visibility: 'hidden' },
      ],
      sortOnOptions: ['effective', 'sortable_title'],
    });
  });

  it('leaves data that is already converted as it is', () => {
    const migrated = migrateSearchData(volto);
    expect(migrateSearchData(migrated)).toEqual(migrated);
  });

  it('has sort orders only if Volto shows them', () => {
    for (const showSortOn of [undefined, false]) {
      const data = { ...volto, showSortOn };
      expect(migrateSearchData(data)).not.toHaveProperty('sortOnOptions');
    }
    expect(
      migrateSearchData({ query: { query }, sortOnOptions: ['effective'] }),
    ).toEqual({ querystring: { query } });
  });

  it('has views only if Volto shows the switch, which needs two', () => {
    expect(
      migrateSearchData({ query: { query }, availableViews: ['summary'] }),
    ).toEqual({ querystring: { query } });
    // Also the ones that the site doesn't have.
    expect(
      migrateSearchData({ ...volto, availableViews: ['cards', 'summary'] })
        .availableViews,
    ).toEqual(['cards', 'summary']);
    expect(migrateSearchData({ availableViews: ['summary'] })).toEqual({
      availableViews: ['summary'],
    });
  });

  it('takes a block without settings, and facets without an id', () => {
    expect(migrateSearchData({ '@type': 'search' })).toEqual({
      '@type': 'search',
    });
    expect(
      migrateSearchData({
        '@type': 'search',
        facets: [{ field: 'Subject' }, null, {}],
      }).facets,
    ).toEqual([{ '@id': 'Subject', field: 'Subject' }, { '@id': '2' }]);
  });

  it('keeps what it does not know', () => {
    expect(
      migrateSearchData({
        '@type': 'search',
        variation: 'ours',
        listingBodyTemplate: 'cards',
        styles: { backgroundColor: 'grey' },
      }),
    ).toEqual({
      '@type': 'search',
      variation: 'ours',
      listingBodyTemplate: 'cards',
      styles: { backgroundColor: 'grey' },
    });
  });
});

it('converts the search blocks at any depth, and nothing else', () => {
  const listing = { type: 'ploneBlock', '@type': 'listing', query };
  expect(
    migrateSearchBlocks([
      listing,
      {
        type: 'grid',
        children: [{ type: 'ploneBlock', '@type': 'search', query: { query } }],
      },
    ]),
  ).toEqual([
    listing,
    {
      type: 'grid',
      children: [
        { type: 'ploneBlock', '@type': 'search', querystring: { query } },
      ],
    },
  ]);
});
