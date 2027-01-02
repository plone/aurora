import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchIcon } from '@plone/icons';
import type {
  BlockExtension,
  ListingBlockFormData,
  SearchBlockFormData,
  SearchBlockState,
  SearchFacetValue,
} from '@plone/types';
import DefaultTemplate from '../Listing/DefaultTemplate';
import ListingPagination from '../Listing/ListingPagination';
import {
  emptyValue,
  getChoices,
  getChosen,
  getSearchHref,
  getSearchParams,
  getViewHref,
  readForm,
  type SearchChoices,
} from './address';
import FiltersPanel from './FiltersPanel';
import { getSortLabel } from './indexes';
import SearchChips from './SearchChips';
import SearchFilters from './SearchFilters';
import SearchSelect from './SearchSelect';
import SearchViews from './SearchViews';
import { FacetsRightSide } from './layouts/SideLayout';
import { getListingVariation } from './views';

export type SearchBlockProps = {
  data: SearchBlockFormData;
  /** The layout. */
  variation?: BlockExtension;
  state: SearchBlockState;
  /** Goes to the address of a search. */
  navigate: (href: string) => void;
  isLoading?: boolean;
  isEditMode?: boolean;
  /** Pages the editor's preview, from 1. */
  onPageChange?: (page: number) => void;
};

/**
 * What the visitor chose, which the fields show at once. It starts again from
 * the address whenever that changes, also with the "Back" button, and when
 * the filters change.
 */
function useChoices(state: SearchBlockState) {
  const fromAddress = getChoices(state);
  // An editor also adds filters, and changes their fields.
  const key = [
    getSearchParams(state, fromAddress),
    ...state.facets.map(({ field, kind }) => `${field}:${kind}`),
  ].join(' ');
  const [current, setCurrent] = useState({
    key,
    choices: fromAddress,
    searchedText: fromAddress.text,
  });
  if (current.key !== key) {
    const { choices, searchedText } = current;
    // What the visitor is still typing stays in the field.
    const text =
      choices.text === searchedText ? fromAddress.text : choices.text;
    setCurrent({
      key,
      choices: { ...fromAddress, text },
      searchedText: fromAddress.text,
    });
  }
  return {
    choices: current.choices,
    /** Without the text that the visitor hasn't searched for yet. */
    searched: { ...current.choices, text: current.searchedText },
    changeView: (view: string) =>
      setCurrent({ ...current, choices: { ...current.choices, view } }),
    typeText: (text: string) =>
      setCurrent({ ...current, choices: { ...current.choices, text } }),
    choose: (choices: SearchChoices) =>
      setCurrent({ key, choices, searchedText: choices.text }),
  };
}

/**
 * The search block: a field, the filters in one of the layouts, and the
 * results, which the Listing block's variations render.
 *
 * It's a form with the address of the page, so it works without JavaScript
 * too: the fields are named as their parameters.
 */
