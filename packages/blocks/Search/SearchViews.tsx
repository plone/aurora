import { useTranslation } from 'react-i18next';
import type { SearchView } from '@plone/types';
import { getViewTitle } from './views';

/**
 * Switches between the views of the results. Each one is a link to the same
 * search, so they work without JavaScript, and in another tab.
 */
const SearchViews = ({
  views,
  current,
  getHref,
  onChange,
  isEditMode,
}: {
  views: SearchView[];
  current: string;
  getHref: (view: string) => string;
  onChange: (view: string) => void;
  isEditMode?: boolean;
}) => {
  const { t } = useTranslation();

  return (
    <div
      role="group"
      aria-label={t('blocks.search.views.label')}
      className="block-search__views"
      inert={isEditMode}
    >
      {views.map((view) => (
        <a
          key={view.id}
          className="block-search__view"
          href={getHref(view.id)}
          aria-current={view.id === current ? 'true' : undefined}
          onClick={(event) => {
            // A new tab or window gets the address of the link.
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return;
            }
            event.preventDefault();
            if (view.id !== current) onChange(view.id);
          }}
        >
          {getViewTitle(view, t)}
        </a>
      ))}
    </div>
  );
};

export default SearchViews;
