import config from '@plone/registry';
import { resolveBlockVariation } from '@plone/helpers';
import type {
  BlockExtension,
  SearchBlockFormData,
  SearchBlockState,
  SearchView,
} from '@plone/types';

const getListing = () => config.blocks?.blocksConfig?.listing;

/**
 * The variation of the Listing block with an `id`. One that isn't registered
 * gives the default one.
 */
export const getListingVariation = (id?: string): BlockExtension | undefined =>
  resolveBlockVariation(getListing(), { variation: id });

/**
 * The views that visitors can switch between: the one of the block, which is
 * the first, and the others that the editor chose. The ones that the site
 * doesn't have don't count, and there are none without two to choose from.
 */
export function getViews(
  data: Pick<SearchBlockFormData, 'listingBodyTemplate' | 'availableViews'>,
): SearchView[] {
  const own = getListingVariation(data.listingBodyTemplate);
  if (!own || !Array.isArray(data.availableViews)) return [];
  const others = [...new Set(data.availableViews)].flatMap(
    (id) =>
      getListing()?.variations?.find(
        (variation) => variation.id === id && id !== own.id,
      ) ?? [],
  );
  if (!others.length) return [];
  return [own, ...others].map(({ id, title }) => ({ id, title }));
}

/** The views that the address can ask for: all but the one of the block. */
export const getOtherViews = (views: SearchBlockState['views']): string[] =>
  views.slice(1).map(({ id }) => id);

/** The name of a view, which is translated for the ones of Plone Aurora. */
export const getViewTitle = (
  { id, title }: Pick<SearchView, 'id' | 'title'>,
  t: (key: string, options?: Record<string, unknown>) => string,
): string => t(`blocks.search.views.${id}`, { defaultValue: title });
