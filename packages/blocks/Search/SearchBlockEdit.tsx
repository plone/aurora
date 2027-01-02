import type {
  BlockEditProps,
  SearchBlockFormData,
  SearchBlockState,
  UseQuerystringIndexesUtility,
  UseQuerystringResultsUtility,
} from '@plone/types';
import { useState } from 'react';
import config from '@plone/registry';
import {
  getPageSize,
  getPreviewSearch,
  getVisibleTotal,
} from '../Listing/pagination';
import { emptyValue, getNames } from './address';
import { getSortOptions, getUsableFacets, toSearchFacet } from './indexes';
import { migrateSearchData } from './migration';
import { getBlockQuery } from './query';
import { getViews } from './views';
import SearchBlock from './SearchBlock';

const noPreview: UseQuerystringResultsUtility = () => ({
  items: [],
  total: 0,
  loading: false,
  loaded: false,
});

const noIndexes: UseQuerystringIndexesUtility = () => ({
  indexes: {},
  loaded: false,
});

/**
 * The search block in the editor: what a visitor sees first, with the results
 * and the filters of the block's query. The fields don't search, so they can't
 * be used.
 */
const SearchBlockEdit = (props: BlockEditProps) => {
  const data = migrateSearchData(props.data as SearchBlockFormData);
  const useQuerystringResults: UseQuerystringResultsUtility =
    config.getUtility({ name: 'default', type: 'useQuerystringResults' })
      .method ?? noPreview;
  const useQuerystringIndexes: UseQuerystringIndexesUtility =
    config.getUtility({ name: 'default', type: 'useQuerystringIndexes' })
      .method ?? noIndexes;
  const { indexes } = useQuerystringIndexes();
  const query = getBlockQuery(data.querystring);
  const querystring = {
    ...data.querystring,
    query,
  };
  const queryKey = JSON.stringify(querystring);
  const [paged, setPaged] = useState({ queryKey, page: 1 });
  const page = paged.queryKey === queryKey ? paged.page : 1;
  const { items, total } = useQuerystringResults(
    getPreviewSearch(querystring, page),
  );

  const state: SearchBlockState = {
    blockId: 'preview',
    path: '',
    names: getNames('preview', false),
    otherParams: [],
    text: '',
    sort: '',
    sortOptions: getSortOptions(data.sortOnOptions, indexes),
    view: '',
    views: getViews(data),
    facets: getUsableFacets(data, indexes).map((facet) =>
      toSearchFacet(facet, {
        query,
        index: indexes[facet.field],
        name: facet.field,
        value: emptyValue(facet.kind),
      }),
    ),
  };

  return (
    <SearchBlock
      data={{
        ...data,
        items,
        pagination: {
          page,
          total: getVisibleTotal(total, querystring),
          pageSize: getPageSize(querystring),
        },
      }}
      variation={props.variation}
      state={state}
      navigate={() => {}}
      isEditMode
      onPageChange={(next) => setPaged({ queryKey, page: next })}
    />
  );
};

export default SearchBlockEdit;
