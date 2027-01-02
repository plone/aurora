import type { BlockViewProps, ListingBlockFormData } from '@plone/types';
import { useTranslation } from 'react-i18next';
import DefaultTemplate from './DefaultTemplate';
import ListingPagination from './ListingPagination';
import { getPageSize } from './pagination';
import { getQuerystring } from './querystring';

/**
 * View listing block component.
 * @class View
 * @extends Component
 */
const ListingBlockView = (
  props: BlockViewProps & {
    /** Pages the editor's preview, from 1: its pages are buttons. */
    onPageChange?: (page: number) => void;
  },
) => {
  const data = props.data as ListingBlockFormData;
  const HeadlineTag = data.headlineTag || 'h2';
  const titleTag = data.headlineTag === 'h2' ? 'h3' : 'h4';
  const { t } = useTranslation();
  const Template = props.variation?.template ?? DefaultTemplate;
  const pagination = data.pagination;
  // The pages link to the listing, so the browser scrolls to it.
  const anchor = pagination?.blockId ? `listing-${pagination.blockId}` : '';

  // Without a headline, the first item is the top of the listing.
  const itemsAnchor = !data.headline && anchor ? anchor : undefined;

  return (
    <>
      {data.headline ? (
        <HeadlineTag
          id={anchor || undefined}
          className="block-listing__headline"
        >
          {data.headline}
        </HeadlineTag>
      ) : (
        ''
      )}
      {!data.items || data.items?.length === 0 ? (
        <div id={itemsAnchor} className="block-listing__empty">
          {t('blocks.listing.no-results')}
        </div>
      ) : (
        <Template
          items={data.items}
          data={data}
          titleTag={titleTag}
          anchorId={itemsAnchor}
          isEditMode={props.isEditMode}
        />
      )}
      <ListingPagination
        pagination={pagination}
        pageSize={pagination?.pageSize ?? getPageSize(getQuerystring(data))}
        anchor={anchor}
        isEditMode={props.isEditMode}
        onPageChange={props.onPageChange}
      />
    </>
  );
};

export default ListingBlockView;
