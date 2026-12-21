import { beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { loadListings } from './loadListings';

beforeAll(() => {
  // The backend, whose URLs the results are flattened from.
  config.settings.apiPath = 'http://localhost:8080/Plone';
});

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['Document'],
  },
];

describe('loadListings', () => {
  const load = (content: any, querystringSearch: any, path = '/my-page') =>
    loadListings({
      cli: { querystringSearch },
      content,
      request: new Request(`http://localhost:3000${path}`),
      // The content path, as the root loader gives it.
      path: new URL(`http://localhost:3000${path}`).pathname.replace(
        /\.data$/,
        '',
      ),
    } as any);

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

    await load(content, querystringSearch);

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
      pageSize: 25,
      pageKey: 'page',
      path: '/my-page',
      search: '',
      blockId: 'listing-1',
    });
  });

  it('reads the query of blocks saved before Volto had block schemas', async () => {
    const listing = {
      type: 'ploneBlock',
      '@type': 'listing',
      id: 'legacy',
      headline: 'Legacy',
      query,
      sort_on: 'effective',
      sort_order: true,
    };
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { main: { '@type': 'plate', value: [listing] } },
    };
    const querystringSearch = vi.fn().mockResolvedValue({
      data: {
        items: [{ '@id': 'http://localhost:8080/Plone/news', title: 'News' }],
        items_total: 1,
      },
    });

    await load(content, querystringSearch);

    expect(querystringSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        query,
        sort_on: 'effective',
        sort_order: true,
        b_size: 25,
        b_start: 0,
      }),
    );
    expect(querystringSearch.mock.calls[0][0]).not.toHaveProperty('headline');
    expect((listing as any).items).toEqual([{ '@id': '/news', title: 'News' }]);
  });

  it('fills in top-level listing blocks', async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query } } },
    };
    const querystringSearch = vi
      .fn()
      .mockResolvedValue({ data: { items: [], items_total: 0 } });

    await load(content, querystringSearch);

    expect(querystringSearch).toHaveBeenCalledOnce();
    expect((content.blocks.a as any).items).toEqual([]);
  });

  it('skips listing blocks without criteria', async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query: [] } } },
    };
    const querystringSearch = vi.fn();

    await load(content, querystringSearch);

    expect(querystringSearch).not.toHaveBeenCalled();
  });

  it('empties a listing whose query fails, and keeps the page', async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query } } },
    };
    const querystringSearch = vi.fn().mockRejectedValue(new Error('400'));

    await expect(load(content, querystringSearch)).resolves.toBeUndefined();
    expect((content.blocks.a as any).items).toEqual([]);
  });

  it("leaves the content of the CMS UI views alone, so forms don't save the items", async () => {
    const content = {
      '@id': 'http://localhost:8080/Plone/my-page',
      blocks: { a: { '@type': 'listing', querystring: { query } } },
    };
    const querystringSearch = vi.fn();

    await load(content, querystringSearch, '/@@edit/my-page');

    expect(querystringSearch).not.toHaveBeenCalled();
    expect(content.blocks.a).not.toHaveProperty('items');
  });

  describe('pagination', () => {
    const results = {
      data: { items: [{ '@id': '/b', title: 'B' }], items_total: 5 },
    };
    // Enough results for a second page of 25 items.
    const manyResults = {
      data: { items: [{ '@id': '/b', title: 'B' }], items_total: 60 },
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

      await load(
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
        pageSize: 2,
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
      const querystringSearch = vi.fn().mockResolvedValue(manyResults);

      await load(content, querystringSearch, '/my-page?page_cd_2=2');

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

      await load(content, querystringSearch);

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

      await load(
        content,
        querystringSearch,
        '/my-page.data?page=2&_routes=root',
      );

      expect((listing as any).pagination).toMatchObject({
        path: '/my-page',
        search: 'page=2',
      });
    });

    it('gives the page size of blocks saved before Volto had block schemas', async () => {
      const listing = { '@type': 'listing', id: 'l1', query, b_size: 2 };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue(results);

      await load(content, querystringSearch);

      expect(querystringSearch).toHaveBeenCalledWith(
        expect.objectContaining({ b_size: 2, b_start: 0 }),
      );
      expect((listing as any).pagination).toMatchObject({ pageSize: 2 });
    });

    it('gives listings without an id their own page parameter', async () => {
      const first = { '@type': 'listing', querystring: { query } };
      const second = { '@type': 'listing', querystring: { query } };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [first, second] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue(manyResults);

      await load(content, querystringSearch, '/my-page?page_2=2');

      expect((first as any).pagination).toMatchObject({
        pageKey: 'page_1',
        blockId: '1',
        page: 1,
      });
      expect((second as any).pagination).toMatchObject({
        pageKey: 'page_2',
        blockId: '2',
        page: 2,
      });
    });

    it('shows the last page for a page past it', async () => {
      const listing = {
        '@type': 'listing',
        id: 'l1',
        querystring: { query, b_size: 2 },
      };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi
        .fn()
        .mockResolvedValueOnce({ data: { items: [], items_total: 5 } })
        .mockResolvedValueOnce(results);

      await load(content, querystringSearch, '/my-page?page=9');

      expect(querystringSearch).toHaveBeenLastCalledWith(
        expect.objectContaining({ b_size: 2, b_start: 4 }),
      );
      expect((listing as any).items).toEqual([{ '@id': '/b', title: 'B' }]);
      expect((listing as any).pagination).toMatchObject({ page: 3, total: 5 });
    });

    it('skips the results of the offset, and counts only the rest', async () => {
      const listing = {
        '@type': 'listing',
        id: 'l1',
        querystring: { query, b_size: 10, offset: '3', limit: 10 },
      };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue({
        data: { items: [{ '@id': '/b', title: 'B' }], items_total: 13 },
      });

      await load(content, querystringSearch, '/my-page');

      expect(querystringSearch).toHaveBeenCalledWith(
        expect.objectContaining({ b_size: 10, b_start: 3, limit: 13 }),
      );
      expect((listing as any).pagination).toMatchObject({
        page: 1,
        total: 10,
      });
    });

    it('has no page past the results an offset leaves', async () => {
      // 23 results, of which the offset skips 3: two pages of 10.
      const listing = {
        '@type': 'listing',
        id: 'l1',
        querystring: { query, b_size: 10, offset: 3 },
      };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi.fn().mockResolvedValue({
        data: { items: [{ '@id': '/b', title: 'B' }], items_total: 23 },
      });

      await load(content, querystringSearch, '/my-page?page=3');

      expect(querystringSearch).toHaveBeenCalledTimes(2);
      expect(querystringSearch).toHaveBeenLastCalledWith(
        expect.objectContaining({ b_start: 13 }),
      );
      expect((listing as any).pagination).toMatchObject({
        page: 2,
        total: 20,
      });
    });

    it('searches once for a page past the last one of an empty listing', async () => {
      const listing = { '@type': 'listing', id: 'l1', querystring: { query } };
      const content = {
        '@id': '/my-page',
        blocks: { main: { '@type': 'plate', value: [listing] } },
      };
      const querystringSearch = vi
        .fn()
        .mockResolvedValue({ data: { items: [], items_total: 0 } });

      await load(content, querystringSearch, '/my-page?page=3');

      expect(querystringSearch).toHaveBeenCalledOnce();
      expect((listing as any).items).toEqual([]);
    });

    it('loads the listings of every Plate region', async () => {
      const main = { '@type': 'listing', id: 'm', querystring: { query } };
      const aside = { '@type': 'listing', id: 'a', querystring: { query } };
      const content = {
        '@id': '/my-page',
        blocks: {
          main: { '@type': 'plate', value: [main] },
          aside: { '@type': 'plate', value: [aside] },
        },
      };
      const querystringSearch = vi.fn().mockResolvedValue(results);

      await load(content, querystringSearch);

      expect(querystringSearch).toHaveBeenCalledTimes(2);
      expect(aside).toHaveProperty('items');
    });
  });
});
