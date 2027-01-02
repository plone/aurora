import type { SearchLayoutProps } from '@plone/types';

/** The filters in a row of menus above the results. */
export const FacetsTopSide = ({
  form,
  renderFilters,
  results,
}: SearchLayoutProps) => (
  <div className="block-search__layout">
    {form}
    {renderFilters('top')}
    {results}
  </div>
);
