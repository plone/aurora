import { describe, expect, it } from 'vitest';
import { migrateLegacyListingQuery } from './querystring';

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['News Item'],
  },
];

describe('migrateLegacyListingQuery', () => {
  it('moves the query and its options of old listings into `querystring`', () => {
    expect(
      migrateLegacyListingQuery([
        { type: 'p', children: [{ text: 'Intro' }] },
        {
          type: 'ploneBlock',
          '@type': 'listing',
          id: 'listing',
          headline: 'News',
          query,
          sort_on: 'effective',
          sort_order: true,
          b_size: '5',
          offset: 2,
          children: [{ text: '' }],
        },
      ]),
    ).toEqual([
      { type: 'p', children: [{ text: 'Intro' }] },
      {
        type: 'ploneBlock',
        '@type': 'listing',
        id: 'listing',
        headline: 'News',
        querystring: {
          query,
          sort_on: 'effective',
          sort_order: true,
          b_size: '5',
          offset: 2,
        },
        children: [{ text: '' }],
      },
    ]);
  });

  it('migrates listings nested in other nodes', () => {
    const [group] = migrateLegacyListingQuery([
      {
        type: 'column_group',
        children: [{ children: [{ '@type': 'listing', query }] }],
      },
    ]) as any[];

    expect(group.children[0].children[0]).toEqual({
      '@type': 'listing',
      querystring: { query },
    });
  });

  it('leaves listings with a `querystring` as they are', () => {
    const listing = {
      '@type': 'listing',
      querystring: { query },
      query: [],
    };

    expect(migrateLegacyListingQuery([listing])).toEqual([listing]);
  });
});
