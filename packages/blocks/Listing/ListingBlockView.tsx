import type { BlockViewProps, ListingBlockFormData } from '@plone/types';
import { Pagination } from '@plone/components';
import { useTranslation } from 'react-i18next';
import DefaultTemplate from './DefaultTemplate';
import { getPageHref, getPageSize } from './pagination';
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
  // The page size the results were paged by, which the loader gives.
  const pageSize = pagination?.pageSize ?? getPageSize(getQuerystring(data));
  const totalPages = pagination ? Math.ceil(pagination.total / pageSize) : 0;
  // The pages link to the listing, so the browser scrolls to it.
  const anchor = pagination?.blockId ? `listing-${pagination.blockId}` : '';
  const pagesAreLinks =
    !props.isEditMode && anchor && pagination?.pageKey && pagination.path;

  // Without a headline, the first item is the top of the listing.
  const itemsAnchor = !data.headline && anchor ? anchor : undefined;

  // The published page links to its pages, so they work without
  // JavaScript. The editor's preview pages with buttons.
  const renderPagination = () => {
    if (!pagination || totalPages < 2) return null;
    return (
      <Pagination
        className="block-listing__pagination"
        totalPages={totalPages}
        currentPage={pagination.page - 1}
        getPageHref={
          pagesAreLinks
            ? (page) =>
                getPageHref({
                  path: pagination.path!,
                  search: pagination.search ?? '',
                  pageKey: pagination.pageKey!,
                  page: page + 1,
                  anchor,
                })
            : undefined
        }
        onPageChange={
          props.onPageChange && ((page) => props.onPageChange!(page + 1))
        }
        ariaLabel={t('blocks.listing.pagination')}
        prevLabel={t('blocks.listing.previous')}
        nextLabel={t('blocks.listing.next')}
        pageLabel={t('blocks.listing.pageLabel')}
        currentLabel={t('blocks.listing.current')}
      />
    );
  };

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
      {renderPagination()}
    </>
  );
};

export default ListingBlockView;
