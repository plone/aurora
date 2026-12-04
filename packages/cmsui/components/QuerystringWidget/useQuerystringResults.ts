import { useEffect, useMemo, useRef, useState } from 'react';
import { useFetcher } from 'react-router';
import { useDebounceValue } from 'usehooks-ts';
import type {
  QuerystringParameter,
  QuerystringResultsUtility,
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
  const { query, sort_on, sort_order, b_size, limit, depth } = querystring;
  return Object.fromEntries(
    Object.entries({
      query,
      sort_on,
      sort_order,
      b_size,
      limit,
      depth,
      path,
    }).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  );
}

/**
 * Searches with a block's query, for the editor's live preview of listing
 * blocks. Registered as the `default` `querystringResults` utility, so the
 * blocks don't depend on the CMS UI routes.
 */
export const useQuerystringResults: QuerystringResultsUtility = (
  querystring,
) => {
  const fetcher = useFetcher<QuerystringSearchResult>();
  // Search in the edited page, like its published view does, so the page
  // isn't in its own listing and relative paths start from it.
  const { mode, path } = useWidgetContext();

  const hasCriteria = (querystring?.query?.length ?? 0) > 0;
  const paramsSignature = JSON.stringify(
    buildQueryParams(querystring, mode === 'settings' ? undefined : path),
  );
  const [debouncedParamsSignature] = useDebounceValue(paramsSignature, 400);
  const pendingParamsSignature = useRef<string | undefined>(undefined);
  const [loadedParamsSignature, setLoadedParamsSignature] = useState<
    string | undefined
  >(undefined);

  const queryUrl = useMemo(() => {
    if (JSON.parse(debouncedParamsSignature) === null) return null;
    return `/@querystringSearch?query=${encodeURIComponent(debouncedParamsSignature)}`;
  }, [debouncedParamsSignature]);

  useEffect(() => {
    if (!queryUrl) return;

    pendingParamsSignature.current = debouncedParamsSignature;
    fetcher.load(queryUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryUrl]);

  // A search is done once its fetcher is idle again: the same results can
  // come back as the same data, so its data alone may not change.
  useEffect(() => {
    if (
      fetcher.state !== 'idle' ||
      !fetcher.data ||
      !pendingParamsSignature.current
    )
      return;
    setLoadedParamsSignature(pendingParamsSignature.current);
  }, [fetcher.state, fetcher.data]);

  const loaded =
    !hasCriteria || loadedParamsSignature === debouncedParamsSignature;
  const items = hasCriteria && loaded ? (fetcher.data?.items ?? []) : [];
  const total = hasCriteria && loaded ? (fetcher.data?.items_total ?? 0) : 0;
  const loading = hasCriteria && fetcher.state !== 'idle';

  return { items, total, loading, loaded };
};
