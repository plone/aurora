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

// The image fields of a teaser's target, in the order Plone picks them.
const TARGET_IMAGE_FIELDS = ['preview_image_link', 'image'];

/**
 * The image field of a teaser's target. The target keeps the `image_field`
 * it had when it was picked, but the backend refreshes its `image_scales`:
 * a preview image set later is in the scales only. The field it names wins
 * if it has scales, else the first image field that has.
 */
export function getTeaserImageField(target: unknown): string | undefined {
  if (!target || typeof target !== 'object') return undefined;
  const { image_field: field, image_scales: scales } = target as {
    image_field?: string | null;
    image_scales?: Record<string, unknown[] | undefined> | null;
  };
  if (!scales || typeof scales !== 'object') return field || undefined;
  if (field && scales[field]?.length) return field;
  return (
    TARGET_IMAGE_FIELDS.find((name) => scales[name]?.length) ??
    (field || undefined)
  );
}
