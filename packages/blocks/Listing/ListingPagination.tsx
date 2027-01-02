import type { ListingPagination as PaginationData } from '@plone/types';
import { Pagination } from '@plone/components';
import { useTranslation } from 'react-i18next';
import { getPageHref, getPageSize } from './pagination';

/**
 * The links to the pages of a block with results. The published page links to
 * them, so they work without JavaScript. The editor's preview has buttons.
 */
const ListingPagination = ({
  pagination,
  pageSize = pagination?.pageSize ?? getPageSize(),
  anchor,
  isEditMode,
  onPageChange,
}: {
  pagination?: PaginationData;
  /** Default: the one the results were paged by, which the loader gives. */
  pageSize?: number;
  /** The `id` that the browser scrolls to. */
  anchor: string;
  isEditMode?: boolean;
  /** Pages the editor's preview, from 1. */
  onPageChange?: (page: number) => void;
}) => {
  const { t } = useTranslation();
  if (!pagination) return null;
  const totalPages = Math.ceil(pagination.total / pageSize);
  if (totalPages < 2) return null;
  const { pageKey, path, search = '' } = pagination;

  return (
    <Pagination
      className="block-listing__pagination"
      totalPages={totalPages}
      currentPage={pagination.page - 1}
      getPageHref={
        !isEditMode && anchor && pageKey && path
          ? (page) =>
              getPageHref({ path, search, pageKey, page: page + 1, anchor })
          : undefined
      }
      onPageChange={onPageChange && ((page) => onPageChange(page + 1))}
      ariaLabel={t('blocks.listing.pagination')}
      prevLabel={t('blocks.listing.previous')}
      nextLabel={t('blocks.listing.next')}
      pageLabel={t('blocks.listing.pageLabel')}
      currentLabel={t('blocks.listing.current')}
    />
  );
};

export default ListingPagination;
