import type {
  QuerystringIndexInfo,
  SearchBlockFormData,
  SearchFacet,
  SearchFacetType,
  SearchFacetValue,
  SearchSortOption,
} from '@plone/types';
import { getConfiguredFacets, type ConfiguredFacet } from './facetTypes';
import {
  ANY_OPERATIONS,
  canFilter,
  getBlockQuery,
  getFacetOptions,
  IS_TRUE,
} from './query';

/** The indexes of the site by name, or none until they're known. */
export type PartialIndexes = Partial<Record<string, QuerystringIndexInfo>>;

export const isDateIndex = (index?: QuerystringIndexInfo) =>
  !!index?.operations?.some((name) => name.includes('.operation.date.'));

const isEmpty = (value: unknown) =>
  !value || Object.keys(value as object).length === 0;

/**
 * What a visitor can choose in a filter on an index. An index without a list
 * of its values, such as the short name, has nothing to choose from.
 */
export function getIndexKinds(
  index?: QuerystringIndexInfo,
): SearchFacetType['kind'][] {
  const operations = index?.operations ?? [];
  const hasValues = !isEmpty(index?.values) || !!index?.vocabulary;
  return [
    ...(hasValues && operations.some((name) => ANY_OPERATIONS.includes(name))
      ? (['values'] as const)
      : []),
    ...(isDateIndex(index) ? (['dateRange'] as const) : []),
    ...(operations.includes(IS_TRUE) ? (['boolean'] as const) : []),
  ];
}

/**
 * The filters of a block that the page can use: the site has their index, and
 * the query of the block can be narrowed by it.
 */
export function getUsableFacets(
  data: Pick<SearchBlockFormData, 'facets' | 'querystring'>,
  indexes: PartialIndexes,
): ConfiguredFacet[] {
  const query = getBlockQuery(data.querystring);
  return getConfiguredFacets(data).filter(
    (facet) =>
      (isEmpty(indexes) || !!indexes[facet.field]) && canFilter(query, facet),
  );
}

/** A filter of the block, ready to show. */
export function toSearchFacet(
  { settings, field, kind, type, multiple }: ConfiguredFacet,
  {
    query,
    index,
    name,
    value,
  }: {
    query: ReturnType<typeof getBlockQuery>;
    index: QuerystringIndexInfo | undefined;
    /** Its parameter in the address. */
    name: string;
    value: SearchFacetValue;
  },
): SearchFacet {
  return {
    field,
    kind,
    type,
    multiple,
    name,
    title: settings.title || index?.title || field,
    visibility: settings.visibility ?? 'always',
    options:
      kind === 'values'
        ? getFacetOptions(query, field, index, value as string[])
        : [],
    value,
    settings,
  };
}

/** Both directions of some indexes to sort by. */
export function getSortOptions(
  names: string[] | undefined,
  indexes: PartialIndexes,
): SearchSortOption[] {
  return [...new Set(names ?? [])].flatMap((name) => {
    const index = indexes[name];
    const option = {
      title: getSortTitle(name, indexes),
      isDate: isDateIndex(index),
    };
    const ascending = { ...option, value: name };
    const descending = { ...option, value: `-${name}` };
    return option.isDate ? [descending, ascending] : [ascending, descending];
  });
}

/** The name of an index to sort by. */
export function getSortTitle(name: string, indexes: PartialIndexes): string {
  // The index to sort by title has a technical name: "Sortable Title".
  const { title } =
    (name === 'sortable_title' && indexes.Title) || indexes[name] || {};
  return title || name;
}

/** An order in words, such as "Title, A to Z" or "Newest first". */
export function getSortLabel(
  { value, title, isDate }: SearchSortOption,
  t: (key: string, options?: Record<string, unknown>) => string,
  /** Whether to name the date, as there are several to sort by. */
  severalDates: boolean,
): string {
  const order = value.startsWith('-') ? 'descending' : 'ascending';
  // The order of the folder has no A to Z.
  if (value.endsWith('getObjPositionInParent')) {
    return t(`blocks.search.sort.position-${order}`, { title });
  }
  if (!isDate) return t(`blocks.search.sort.${order}`, { title });
  return severalDates
    ? t(`blocks.search.sort.date-${order}`, { title })
    : t(`blocks.search.sort.${order === 'descending' ? 'newest' : 'oldest'}`);
}
