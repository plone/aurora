import type { BlockViewProps, Brain, ListingBlockFormData } from '@plone/types';
import config from '@plone/registry';
import { Pagination } from '@plone/components';
import { getItemHref } from '@plone/helpers';
import { useIsAnonymous } from '@plone/layout/helpers/useIsAnonymous';
import { useTranslation } from 'react-i18next';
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
  const ItemTitleTag = data.headlineTag === 'h2' ? 'h3' : 'h4';
  const { t } = useTranslation();
  const Link = config.getComponent('Link').component!;
  const isAnonymous = useIsAnonymous();
  const pagination = data.pagination;
  // The page size the results were paged by, which the loader gives.
  const pageSize = pagination?.pageSize ?? getPageSize(getQuerystring(data));
  const totalPages = pagination ? Math.ceil(pagination.total / pageSize) : 0;
  // The pages link to the listing, so the browser scrolls to it.
  const anchor = pagination?.blockId ? `listing-${pagination.blockId}` : '';
  const pagesAreLinks =
    !props.isEditMode && anchor && pagination?.pageKey && pagination.path;

  // In the editor, the items aren't links, so a click doesn't leave the page.
  const renderTitle = (item: Brain) =>
    props.isEditMode ? (
      item.title || item.id
    ) : (
      <Link href={getItemHref(item, isAnonymous)}>{item.title || item.id}</Link>
    );

  const getPreviewImageUrl = (item: Brain) => {
    const imageField = item.image_field;
    // Items without an image have an empty `image_field`, and may have
    // `image_scales` all the same.
    const imageScales = imageField
      ? item.image_scales?.[imageField]?.[0]
      : undefined;
    const thumb = imageScales?.scales?.thumb?.download;
    if (!imageScales || !thumb) {
      return;
    }
    return `${imageScales.base_path || item['@id'] || ''}/${thumb}`;
  };

  // Without a headline, the first item is the top of the listing.
  const itemId = (index: number) =>
    !data.headline && index === 0 && anchor ? anchor : undefined;

  const renderDefault = (item: Brain, index: number) => {
    return (
      <div key={item['@id']} id={itemId(index)} className="block-listing__item">
        <ItemTitleTag className="block-listing__title">
          {renderTitle(item)}
        </ItemTitleTag>
        {item.description && (
          <p className="block-listing__description">{item.description}</p>
        )}
      </div>
    );
  };

  const renderSummary = (item: Brain, index: number) => {
    const url = getPreviewImageUrl(item);

    return (
      <div
        key={item['@id']}
        id={itemId(index)}
        className="block-listing__item"
        data-variation="summary"
      >
        {url && <img className="block-listing__image" src={url} alt=""></img>}
        <div className="block-listing__body">
          <ItemTitleTag className="block-listing__title">
            {renderTitle(item)}
          </ItemTitleTag>
          {item.description && (
            <p className="block-listing__description">{item.description}</p>
          )}
        </div>
      </div>
    );
  };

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
        <div id={itemId(0)} className="block-listing__empty">
          {t('blocks.listing.no-results')}
        </div>
      ) : (
        data.items.map((item, index) =>
          data.variation === 'summary'
            ? renderSummary(item, index)
            : renderDefault(item, index),
        )
      )}
      {renderPagination()}
    </>
  );
};

export default ListingBlockView;
