import type {
  GetQuerystringResponse,
  GetSiteResponse,
  SearchBlockFormData,
  SearchBlockState,
  SearchFacet,
  SearchSortOption,
} from '@plone/types';
import {
  findPagedBlocks,
  getPageSearch,
  searchBlockPage,
  type LoadPagedBlocksArgs,
} from '../helpers/pagedBlocks';
import { getPageKey } from '../Listing/pagination';
import {
  getNames,
  getParameterName,
  getSearchParams,
  hasValue,
  readAddress,
} from './address';
import { getConfiguredFacets, type ConfiguredFacet } from './facetTypes';
import { migrateSearchData } from './migration';
import {
  canFilter,
  getBlockQuery,
  getFacetOptions,
  narrowQuery,
  type Indexes,
} from './query';

export type LoadSearchBlocksArgs = LoadPagedBlocksArgs & {
  cli: LoadPagedBlocksArgs['cli'] & {
    getQuerystring: (args: {
      path?: string;
      language?: string;
    }) => Promise<{ data: GetQuerystringResponse }>;
    getSite: () => Promise<{ data: GetSiteResponse }>;
  };
  locale?: string;
};

type PartialIndexes = Partial<Indexes> & Partial<Record<string, any>>;

const isDateIndex = (index?: { operations?: string[] | null }) =>
  !!index?.operations?.some((name) => name.includes('.operation.date.'));

/** Both directions of each index that the block offers to sort by. */
function getSortOptions(
  data: SearchBlockFormData,
  indexes: PartialIndexes,
): SearchSortOption[] {
  if (!data.showSortOn) return [];
  return [...new Set(data.sortOnOptions ?? [])].flatMap((name) => {
    const index = indexes[name];
    // The index to sort by title has a technical name: "Sortable Title".
    const { title } =
      (name === 'sortable_title' && indexes.Title) || index || {};
    const option = { title: title || name, isDate: isDateIndex(index) };
    const ascending = { ...option, value: name };
    const descending = { ...option, value: `-${name}` };
    return option.isDate ? [descending, ascending] : [ascending, descending];
  });
}

/** In how many results to look for the values of an index. */
const MAX_VALUE_RESULTS = 500;

/**
 * The values of the indexes that the backend doesn't list for the visitor, by
 * index. Plone lists the tags and the users only to who is logged in, as some
 * can be of private content. These are the ones of the content that the
 * visitor finds with the query of the block, so they can see all of them.
 */
async function getVisibleValues(
  { cli, content, locale }: LoadSearchBlocksArgs,
  data: SearchBlockFormData,
  fields: string[],
): Promise<PartialIndexes> {
  const { data: results } = await cli.querystringSearch({
    query: getBlockQuery(data.querystring),
    depth: data.querystring?.depth,
    b_size: MAX_VALUE_RESULTS,
    metadata_fields: fields,
    path: content['@id'],
    post: true,
  });
  const { compare } = new Intl.Collator(locale);
  return Object.fromEntries(
    fields.map((field) => {
      const values = new Set(
        results.items.flatMap((item) => {
          const value = (item as unknown as Record<string, unknown>)[field];
          return (Array.isArray(value) ? value : [value]).filter(
            (one): one is string => typeof one === 'string' && !!one,
          );
        }),
      );
      return [
        field,
        Object.fromEntries(
          [...values].sort(compare).map((value) => [value, { title: value }]),
        ),
      ];
    }),
  );
}

const isEmptyObject = (value: unknown) =>
  !value || Object.keys(value as object).length === 0;

/** A filter shows if there is something to choose in it. */
const hasChoices = ({ kind, options }: SearchFacet) =>
  kind !== 'values' || options.length > 0;

/**
 * Searches for what the address asks the search blocks of the content, and
 * fills in the results and the filters, so the server renders them.
 * Registered as a `rootContentSubRequest` utility.
 */
