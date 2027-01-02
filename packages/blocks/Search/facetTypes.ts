import config from '@plone/registry';
import type {
  SearchBlockFormData,
  SearchFacetSettings,
  SearchFacetType,
} from '@plone/types';

export const getFacetTypes = (): SearchFacetType[] =>
  config.blocks?.blocksConfig?.search?.extensions?.facetWidgets?.types ?? [];

/**
 * The type of a filter: the one it has, or the default one if it has none or
 * one that isn't registered.
 */
export function getFacetType(id?: string): SearchFacetType | undefined {
  const types = getFacetTypes();
  return (
    types.find((type) => type.id === id) ??
    types.find((type) => type.isDefault) ??
    types[0]
  );
}

/** A filter of the block that can show: it has a field and a known type. */
export type ConfiguredFacet = {
  settings: SearchFacetSettings;
  field: string;
  kind: SearchFacetType['kind'];
  type: string;
  multiple: boolean;
};

/** The filters of a block, one for each field. */
export function getConfiguredFacets(
  data: Pick<SearchBlockFormData, 'facets'>,
): ConfiguredFacet[] {
  const fields = new Set<string>();
  return (data.facets ?? []).flatMap((settings) => {
    const type = getFacetType(settings.type);
    const { field } = settings;
    if (!field || !type || fields.has(field)) return [];
    fields.add(field);
    return [
      {
        settings,
        field,
        kind: type.kind,
        type: type.id,
        multiple: !!settings.multiple,
      },
    ];
  });
}
