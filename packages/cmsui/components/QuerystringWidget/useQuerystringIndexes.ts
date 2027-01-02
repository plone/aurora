import { useEffect } from 'react';
import { useFetcher } from 'react-router';
import type { UseQuerystringIndexesUtility } from '@plone/types';
import type { BackendIndex, loader } from '../../routes/queryStringOptions';

const KEY = 'querystring-indexes';
const NO_INDEXES: Record<string, BackendIndex> = {};

// The widgets of a form and the preview of its block share a fetcher, and only
// the first of them sends the request.
let isRequested = false;

/**
 * The indexes of the site that a query can use, by name. They're empty until
 * they're loaded. Registered as the `default` `useQuerystringIndexes` utility,
 * so the blocks don't depend on the CMS UI routes.
 */
export function useQuerystringIndexes() {
  const fetcher = useFetcher<typeof loader>({ key: KEY });

  useEffect(() => {
    if (isRequested || fetcher.data) return;
    isRequested = true;
    fetcher.load('/@queryStringOptions');
    // Another component that needs them asks again once this one is gone.
    return () => {
      isRequested = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const indexes = (fetcher.data?.indexes ?? NO_INDEXES) as Record<
    string,
    BackendIndex
  >;
  return { indexes, loaded: Object.keys(indexes).length > 0 };
}

export const useQuerystringIndexesUtility: UseQuerystringIndexesUtility =
  useQuerystringIndexes as UseQuerystringIndexesUtility;
