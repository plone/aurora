// The filters of a search block as the editor sets them up, as plain
// functions: which types suit a field, and what is wrong with a filter.
// Nothing here depends on React.
import type {
  QuerystringParameter,
  SearchFacetSettings,
  SearchFacetType,
} from '@plone/types';
import { getFacetType, getFacetTypes } from '@plone/blocks/Search/facetTypes';
import {
  getIndexKinds,
  type PartialIndexes,
} from '@plone/blocks/Search/indexes';
import { canFilter, getBlockQuery } from '@plone/blocks/Search/query';
import { newItemId } from '../ObjectListWidget/objectList';

/** The type a new filter has, where it suits the field. */
const FAVORITE_TYPE = 'checkboxFacet';

/** The types of filters that suit a field. */
export function getSuitedTypes(
  field: string | undefined,
  indexes: PartialIndexes,
): SearchFacetType[] {
  const kinds = getIndexKinds(field ? indexes[field] : undefined);
  return getFacetTypes().filter(({ kind }) => kinds.includes(kind));
}

/**
 * The fields to filter by, by their titles: the ones that Plone offers for
 * queries, and the one that the filter already has.
 */
export function getFieldOptions(
  indexes: PartialIndexes,
  current?: string,
): Array<{ id: string; title: string }> {
  return Object.entries(indexes)
    .filter(
      ([name, index]) =>
        name === current ||
        (index?.enabled && getSuitedTypes(name, indexes).length > 0),
    )
    .map(([id, index]) => ({ id, title: index?.title || id }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * The filter with another field. It keeps its type if that suits the field.
 * Its label was for the other field, so it doesn't keep that one.
 */
export function withField(
  facet: SearchFacetSettings,
  field: string,
  indexes: PartialIndexes,
): SearchFacetSettings {
  if (field === facet.field) return facet;
  const { title, ...rest } = facet;
  const next = { ...rest, ...(!facet.field && title && { title }), field };
  const types = getSuitedTypes(field, indexes);
  if (!types.length || types.some(({ id }) => id === facet.type)) return next;
  return withType(
    next,
    types.find(({ id }) => id === FAVORITE_TYPE) ?? types[0],
  );
}

/** The filter with another type: in a dropdown, visitors choose one value. */
export function withType(
  facet: SearchFacetSettings,
  type: SearchFacetType,
): SearchFacetSettings {
  const next: SearchFacetSettings = { ...facet, type: type.id };
  delete next.multiple;
  if (type.kind === 'values' && type.id !== 'selectFacet') next.multiple = true;
  return next;
}

/** Whether the editor chooses between one value and several. */
export const offersMultiple = (
  facet: Pick<SearchFacetSettings, 'type' | 'multiple'>,
) => {
  const type = getFacetType(facet.type);
  return (
    type?.kind === 'values' && (type.id !== 'selectFacet' || !!facet.multiple)
  );
};

/* Filters to start from */

const STARTERS = ['portal_type', 'Subject', 'effective'] as const;
export type FilterStarter = (typeof STARTERS)[number];

/** The common filters that the site can have. */
export const getStarters = (indexes: PartialIndexes): FilterStarter[] =>
  STARTERS.filter((field) => getSuitedTypes(field, indexes).length > 0);

export const newFilter = (): SearchFacetSettings => ({ '@id': newItemId() });

/* Problems */

/** Why visitors don't see a filter. Its message has the same key. */
export type FilterProblem =
  'noField' | 'unknownField' | 'repeated' | 'inQuery' | 'unsuited';

export function getFilterProblem(
  facets: SearchFacetSettings[],
  position: number,
  indexes: PartialIndexes,
  querystring: QuerystringParameter | undefined,
): FilterProblem | undefined {
  const { field, type } = facets[position];
  if (!field) return 'noField';
  if (facets.slice(0, position).some((other) => other.field === field)) {
    return 'repeated';
  }
  // Until the indexes are loaded, nothing is known about the field.
  if (!Object.keys(indexes).length) return undefined;
  if (!indexes[field]) return 'unknownField';
  const kind = getFacetType(type)?.kind;
  if (kind && !getIndexKinds(indexes[field]).includes(kind)) return 'unsuited';
  if (kind && !canFilter(getBlockQuery(querystring), { field, kind })) {
    return 'inQuery';
  }
  return undefined;
}
