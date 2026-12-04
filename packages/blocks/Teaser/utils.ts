import { getStyleFieldValue } from '@plone/helpers';
import type { BlockGetSizesArgs } from '@plone/types';
import { getContainerImageSizes } from '../helpers/imageSizes';

/**
 * Build the `sizes` attribute for the teaser's image. The image fills the
 * teaser's width: its block width, or the column it renders in.
 */
export function getTeaserBlockSizes({
  data,
  columnWidth = 1,
}: BlockGetSizesArgs): string {
  const blockWidth =
    getStyleFieldValue(data as Record<string, unknown>, 'blockWidth') ??
    'default';

  return getContainerImageSizes({ blockWidth, share: columnWidth });
}
