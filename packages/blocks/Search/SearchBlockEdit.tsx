import type {
  BlockEditProps,
  SearchBlockFormData,
  SearchBlockState,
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
import { getConfiguredFacets } from './facetTypes';
import { migrateSearchData } from './migration';
import { getBlockQuery } from './query';
import SearchBlock from './SearchBlock';

const noPreview: UseQuerystringResultsUtility = () => ({
  items: [],
  total: 0,
  loading: false,
  loaded: false,
});

/**
 * The search block in the editor: what a visitor sees first, with the results
 * of the block's query. The fields don't search, so they can't be used, and
 * the filters show their titles: the page has their values.
 */
const SearchBlockEdit = (props: BlockEditProps) => {
  const data = migrateSearchData(props.data as SearchBlockFormData);
  const useQuerystringResults: UseQuerystringResultsUtility =
    config.getUtility({ name: 'default', type: 'useQuerystringResults' })
      .method ?? noPreview;
  const querystring = {
    ...data.querystring,
    query: getBlockQuery(data.querystring),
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
    // One is enough to show the field, whose first option is the default.
    sortOptions:
      data.showSortOn && data.sortOnOptions?.length
        ? [{ value: data.sortOnOptions[0], title: '', isDate: false }]
        : [],
    facets: getConfiguredFacets(data).map(
      ({ settings, field, kind, type, multiple }) => ({
        field,
        kind,
        type,
        multiple,
        name: field,
        title: settings.title || field,
        visibility: settings.visibility ?? 'always',
        options: [],
        value: emptyValue(kind),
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
