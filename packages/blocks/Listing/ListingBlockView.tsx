import type { ReactNode } from 'react';
import type { BlockViewProps, Brain, ListingBlockFormData } from '@plone/types';
import config from '@plone/registry';
import { useTranslation } from 'react-i18next';
import { getPageHref, getPageNumbers, getPageSize } from './pagination';
import { getQuerystring } from './querystring';

/**
 * The arrow of the previous or the next page: the chevrons of
 * `@plone/icons`, inline, because the `Icon` component adds classes outside
 * the content's classname contract.
 */
const Arrow = ({
  direction,
  label,
}: {
  direction: 'previous' | 'next';
  label: string;
}) => (
  <svg
    role="img"
    aria-label={label}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width="1.25em"
    height="1.25em"
    fill="currentColor"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d={
        direction === 'previous'
          ? 'M14.293 18.7072L15.7073 17.293L10.4144 12.0001L15.7073 6.70718L14.293 5.29297L7.58594 12.0001L14.293 18.7072Z'
          : 'M9.70718 18.7072L8.29297 17.293L13.5859 12.0001L8.29297 6.70718L9.70718 5.29297L16.4143 12.0001L9.70718 18.7072Z'
      }
    />
  </svg>
);

/**
 * View listing block component.
 * @class View
 * @extends Component
 */
const ListingBlockView = (props: BlockViewProps) => {
  const data = props.data as ListingBlockFormData;
  const HeadlineTag = data.headlineTag || 'h2';
  const ItemTitleTag = data.headlineTag === 'h2' ? 'h3' : 'h4';
  const { t } = useTranslation();
  const Link = config.getComponent('Link').component!;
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
      <Link href={item['@id']}>{item.title || item.id}</Link>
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

  // The page links keep the class of the links, which themes style.
  const renderPage = (
    page: number,
    label: ReactNode,
    className: string,
    ariaLabel?: string,
  ) => (
    <span key={className + page} className={className}>
      {pagesAreLinks ? (
        <Link
          aria-label={ariaLabel}
          href={getPageHref({
            path: pagination!.path!,
            search: pagination!.search ?? '',
            pageKey: pagination!.pageKey!,
            page,
            anchor,
          })}
        >
          {label}
        </Link>
      ) : (
        label
      )}
    </span>
  );

  const renderPagination = () => {
    if (!pagination || totalPages < 2) return null;
    const current = pagination.page;
    return (
      <nav
        className="block-listing__pagination"
        aria-label={t('blocks.listing.pagination')}
      >
        {current > 1 &&
          renderPage(
            current - 1,
            <Arrow direction="previous" label={t('blocks.listing.previous')} />,
            'block-listing__page-previous',
          )}
        {getPageNumbers(current, totalPages).map((page, index) =>
          page === null ? (
            <span
              key={`gap-${index}`}
              className="block-listing__page-gap"
              aria-hidden
            >
              …
            </span>
          ) : page === current ? (
            <span
              key={page}
              className="block-listing__page"
              aria-current="page"
            >
              {page}
            </span>
          ) : (
            renderPage(
              page,
              page,
              'block-listing__page',
              t('blocks.listing.page', { page }),
            )
          ),
        )}
        {current < totalPages &&
          renderPage(
            current + 1,
            <Arrow direction="next" label={t('blocks.listing.next')} />,
            'block-listing__page-next',
          )}
      </nav>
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
