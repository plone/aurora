import { useEffect } from 'react';
import { useFetcher } from 'react-router';
import { useDebounceValue } from 'usehooks-ts';
import type {
  QuerystringParameter,
  UseQuerystringResultsUtility,
} from '@plone/types';
import type { QuerystringSearchResult } from '../../routes/querystringSearch';
import { useWidgetContext } from '../Form/WidgetContext';

/**
 * The search options of a block's query, without the empty ones. The
 * client normalizes their values.
 */
function buildQueryParams(
  querystring: QuerystringParameter | undefined,
  path: string | undefined,
) {
  if (!querystring?.query?.length) return null;
  const { query, sort_on, sort_order, b_size, b_start, limit, depth } =
    querystring;
  return Object.fromEntries(
    Object.entries({
      query,
      sort_on,
      sort_order,
      b_size,
      b_start,
      limit,
      depth,
      path,
    }).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  );
}

// The searches started, by fetcher key. The block's preview and the Query
// field of its settings search with the same query: they share a fetcher, and
// only the first of them sends the request.
const started = new Set<string>();

/**
 * Searches with a block's query, for the editor's live preview of listing
 * blocks and the count of the Query field. Registered as the `default`
 * `useQuerystringResults` utility, so the blocks don't depend on the CMS UI
 * routes.
 *
 * The fetcher of a search is keyed by its query, so the components that show
 * the same query share its results.
 */
export const useQuerystringResults: UseQuerystringResultsUtility = (
  querystring,
) => {
  // Search in the edited page, like its published view does, so the page
  // isn't in its own listing and relative paths start from it.
  const { mode, path } = useWidgetContext();

  const hasCriteria = (querystring?.query?.length ?? 0) > 0;
  const paramsSignature = JSON.stringify(
    buildQueryParams(querystring, mode === 'settings' ? undefined : path),
  );
  const [debouncedParamsSignature] = useDebounceValue(paramsSignature, 400);
  const key = `querystring-results:${debouncedParamsSignature}`;
  const fetcher = useFetcher<QuerystringSearchResult>({ key });

  useEffect(() => {
    if (JSON.parse(debouncedParamsSignature) === null || started.has(key))
      return;
    started.add(key);
    fetcher.load(
      `/@querystringSearch?query=${encodeURIComponent(debouncedParamsSignature)}`,
    );
    // Another component that shows the query searches again once this one
    // is gone.
    return () => {
      started.delete(key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loaded =
    !hasCriteria || (fetcher.state === 'idle' && fetcher.data !== undefined);
  const items = hasCriteria && loaded ? (fetcher.data?.items ?? []) : [];
  const total = hasCriteria && loaded ? (fetcher.data?.items_total ?? 0) : 0;
  const loading = hasCriteria && fetcher.state !== 'idle';

  return { items, total, loading, loaded };
};
