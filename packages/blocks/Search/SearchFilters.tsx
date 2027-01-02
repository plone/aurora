import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevrondownIcon } from '@plone/icons';
import type { SearchFacet, SearchFacetValue } from '@plone/types';
import { hasValue, type SearchChoices } from './address';
import { getFacetType } from './facetTypes';

export type SearchFiltersProps = {
  facets: SearchFacet[];
  choices: SearchChoices;
  onChange: (field: string, value: SearchFacetValue) => void;
  formId: string;
  placement: 'side' | 'top';
};

const countValues = (value: SearchFacetValue | undefined) =>
  Array.isArray(value) ? value.length : Number(hasValue(value));

/**
 * One filter: a `fieldset` with the fields of its type. In the row at the top
 * it's in a menu, which closes with Escape and when the focus or a click goes
 * somewhere else. The menus work without JavaScript.
 */
const Filter = ({
  facet,
  choices,
  onChange,
  formId,
  placement,
}: Omit<SearchFiltersProps, 'facets'> & { facet: SearchFacet }) => {
  const { t } = useTranslation();
  const menu = useRef<HTMLDetailsElement>(null);
  const Template = getFacetType(facet.type)?.template;

  useEffect(() => {
    const element = menu.current;
    if (placement !== 'top' || !element) return;
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !element.open) return;
      event.stopPropagation();
      element.open = false;
      element.querySelector('summary')?.focus();
    };
    const closeFromOutside = (event: Event) => {
      if (!element.contains(event.target as Node)) element.open = false;
    };
    element.addEventListener('keydown', closeWithEscape);
    document.addEventListener('pointerdown', closeFromOutside);
    document.addEventListener('focusin', closeFromOutside);
    return () => {
      element.removeEventListener('keydown', closeWithEscape);
      document.removeEventListener('pointerdown', closeFromOutside);
      document.removeEventListener('focusin', closeFromOutside);
    };
  }, [placement]);

  if (!Template) return null;
  const value = choices.facets[facet.field];
  const count = countValues(value);
  const fieldset = (
    <fieldset className="block-search__facet">
      <legend className="block-search__facet-title">{facet.title}</legend>
      {facet.kind === 'values' && !facet.options.length ? (
        // In the editor, which doesn't have the values of the page.
        <div className="block-search__sample" aria-hidden />
      ) : (
        <Template
          facet={facet}
          value={value}
          onChange={(next) => onChange(facet.field, next)}
          formId={formId}
        />
      )}
    </fieldset>
  );
  if (placement === 'side') return fieldset;

  return (
    <details ref={menu} className="block-search__menu">
      <summary className="block-search__menu-button">
        {count
          ? t('blocks.search.title-count', { title: facet.title, count })
          : facet.title}
        <ChevrondownIcon aria-hidden />
      </summary>
      <div className="block-search__menu-panel">{fieldset}</div>
    </details>
  );
};

/** The filters of the block, with the advanced ones under "More filters". */
const SearchFilters = ({ facets, ...props }: SearchFiltersProps) => {
  const { t } = useTranslation();
  const { choices, placement } = props;
  const withVisibility = (visibility: SearchFacet['visibility']) =>
    facets.filter((facet) => facet.visibility === visibility);
  const advanced = withVisibility('advanced');
  // Open from the start if one of them has a choice. After that, the visitor
  // opens and closes it.
  const [startsOpen] = useState(() =>
    advanced.some(({ field }) => hasValue(choices.facets[field])),
  );

  return (
    <div className="block-search__facets" data-placement={placement}>
      {withVisibility('always').map((facet) => (
        <Filter key={facet.field} facet={facet} {...props} />
      ))}
      {advanced.length > 0 && (
        <details open={startsOpen} className="block-search__advanced">
          <summary className="block-search__link">
            <span data-when="closed">{t('blocks.search.more-filters')}</span>
            <span data-when="open">{t('blocks.search.fewer-filters')}</span>
          </summary>
          <div className="block-search__facets" data-placement={placement}>
            {advanced.map((facet) => (
              <Filter key={facet.field} facet={facet} {...props} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
};

export default SearchFilters;
