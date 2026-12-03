import { expect, describe, it, afterEach, vi } from 'vitest';
import config from '@plone/registry';
import installServer from './server.server';

describe('config/server', () => {
  afterEach(() => {
    config.settings = {};
    const utilities = config.utilities as Partial<Record<string, unknown>>;
    delete utilities.client;
    delete utilities.somersaultBlockMigration;
    delete utilities.somersaultMigration;
    delete utilities.rootContentSubRequest;
  });

  it('should set the default config', () => {
    installServer();
    expect(config.settings).toStrictEqual(
      expect.objectContaining({
        supportedLanguages: ['en'],
        defaultLanguage: 'en',
        apiPath: 'http://localhost:8080/Plone',
        apiExpanders: [
          {
            match: '',
            expand: [
              'navroot',
              'breadcrumbs',
              'navigation',
              'actions',
              'translations',
            ],
          },
          { match: '', expand: ['types'], authenticated: true },
        ],
      }),
    );
    expect(
      config
        .getUtility({
          name: 'ploneClient',
          type: 'client',
        })
        .method(),
    ).toHaveProperty('initialize');
  });
});

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['Document'],
  },
];

describe('ListingBlocksContentLoading', () => {
  afterEach(() => {
    const utilities = config.utilities as Partial<Record<string, unknown>>;
    delete utilities.rootContentSubRequest;
  });

  const loadListings = (
    content: any,
    querystringSearch: any,
    path = '/my-page',
  ) => {
    installServer();
    return config
      .getUtility({
        name: 'ListingBlocksContentLoading',
        type: 'rootContentSubRequest',
      })
      .method({
        cli: { querystringSearch },
        content,
        request: new Request(`http://localhost:3000${path}`),
        // The content path, as the root loader gives it.
        path: new URL(`http://localhost:3000${path}`).pathname.replace(
          /\.data$/,
          '',
        ),
      } as any);
  };

  it('fills in the items of listing blocks inside the editor value', async () => {
    const listing = {
      type: 'ploneBlock',
      '@type': 'listing',
      id: 'listing-1',
      querystring: { query, limit: 2 },
    };
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { main: { '@type': 'plate', value: [{ type: 'p' }, listing] } },
    };
    const querystringSearch = vi.fn().mockResolvedValue({
      data: {
        items: [{ '@id': 'http://localhost:8080/Plone/news', title: 'News' }],
        items_total: 1,
      },
    });

    await loadListings(content, querystringSearch);

    expect(querystringSearch).toHaveBeenCalledWith({
      query,
      limit: 2,
      b_size: 25,
      b_start: 0,
      path: 'http://localhost:8080/Plone/my-page',
      post: true,
    });
    expect((listing as any).items).toEqual([{ '@id': '/news', title: 'News' }]);
    expect((listing as any).pagination).toEqual({
      page: 1,
      total: 1,
      pageKey: 'page',
      path: '/my-page',
      search: '',
      blockId: 'listing-1',
    });
  });

  it('fills in top-level listing blocks', async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query } } },
    };
    const querystringSearch = vi
      .fn()
      .mockResolvedValue({ data: { items: [], items_total: 0 } });

    await loadListings(content, querystringSearch);

    expect(querystringSearch).toHaveBeenCalledOnce();
    expect((content.blocks.a as any).items).toEqual([]);
  });

  it('skips listing blocks without criteria', async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query: [] } } },
    };
    const querystringSearch = vi.fn();

    await loadListings(content, querystringSearch);

    expect(querystringSearch).not.toHaveBeenCalled();
  });

  it('empties a listing whose query fails, and keeps the page', async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query } } },
    };
    const querystringSearch = vi.fn().mockRejectedValue(new Error('400'));

    await expect(
      loadListings(content, querystringSearch),
    ).resolves.toBeUndefined();
    expect((content.blocks.a as any).items).toEqual([]);
  });

  it("leaves the content of the CMS UI views alone, so forms don't save the items", async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query } } },
    };
    const querystringSearch = vi.fn();

    await loadListings(content, querystringSearch, '/@@edit/my-page');

    expect(querystringSearch).not.toHaveBeenCalled();
    expect(content.blocks.a).not.toHaveProperty('items');
  });

  describe('pagination', () => {
    const results = {
      data: { items: [{ '@id': '/b', title: 'B' }], items_total: 5 },
    };

    it('asks for the page in the URL, with the "Paginate every" of the block', async () => {
      const listing = {
        '@type': 'listing',
        id: 'l1',
        querystring: { query, b_size: 2 },
      };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue(results);

      await loadListings(
        content,
        querystringSearch,
        '/my-page?page=3&other=x&_routes=root',
      );

      expect(querystringSearch).toHaveBeenCalledWith(
        expect.objectContaining({ b_size: 2, b_start: 4 }),
      );
      expect((listing as any).pagination).toEqual({
        page: 3,
        total: 5,
        pageKey: 'page',
        path: '/my-page',
        search: 'page=3&other=x',
        blockId: 'l1',
      });
    });

    it('gives each listing its own page, as Volto does, when there are several', async () => {
      const first = { '@type': 'listing', id: 'Ab-1', querystring: { query } };
      const second = { '@type': 'listing', id: 'cd-2', querystring: { query } };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [first, second] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue(results);

      await loadListings(content, querystringSearch, '/my-page?page_cd_2=2');

      expect((first as any).pagination).toMatchObject({
        pageKey: 'page_ab_1',
        page: 1,
      });
      expect((second as any).pagination).toMatchObject({
        pageKey: 'page_cd_2',
        page: 2,
      });
      expect(querystringSearch).toHaveBeenCalledWith(
        expect.objectContaining({ b_start: 25 }),
      );
    });

    it('only loads the region the page renders, once it has one', async () => {
      const rendered = { '@type': 'listing', id: 'l1', querystring: { query } };
      const content = {
        '@id': '/my-page',
        blocks: {
          l1: { '@type': 'listing', querystring: { query } },
          main: { '@type': 'plate', value: [rendered] },
        },
      };
      const querystringSearch = vi.fn().mockResolvedValue(results);

      await loadListings(content, querystringSearch);

      expect(querystringSearch).toHaveBeenCalledOnce();
      expect((rendered as any).pagination.pageKey).toBe('page');
      expect(content.blocks.l1).not.toHaveProperty('items');
    });

    it("links the pages to the page, not to the app's data request", async () => {
      const listing = { '@type': 'listing', id: 'l1', querystring: { query } };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue(results);

      await loadListings(
        content,
        querystringSearch,
        '/my-page.data?page=2&_routes=root',
      );

      expect((listing as any).pagination).toMatchObject({
        path: '/my-page',
        search: 'page=2',
      });
    });
  });
});
