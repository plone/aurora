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

/**
 * The attributes a teaser keeps of its target: what it shows (title,
 * description, kicker, image) and what links to it.
 */
export const TEASER_TARGET_ATTRS = [
  '@id',
  '@type',
  'Title',
  'title',
  'Description',
  'description',
  'head_title',
  'hasPreviewImage',
  'image_field',
  'image_scales',
] as const;

type Target = Record<string, unknown>;

/** The attributes of `item` that a teaser keeps of its target. */
export function pickTeaserTarget(item: Target): Target {
  return Object.fromEntries(
    TEASER_TARGET_ATTRS.filter((attr) => attr in item).map((attr) => [
      attr,
      item[attr],
    ]),
  );
}

const text = (...values: unknown[]) =>
  (values.find((value) => typeof value === 'string' && value) as string) ?? '';

/**
 * The texts a teaser shows of its target: its title, description and kicker
 * (`head_title`).
 */
export function getTeaserTargetTexts(target: Target | undefined) {
  return {
    title: text(target?.title, target?.Title),
    description: text(target?.description, target?.Description),
    head_title: text(target?.head_title),
  };
}

/**
 * The block's texts for a new target. A teaser whose content isn't
 * customized (`overwrite`) shows its target's texts, so they follow the
 * target: the ones of the previous target don't stay. A customized teaser
 * keeps its texts, and only fills in the empty ones.
 */
export function getTeaserTextsForTarget(
  data: Record<string, unknown>,
  target: Target | undefined,
) {
  const texts = getTeaserTargetTexts(target);
  if (!data.overwrite) return texts;
  return {
    title: text(data.title) || texts.title,
    description: text(data.description) || texts.description,
    head_title: text(data.head_title) || texts.head_title,
  };
}

/**
 * The target of a teaser, if it's an item of the site: an external link
 * has nothing to refresh from.
 */
export function getTeaserContentTarget(href: unknown): Target | undefined {
  const target = Array.isArray(href) ? href[0] : href;
  if (!target || typeof target !== 'object') return undefined;
  const id = (target as Target)['@id'];
  return typeof id === 'string' &&
    id.startsWith('/') &&
    (target as Target)['@type']
    ? (target as Target)
    : undefined;
}