const SearchBlock = ({
  data,
  variation,
  state,
  navigate,
  isLoading,
  isEditMode,
  onPageChange,
}: SearchBlockProps) => {
  const { t } = useTranslation();
  const formId = useId();
  const status = useRef<HTMLParagraphElement>(null);
  const { choices, searched, typeText, changeView, choose } = useChoices(state);

  const HeadlineTag = data.headlineTag || 'h2';
  // The headings of the filters and of the results go below the headline.
  const FiltersTag = data.headline ? 'h3' : 'h2';
  const anchor = `search-${state.blockId}`;
  const Layout = variation?.template ?? FacetsRightSide;
  const items = data.items ?? [];
  const total = data.pagination?.total ?? items.length;
  const isFound = !state.failed && items.length > 0;

  const search = (next: SearchChoices) => {
    choose(next);
    navigate(getSearchHref(state, next));
  };

  // What the visitor did before the page was interactive counts: a filter
  // searches, and a text stays in the field.
  const formElement = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (isEditMode || !formElement.current) return;
    const filled = readForm(formElement.current, state);
    const address = getChoices(state);
    const { text } = filled;
    const isSameSearch =
      getSearchHref(state, { ...filled, text: '' }) ===
      getSearchHref(state, { ...address, text: '' });
    if (!isSameSearch) search({ ...filled, text });
    else if (text !== address.text) typeText(text);
    // Only once, when the page becomes interactive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeFacet = (field: string, value: SearchFacetValue) =>
    search({ ...choices, facets: { ...choices.facets, [field]: value } });

  const shownFacets = state.facets.filter(
    ({ visibility }) => visibility !== 'hidden',
  );
  const chosen = getChosen(state, choices);
  const cleared: SearchChoices = {
    ...choices,
    facets: Object.fromEntries(
      state.facets.map(({ field, kind }) => [field, emptyValue(kind)]),
    ),
  };
  const countLabel = t('blocks.search.results', { count: total });

  const getStatus = () => {
    if (isLoading) return t('blocks.search.searching');
    if (state.failed) return t('blocks.search.failed-title');
    return state.text
      ? t('blocks.search.results-for', { count: total, text: state.text })
      : countLabel;
  };
  // An error and no results have a text of their own. The count is for screen
  // readers if the block doesn't show it.
  const isStatusVisible =
    isLoading || (isFound && data.showTotalResults !== false);

  const dates = new Set(
    state.sortOptions
      .filter(({ isDate }) => isDate)
      .map(({ value }) => value.replace(/^-/, '')),
  );
  // The results, in a variation of the Listing block. One that isn't
  // registered shows the default one.
  const listing = {
    ...data,
    '@type': 'listing',
    variation: choices.view || data.listingBodyTemplate,
  } as unknown as ListingBlockFormData;
  const ResultsTemplate =
    getListingVariation(listing.variation)?.template ?? DefaultTemplate;
  const toViewHref = (view: string) =>
    getViewHref(
      state,
      searched,
      view === state.views[0].id ? '' : view,
      data.pagination,
    );

  const form = (
    <form
      ref={formElement}
      id={formId}
      role="search"
      aria-label={data.headline || t('blocks.search.label')}
      className="block-search__form"
      action={state.path}
      inert={isEditMode}
      onSubmit={(event) => {
        event.preventDefault();
        search(choices);
      }}
    >
      {state.otherParams.map(([name, value], index) => (
        <input key={index} type="hidden" name={name} value={value} />
      ))}
      {choices.view && (
        <input type="hidden" name={state.names.view} value={choices.view} />
      )}
      <div className="block-search__field">
        <SearchIcon aria-hidden />
        <input
          type="search"
          name={state.names.text}
          aria-label={t('blocks.search.words')}
          placeholder={t('blocks.search.words')}
          value={choices.text}
          onChange={(event) => typeText(event.target.value)}
        />
      </div>
      <button type="submit" className="block-search__submit">
        <SearchIcon aria-hidden />
        <span>{t('blocks.search.submit')}</span>
      </button>
    </form>
  );

  const renderFilters = (placement: 'side' | 'top') => {
    if (!shownFacets.length) return null;
    const title = data.facetsTitle || t('blocks.search.filters');
    const filters = { facets: shownFacets, choices, onChange: changeFacet };
    return (
      <section
        className="block-search__filters"
        data-placement={placement}
        aria-label={title}
        inert={isEditMode}
      >
        <div className="block-search__filters-inline">
          {placement === 'side' && (
            <FiltersTag className="block-search__filters-title">
              {title}
            </FiltersTag>
          )}
          <SearchFilters {...filters} formId={formId} placement={placement} />
          <noscript>
            <button
              type="submit"
              form={formId}
              className="block-search__secondary"
            >
              {t('blocks.search.apply')}
            </button>
          </noscript>
        </div>
        <FiltersPanel
          count={chosen.length}
          showLabel={
            isLoading
              ? t('blocks.search.searching')
              : t('blocks.search.show-results', { count: total })
          }
          onClear={() => search(cleared)}
        >
          {(panelFormId) => (
            <SearchFilters {...filters} formId={panelFormId} placement="side" />
          )}
        </FiltersPanel>
      </section>
    );
  };

  const results = (
    <div className="block-search__results" id={anchor}>
      <SearchChips
        chosen={chosen}
        cleared={cleared}
        getHref={(next) => getSearchHref(state, next)}
        onNavigate={search}
        fallback={status}
      />
      <div className="block-search__bar" data-empty={!isFound || undefined}>
        <p
          ref={status}
          role="status"
          tabIndex={-1}
          className="block-search__status"
          data-hidden={!isStatusVisible || undefined}
        >
          {getStatus()}
        </p>
        {state.sortOptions.length > 0 && (
          <label className="block-search__sort">
            {t('blocks.search.sort.label')}
            <SearchSelect
              form={formId}
              name={state.names.sort}
              value={choices.sort}
              onChange={(event) =>
                search({ ...choices, sort: event.target.value })
              }
            >
              <option value="">
                {state.text
                  ? t('blocks.search.sort.relevance')
                  : t('blocks.search.sort.default')}
              </option>
              {state.sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {getSortLabel(option, t, dates.size > 1)}
                </option>
              ))}
            </SearchSelect>
          </label>
        )}
        {isFound && state.views.length > 1 && (
          <SearchViews
            views={state.views}
            current={choices.view || state.views[0].id}
            getHref={toViewHref}
            onChange={(view) => {
              changeView(view === state.views[0].id ? '' : view);
              navigate(toViewHref(view));
            }}
            isEditMode={isEditMode}
          />
        )}
      </div>
      <div
        className="block-search__items"
        data-loading={isLoading || undefined}
      >
        {isFound && (
          <ResultsTemplate
            items={items}
            data={listing}
            titleTag={data.headlineTag === 'h3' ? 'h4' : 'h3'}
            isEditMode={isEditMode}
          />
        )}
        {state.failed && (
          <div className="block-search__message">
            <strong>{t('blocks.search.failed-title')}</strong>
            <p>{t('blocks.search.failed-hint')}</p>
            <a
              className="block-search__secondary"
              href={getSearchHref(state, choices)}
              onClick={(event) => {
                event.preventDefault();
                search(choices);
              }}
            >
              {t('blocks.search.try-again')}
            </a>
          </div>
        )}
        {!state.failed && !items.length && (
          <div className="block-search__message">
            <strong>
              {state.text
                ? t('blocks.search.no-results-for', { text: state.text })
                : t('blocks.search.no-results')}
            </strong>
            <p>
              {chosen.length
                ? t('blocks.search.no-results-hint-filters')
                : t('blocks.search.no-results-hint')}
            </p>
          </div>
        )}
      </div>
      {isFound && (
        <ListingPagination
          pagination={data.pagination}
          anchor={anchor}
          isEditMode={isEditMode}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );

  return (
    <div className="block-search__container">
      {data.headline && (
        <HeadlineTag className="block-search__headline">
          {data.headline}
        </HeadlineTag>
      )}
      <Layout form={form} renderFilters={renderFilters} results={results} />
    </div>
  );
};

export default SearchBlock;
