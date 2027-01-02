import type { SearchLayoutProps } from '@plone/types';

/**
 * The filters in a column next to the results. They come first in the page,
 * on either side, so the keyboard reaches them before the results.
 */
const SideLayout = ({
  side,
  form,
  renderFilters,
  results,
}: SearchLayoutProps & { side: 'left' | 'right' }) => {
  const filters = renderFilters('side');

  return (
    <div className="block-search__layout">
      {form}
      {filters ? (
        <div className="block-search__columns" data-side={side}>
          {filters}
          {results}
        </div>
      ) : (
        results
      )}
    </div>
  );
};

export const FacetsRightSide = (props: SearchLayoutProps) => (
  <SideLayout {...props} side="right" />
);

export const FacetsLeftSide = (props: SearchLayoutProps) => (
  <SideLayout {...props} side="left" />
);
