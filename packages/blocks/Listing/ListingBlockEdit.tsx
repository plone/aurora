import type {
  BlockEditProps,
  ListingBlockFormData,
  QuerystringResultsUtility,
} from '@plone/types';
import config from '@plone/registry';
import { ListIcon } from '@plone/icons';
import ListingBlockView from './ListingBlockView';
import { getPageSize } from './pagination';
import { getQuerystring } from './querystring';

// Without the CMS UI's preview, the editor shows the items from the server.
const noPreview: QuerystringResultsUtility = () => ({
  items: [],
  total: 0,
  loading: false,
  loaded: false,
});

const ListingEdit = (props: BlockEditProps) => {
  const data = props.data as ListingBlockFormData;
  // Blocks saved before Volto had block schemas keep the query in the block.
  const querystring = getQuerystring(data);
  const pageSize = getPageSize(querystring);
  const useQuerystringResults: QuerystringResultsUtility =
    config.getUtility({ name: 'default', type: 'querystringResults' }).method ??
    noPreview;
  // The preview shows the first page, with the page size of the view.
  const { items, total, loaded } = useQuerystringResults(
    querystring && { ...querystring, b_size: pageSize },
  );

  if (!querystring?.query?.length) {
    return (
      <div className="block-listing__placeholder">
        <ListIcon className="block-listing__placeholder-icon" aria-hidden />
        <p className="block-listing__placeholder-text">
          Add criteria in the sidebar to choose the content to list
        </p>
      </div>
    );
  }

  return (
    <ListingBlockView
      {...(props as any)}
      data={{
        ...data,
        items: loaded ? items : (data.items ?? []),
        pagination: loaded ? { page: 1, total, pageSize } : data.pagination,
      }}
      isEditMode
    />
  );
};

export default ListingEdit;
