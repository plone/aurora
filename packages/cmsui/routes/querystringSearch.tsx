import {
  data,
  RouterContextProvider,
  type LoaderFunctionArgs,
} from 'react-router';
import { flattenToAppURL } from '@plone/helpers';
import { ploneClientContext } from '@plone/react-router/context';
import type { Brain, Query, QuerystringParameter } from '@plone/types';

export interface QuerystringSearchResult {
  items: Brain[];
  items_total: number;
}

type SearchOptions = Pick<
  QuerystringParameter,
  'sort_on' | 'sort_order' | 'b_size' | 'b_start' | 'limit' | 'depth'
> & { path?: string };

const OPTIONS = [
  'sort_on',
  'sort_order',
  'b_size',
  'b_start',
  'limit',
  'depth',
];

/**
 * Parses the `query` parameter: a querystring value, as the listing block
 * stores it, with its criteria and search options, or a list of criteria. Keeps the well-formed
 * criteria and the known options, so callers can't set others.
 */
function parseQuery(
  raw: string | null,
): { query: Query[]; options: SearchOptions } | null {
  if (!raw) return null;
  try {
    const json = JSON.parse(raw);
    // The criteria alone, as the route took them before it took options.
    const parsed = Array.isArray(json) ? { query: json } : json;
    if (!parsed || !Array.isArray(parsed.query)) return null;
    const query = parsed.query
      .filter(
        (c: any) => c && typeof c.i === 'string' && typeof c.o === 'string',
      )
      .map((c: any) => ({
        i: c.i,
        o: c.o,
        v: Array.isArray(c.v) ? c.v.map(String) : String(c.v ?? ''),
      }));
    const options: SearchOptions = Object.fromEntries(
      OPTIONS.filter(
        (key) =>
          typeof parsed[key] === 'string' ||
          typeof parsed[key] === 'number' ||
          typeof parsed[key] === 'boolean',
      ).map((key) => [key, parsed[key]]),
    );
    // Searching in a content object leaves it out of its own listing.
    if (typeof parsed.path === 'string' && parsed.path.startsWith('/')) {
      options.path = parsed.path;
    }
    return { query, options };
  } catch {
    return null;
  }
}

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const cli = context.get(ploneClientContext);

  const url = new URL(request.url);
  const parsed = parseQuery(url.searchParams.get('query'));

  const empty: QuerystringSearchResult = { items: [], items_total: 0 };

  if (!parsed || parsed.query.length === 0) {
    return data(empty, {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { data: results } = await cli.querystringSearch({
      query: parsed.query,
      ...parsed.options,
      post: true,
    });
    const flattened = flattenToAppURL(results);

    return data(
      {
        items: flattened?.items ?? [],
        items_total: flattened?.items_total ?? 0,
      } satisfies QuerystringSearchResult,
      {
        headers: { 'Content-Type': 'application/json' },
      },
    );
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Failed to fetch querystring-search results:', error);
    return data(empty, {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
