import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import config from '@plone/registry';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';
import type { Content, ListingBlockFormData } from '@plone/types';
import type PloneClient from '@plone/client';
import installMigrations from './migrations.server';
import { migrateContent } from './content-migrations.server';
import {
  DEFAULT_LISTING_PAGE_SIZE,
  findListingBlocks,
  getListingQuery,
  loadListingBlocks,
} from './listing.server';

const criterion = {
  i: 'portal_type',
  o: 'plone.app.querystring.operation.selection.any',
  v: ['News Item'],
};

const item = (id: string) => ({
  '@id': `http://localhost:8080/Plone/news/${id}`,
  '@type': 'News Item',
  title: id,
  description: '',
});

const fakeClient = (
  querystringSearch: (...args: unknown[]) => Promise<unknown>,
) => ({ querystringSearch }) as unknown as PloneClient;

// A page as Volto saves it: a title block and a listing block.
const voltoPage = () =>
  ({
    '@id': '/news',
    title: 'News',
    blocks: {
      title: { '@type': 'title' },
      listing: {
        '@type': 'listing',
        headline: 'Latest news',
        querystring: {
          query: [criterion],
          sort_on: 'effective',
          sort_order: true,
          b_size: '3',
        },
      },
    },
    blocks_layout: { items: ['title', 'listing'] },
  }) as unknown as Content;

const mainValue = (content: Content) =>
  (content.blocks[MAIN_REGION] as unknown as { value: unknown[] }).value;

describe('listing blocks loader', () => {
  afterEach(() => {
    config.settings = {};
    config.blocks = {} as typeof config.blocks;
    const utilities = config.utilities as Partial<Record<string, unknown>>;
    delete utilities.somersaultBlockMigration;
    delete utilities.somersaultMigration;
    delete utilities.contentMigration;
  });

  it('fills the listing that the page renders, for a page saved by Volto', async () => {
    config.settings.apiPath = 'http://localhost:8080/Plone';
    config.blocks = {
      blocksConfig: { listing: { id: 'listing' } },
    } as unknown as typeof config.blocks;
    installMigrations();
    const content = migrateContent(voltoPage());
    const querystringSearch = vi.fn(async () => ({
      data: { items: [item('first'), item('second')], items_total: 2 },
    }));

    await loadListingBlocks({
      cli: fakeClient(querystringSearch),
      content,
      path: '/news',
    });

    expect(querystringSearch).toHaveBeenCalledWith({
      path: '/news',
      query: [criterion],
      sort_on: 'effective',
      sort_order: 'descending',
      b_size: '3',
    });
    const listing = mainValue(content).find(
      (node) => (node as ListingBlockFormData)['@type'] === 'listing',
    ) as ListingBlockFormData;
    expect(listing.type).toBe(PLONE_BLOCK_TYPE);
    expect(listing.items?.map((brain) => brain['@id'])).toEqual([
      '/news/first',
      '/news/second',
    ]);
  });

  it('finds listing nodes nested in other nodes and in every Plate region', () => {
    const listing = (headline: string) => ({
      type: PLONE_BLOCK_TYPE,
      '@type': 'listing',
      headline,
      children: [{ text: '' }],
    });
    const content = {
      blocks: {
        [MAIN_REGION]: {
          '@type': PLATE_TYPE,
          value: [
            { type: 'p', children: [{ text: 'Intro' }] },
            listing('top'),
            {
              type: 'column_group',
              children: [{ children: [listing('nested')] }],
            },
          ],
        },
        aside: { '@type': PLATE_TYPE, value: [listing('aside')] },
        legacy: { '@type': 'listing', headline: 'legacy' },
      },
    } as unknown as Content;

    expect(findListingBlocks(content).map((block) => block.headline)).toEqual([
      'top',
      'nested',
      'aside',
    ]);
  });

  it('builds the query as Volto sends it', () => {
    expect(
      getListingQuery({
        '@type': 'listing',
        querystring: {
          query: [
            {
              i: 'path',
              o: 'plone.app.querystring.operation.string.relativePath',
              v: '.',
            },
          ],
          depth: '2',
          sort_order: 'ascending',
          limit: 10,
        },
      }),
    ).toEqual({
      query: [
        {
          i: 'path',
          o: 'plone.app.querystring.operation.string.relativePath',
          v: '.::2',
        },
      ],
      sort_order: 'ascending',
      limit: 10,
      b_size: DEFAULT_LISTING_PAGE_SIZE,
    });
  });

  it('reads the query of blocks saved before Volto had block schemas', () => {
    expect(
      getListingQuery({
        '@type': 'listing',
        query: [criterion],
        sort_order: false,
      } as ListingBlockFormData),
    ).toEqual({
      query: [criterion],
      sort_order: 'ascending',
      b_size: DEFAULT_LISTING_PAGE_SIZE,
    });
  });

  it('does not search for a listing without criteria', async () => {
    const block = {
      type: PLONE_BLOCK_TYPE,
      '@type': 'listing',
      querystring: { query: [], sort_order: 'ascending' },
      children: [{ text: '' }],
    };
    const content = {
      blocks: { [MAIN_REGION]: { '@type': PLATE_TYPE, value: [block] } },
    } as unknown as Content;
    const querystringSearch = vi.fn();

    await loadListingBlocks({
      cli: fakeClient(querystringSearch),
      content,
      path: '/',
    });

    expect(querystringSearch).not.toHaveBeenCalled();
    expect(block).not.toHaveProperty('items');
  });

  it('empties a listing whose search fails, instead of failing the page', async () => {
    const block = {
      type: PLONE_BLOCK_TYPE,
      '@type': 'listing',
      querystring: { query: [criterion] },
      items: [item('stale')],
      children: [{ text: '' }],
    };
    const content = {
      blocks: { [MAIN_REGION]: { '@type': PLATE_TYPE, value: [block] } },
    } as unknown as Content;

    await expect(
      loadListingBlocks({
        cli: fakeClient(async () => {
          throw { status: 400 };
        }),
        content,
        path: '/',
      }),
    ).resolves.toBeUndefined();
    expect(block.items).toEqual([]);
  });
});
