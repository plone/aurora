import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PloneClient from '../../client';

const cli = PloneClient.initialize({ apiPath: 'http://example.com' });

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['Document'],
  },
];

describe('querystringSearch request', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [], items_total: 0 }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('encodes the JSON query once on GET', async () => {
    await cli.querystringSearch({ query, sort_on: 'effective' });

    const json = JSON.stringify({ query, sort_on: 'effective' });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/++api++/@querystring-search');
    expect(url.search.startsWith('?query=%7B%22query%22')).toBe(true);
    expect(url.search).not.toContain('%25');
    expect(url.search).toBe(`?query=${encodeURIComponent(json)}`);
    // One decoding gives back the JSON.
    expect(url.searchParams.get('query')).toBe(json);
  });

  it('keeps a literal percent sign of the query', async () => {
    const percentQuery = [
      {
        i: 'SearchableText',
        o: 'plone.app.querystring.operation.string.contains',
        v: '100%',
      },
    ];
    await cli.querystringSearch({ query: percentQuery });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.search).toContain('100%25');
    expect(JSON.parse(url.searchParams.get('query')!).query).toEqual(
      percentQuery,
    );
  });

  it('sends the query in the body on POST', async () => {
    await cli.querystringSearch({ query, post: true });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://example.com/++api++/@querystring-search');
    expect(init.method.toUpperCase()).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ query });
  });
});