export async function loadSearchBlocks(args: LoadSearchBlocksArgs) {
  const { cli, content, request, path, locale } = args;
  const { blocks, several } = findPagedBlocks<SearchBlockFormData>(
    args,
    'search',
  );
  if (!blocks.length) return;

  const searches = blocks.map(({ id, block }) => {
    const data = migrateSearchData(block);
    const query = getBlockQuery(data.querystring);
    return {
      id,
      block,
      data,
      query,
      facets: getConfiguredFacets(data).filter((facet) =>
        canFilter(query, facet),
      ),
    };
  });

  // The titles and the values of the indexes, in the language of the page.
  // Without them, the filters show the ids, and the search still works.
  let indexes: PartialIndexes = {};
  if (searches.some(({ data, facets }) => facets.length || data.showSortOn)) {
    try {
      const { data } = await cli.getQuerystring({
        path: content['@id'],
        language: locale,
      });
      indexes = { ...data.sortable_indexes, ...data.indexes };
    } catch {
      // See above.
    }
  }

  // The time zone of the site, in which the visitor's days start and end. All
  // the blocks share the request, which only a search by date needs.
  let timeZone: Promise<string> | undefined;
  const getTimeZone = () =>
    (timeZone ??= cli
      .getSite()
      .then(({ data }) => data['plone.portal_timezone'] || 'UTC')
      .catch(() => 'UTC'));

  await Promise.all(
    searches.map(async ({ id, block, data, query, facets }, position) => {
      const sortOptions = getSortOptions(data, indexes);
      const { choices, otherParams } = readAddress(getPageSearch(request), {
        blockId: id,
        several,
        readPlain: position === 0,
        facets,
        sortOptions: sortOptions.map(({ value }) => value),
      });

      // The filters to choose from, whose values the backend doesn't list. A
      // filter that isn't shown has only the values in the address.
      const unlisted = facets
        .filter(
          ({ field, kind, settings }) =>
            kind === 'values' &&
            settings.visibility !== 'hidden' &&
            isEmptyObject(indexes[field]?.values),
        )
        .map(({ field }) => field);
      const visibleValues = unlisted.length
        ? getVisibleValues(args, data, unlisted).catch(() => ({}))
        : Promise.resolve({});

      const toFacet = (
        facet: ConfiguredFacet,
        found: PartialIndexes,
      ): SearchFacet => {
        const { settings, field, kind, type, multiple } = facet;
        const value = choices.facets[field];
        return {
          field,
          kind,
          type,
          multiple,
          name: getParameterName(field, id, several),
          title: settings.title || indexes[field]?.title || field,
          visibility: settings.visibility ?? 'always',
          options:
            kind === 'values'
              ? getFacetOptions(
                  query,
                  field,
                  found[field] ? { values: found[field] } : indexes[field],
                  value as string[],
                )
              : [],
          value,
        };
      };

      const names = getNames(id, several);
      const searchResults = async () => {
        const needsTimeZone = facets.some(
          ({ field, kind }) =>
            kind === 'dateRange' && hasValue(choices.facets[field]),
        );
        const querystring = narrowQuery({
          querystring: data.querystring,
          choices,
          facets,
          indexes,
          timeZone: needsTimeZone ? await getTimeZone() : undefined,
        });
        // Nothing in the block's query has what the visitor chose.
        if (!querystring) return { items: [] };

        // The links to the other pages have the parameters of the block, also
        // in a page that an address of Volto opened.
        const search = getSearchParams(
          {
            names,
            otherParams,
            path,
            facets: facets.map(({ field }) => ({
              field,
              name: getParameterName(field, id, several),
            })),
          },
          choices,
        );
        const pageKey = getPageKey(id, several);
        const page = getPageSearch(request).get(pageKey);
        if (page) search.set(pageKey, page);
        return searchBlockPage(args, { id, several, querystring, search });
      };

      const [found, results] = await Promise.all([
        visibleValues,
        // The visitor sees that the search failed, and not that there's
        // nothing to find.
        searchResults().catch(() => undefined),
      ]);
      const state: SearchBlockState = {
        blockId: id,
        path,
        names,
        otherParams,
        text: choices.text,
        sort: choices.sort,
        sortOptions,
        facets: facets
          .map((facet) => toFacet(facet, found as PartialIndexes))
          .filter(hasChoices),
        ...(!results && { failed: true }),
      };
      delete block.pagination;
      Object.assign(block, { items: [], ...results, search: state });
    }),
  );
}
