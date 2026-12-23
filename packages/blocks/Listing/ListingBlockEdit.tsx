import type {
  BlockEditProps,
  ListingBlockFormData,
  UseQuerystringResultsUtility,
} from '@plone/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import config from '@plone/registry';
import { ListIcon } from '@plone/icons';
import BlockPlaceholder from '../components/BlockPlaceholder';
import ListingBlockView from './ListingBlockView';
import { getPageSize, getPreviewSearch, getVisibleTotal } from './pagination';
import { getQuerystring } from './querystring';

// Without the CMS UI's preview, the editor shows the items from the server.
const noPreview: UseQuerystringResultsUtility = () => ({
  items: [],
  total: 0,
  loading: false,
  loaded: false,
});

const ListingEdit = (props: BlockEditProps) => {
  const { t } = useTranslation();
  const data = props.data as ListingBlockFormData;
  // Blocks saved before Volto had block schemas keep the query in the block.
  const querystring = getQuerystring(data);
  const pageSize = getPageSize(querystring);
  const useQuerystringResults: UseQuerystringResultsUtility =
    config.getUtility({ name: 'default', type: 'useQuerystringResults' })
      .method ?? noPreview;
  // The preview pages like the view, by the page size of the view. A new
  // query starts again from the first page.
  const queryKey = JSON.stringify(querystring ?? null);
  const [paged, setPaged] = useState({ queryKey, page: 1 });
  const page = paged.queryKey === queryKey ? paged.page : 1;
  const { items, total, loaded } = useQuerystringResults(
    querystring && getPreviewSearch(querystring, page),
  );

  if (!querystring?.query?.length) {
    return (
      <BlockPlaceholder
        block="listing"
        icon={ListIcon}
        label={t('blocks.listing.placeholder-label')}
        title={t('blocks.listing.placeholder-title')}
        hint={t('blocks.listing.placeholder-hint')}
      />
    );
  }

  return (
    <ListingBlockView
      {...(props as any)}
      data={{
        ...data,
        items: loaded ? items : (data.items ?? []),
        pagination: loaded
          ? { page, total: getVisibleTotal(total, querystring), pageSize }
          : data.pagination,
      }}
      onPageChange={(next: number) => setPaged({ queryKey, page: next })}
      isEditMode
    />
  );
};

export default ListingEdit;
