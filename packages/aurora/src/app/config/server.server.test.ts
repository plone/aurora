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
      } as any);
  };

  it('fills in the items of listing blocks inside the editor value', async () => {
    const listing = {
      type: 'ploneBlock',
      '@type': 'listing',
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
      path: 'http://localhost:8080/Plone/my-page',
      post: true,
    });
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
});
