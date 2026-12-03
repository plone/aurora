import type {
  BlockEditProps,
  ListingBlockFormData,
  QuerystringResultsUtility,
} from '@plone/types';
import config from '@plone/registry';
import { ListIcon } from '@plone/icons';
import ListingBlockView from './ListingBlockView';
import { getPageSize } from './pagination';

// Without the CMS UI's preview, the editor shows the items from the server.
const noPreview: QuerystringResultsUtility = () => ({
  items: [],
  total: 0,
  loading: false,
  loaded: false,
});

const ListingEdit = (props: BlockEditProps) => {
  const data = props.data as ListingBlockFormData;
  const useQuerystringResults: QuerystringResultsUtility =
    config.getUtility({ name: 'default', type: 'querystringResults' }).method ??
    noPreview;
  // The preview shows the first page, with the page size of the view.
  const { items, total, loaded } = useQuerystringResults(
    data.querystring && {
      ...data.querystring,
      b_size: getPageSize(data.querystring),
    },
  );

  if (!data.querystring?.query?.length) {
    return (
      <div
        className={[
          'block-listing__placeholder w-full rounded-md border border-dashed border-quanta-azure bg-quanta-air',
          'p-6 text-center text-quanta-iron',
        ].join(' ')}
      >
        <ListIcon className="mx-auto mb-2 size-10 text-quanta-pigeon" />
        <p>Add criteria in the sidebar to choose the content to list</p>
      </div>
    );
  }

  return (
    <ListingBlockView
      {...(props as any)}
      data={{
        ...data,
        items: loaded ? items : (data.items ?? []),
        pagination: loaded ? { page: 1, total } : data.pagination,
      }}
      isEditMode
    />
  );
};

export default ListingEdit;
