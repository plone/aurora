import { beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import install from '..';
import { loadListings } from '../Listing/loadListings';
import { loadSearchBlocks } from './loadSearchBlocks';

const op = (name: string) => `plone.app.querystring.operation.${name}`;
const query = [
  { i: 'portal_type', o: op('selection.any'), v: ['Document', 'Event'] },
];

beforeAll(() => {
  config.settings.apiPath = 'http://localhost:8080/Plone';
  config.set('blocks', {});
  install(config);
});

const indexes = {
  Title: { title: 'Title', operations: [op('string.contains')] },
  portal_type: {
    title: 'Type',
    operations: [op('selection.any')],
    values: {
      Document: { title: 'Page' },
      Event: { title: 'Event' },
      File: { title: 'File' },
    },
  },
  Creator: { title: 'Creator', operations: [op('selection.any')], values: {} },
  effective: {
    title: 'Publication date',
    operations: [op('date.between'), op('date.largerThan')],
    values: {},
  },
};

const search = (extra = {}) => ({
  type: 'ploneBlock',
  '@type': 'search',
  id: 'search-1',
  querystring: { query, b_size: 10 },
  facets: [
    { '@id': '1', field: 'portal_type', type: 'checkboxFacet', multiple: true },
    { '@id': '2', field: 'effective', title: 'Date', type: 'daterangeFacet' },
    {
      '@id': '3',
      field: 'Creator',
      type: 'checkboxFacet',
      visibility: 'hidden',
    },
  ],
  ...extra,
});

const makeClient = () => ({
  querystringSearch: vi.fn().mockResolvedValue({
    data: {
      items: [{ '@id': 'http://localhost:8080/Plone/a', title: 'A' }],
      items_total: 25,
    },
  }),
  getQuerystring: vi.fn().mockResolvedValue({
    data: {
      indexes,
      sortable_indexes: {
        effective: indexes.effective,
        sortable_title: { title: 'Sortable Title', operations: [] },
      },
    },
  }),
  getSite: vi
    .fn()
    .mockResolvedValue({ data: { 'plone.portal_timezone': 'Europe/Madrid' } }),
});

const makeArgs = (blocks: any[], path: string, cli = makeClient()): any => ({
  cli,
  content: {
    '@id': 'http://localhost:8080/Plone/page',
    blocks: { main: { '@type': 'plate', value: blocks } },
  },
  request: new Request(`http://localhost:3000${path}`),
  path: '/page',
  locale: 'de',
});

describe('loadSearchBlocks', () => {
  it('fills in the results and the filters', async () => {
    const block: any = search();
    const args = makeArgs([block], '/page');
    await loadSearchBlocks(args);

    expect(args.cli.getQuerystring).toHaveBeenCalledWith({
      path: 'http://localhost:8080/Plone/page',
      language: 'de',
    });
    expect(args.cli.querystringSearch).toHaveBeenCalledOnce();
    expect(args.cli.getSite).not.toHaveBeenCalled();
    expect(block.items).toEqual([{ '@id': '/a', title: 'A' }]);
    expect(block.pagination).toMatchObject({
      page: 1,
      total: 25,
      pageKey: 'page',
      search: '',
    });
    // `Creator` has no values in the address, where it can only be.
    expect(block.search.facets).toMatchObject([
      {
        field: 'portal_type',
        title: 'Type',
        name: 'portal_type',
        options: [
          { value: 'Document', label: 'Page' },
          { value: 'Event', label: 'Event' },
        ],
      },
      { field: 'effective', title: 'Date', value: { from: '', to: '' } },
    ]);
  });

  it('searches for what is in the address', async () => {
    const block: any = search();
    const args = makeArgs(
      [block],
      '/page.data?_routes=root&SearchableText=zebra&portal_type=Event' +
        '&portal_type=File&review_state=private&effective.from=2026-01-01&page=2',
    );
    await loadSearchBlocks(args);

    expect(args.cli.querystringSearch).toHaveBeenCalledWith({
      query: [
        { i: 'SearchableText', o: op('string.contains'), v: 'zebra' },
        { i: 'portal_type', o: op('selection.any'), v: ['Event'] },
        {
          i: 'effective',
          o: op('date.largerThan'),
          v: '2025-12-31T23:00:00Z',
        },
      ],
      b_size: 10,
      b_start: 10,
      path: 'http://localhost:8080/Plone/page',
      post: true,
    });
    expect(block.search.otherParams).toEqual([['review_state', 'private']]);
    expect(block.pagination.page).toBe(2);
  });

  it('links the pages of an address of Volto to a readable one', async () => {
    const block: any = search();
    const voltoQuery = JSON.stringify([
      { i: 'portal_type', o: 'paqo.selection.any', v: ['Event'] },
    ]);
    await loadSearchBlocks(
      makeArgs([block], `/page?query=${encodeURIComponent(voltoQuery)}`),
    );
    expect(block.pagination.search).toBe('portal_type=Event');
  });

  it('does not search if nothing can be found', async () => {
    const block: any = search();
    const args = makeArgs([block], '/page?portal_type=File');
    await loadSearchBlocks(args);
    expect(args.cli.querystringSearch).not.toHaveBeenCalled();
    expect(block.items).toEqual([]);
    expect(block.search.failed).toBeUndefined();
    // The visitor can see it and remove it.
    expect(block.search.facets[0].options.at(-1)).toEqual({
      value: 'File',
      label: 'File',
    });
  });

  it('says that a search failed', async () => {
    const block: any = search();
    const cli = makeClient();
    cli.querystringSearch.mockRejectedValue(new Error('no'));
    await loadSearchBlocks(makeArgs([block], '/page', cli));
    expect(block.search.failed).toBe(true);
    expect(block.pagination).toBeUndefined();
  });

  it('searches without the titles of the indexes', async () => {
    const block: any = search();
    const cli = makeClient();
    cli.getQuerystring.mockRejectedValue(new Error('no'));
    await loadSearchBlocks(makeArgs([block], '/page?portal_type=Event', cli));
    expect(block.items).toHaveLength(1);
    expect(block.search.facets[0]).toMatchObject({
      title: 'portal_type',
      options: [
        { value: 'Document', label: 'Document' },
        { value: 'Event', label: 'Event' },
      ],
    });
  });

  it('finds the values that the backend does not list', async () => {
    const block: any = search({
      querystring: { query, b_size: 10, sort_on: 'effective', limit: 5 },
      facets: [{ '@id': '3', field: 'Creator', type: 'checkboxFacet' }],
    });
    const cli = makeClient();
    cli.querystringSearch.mockImplementation(async (args: any) => ({
      data: args.metadata_fields
        ? {
            items: [
              { '@id': '/b', Creator: 'zoe' },
              { '@id': '/c', Creator: ['Ana', 'zoe'] },
              { '@id': '/d', Creator: null },
            ],
            items_total: 3,
          }
        : { items: [], items_total: 0 },
    }));
    await loadSearchBlocks(makeArgs([block], '/page?Creator=zoe', cli));
    // In the content of the block, and not only in what the visitor chose.
    expect(cli.querystringSearch).toHaveBeenCalledWith({
      query,
      depth: undefined,
      b_size: 500,
      metadata_fields: ['Creator'],
      path: 'http://localhost:8080/Plone/page',
      post: true,
    });
    expect(block.search.facets[0].options).toEqual([
      { value: 'Ana', label: 'Ana' },
      { value: 'zoe', label: 'zoe' },
    ]);
    expect(block.search.failed).toBeUndefined();
  });

  it('offers both directions of each sort order', async () => {
    const block: any = search({
      showSortOn: true,
      sortOnOptions: ['effective', 'sortable_title'],
    });
    const args = makeArgs([block], '/page?sort=sortable_title');
    await loadSearchBlocks(args);
    expect(block.search.sortOptions).toEqual([
      { value: '-effective', title: 'Publication date', isDate: true },
      { value: 'effective', title: 'Publication date', isDate: true },
      { value: 'sortable_title', title: 'Title', isDate: false },
      { value: '-sortable_title', title: 'Title', isDate: false },
    ]);
    expect(args.cli.querystringSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        sort_on: 'sortable_title',
        sort_order: 'ascending',
      }),
    );
  });

  it('gives each block with results its own parameters', async () => {
    const first: any = search();
    const second: any = search({ id: 'search-2' });
    const listing: any = {
      type: 'ploneBlock',
      '@type': 'listing',
      id: 'listing-1',
      querystring: { query },
    };
    const args = makeArgs(
      [first, listing, second],
      '/page?portal_type_search_2=Event&page_search_2=2',
    );
    await loadListings(args);
    await loadSearchBlocks(args);

    expect(listing.pagination.pageKey).toBe('page_listing_1');
    expect(first.pagination).toMatchObject({
      pageKey: 'page_search_1',
      page: 1,
      search: 'portal_type_search_2=Event&page_search_2=2',
    });
    expect(second.pagination).toMatchObject({
      pageKey: 'page_search_2',
      page: 2,
    });
    expect(first.search.facets[0].value).toEqual([]);
    expect(second.search.facets[0].value).toEqual(['Event']);
  });

  it('reads the data that Volto saved', async () => {
    const block: any = {
      ...search({
        querystring: undefined,
        query: { query },
        facets: [
          { '@id': '1', field: { value: 'portal_type', label: 'Type' } },
        ],
      }),
    };
    const args = makeArgs([block], '/page');
    await loadSearchBlocks(args);
    expect(args.cli.querystringSearch).toHaveBeenCalledWith(
      expect.objectContaining({ query }),
    );
    expect(block.search.facets[0]).toMatchObject({ type: 'selectFacet' });
  });

  it('leaves the content of the editor alone', async () => {
    const block: any = search();
    const args = makeArgs([block], '/@@edit/page');
    await loadSearchBlocks(args);
    expect(args.cli.querystringSearch).not.toHaveBeenCalled();
    expect(block).not.toHaveProperty('search');
  });
});
