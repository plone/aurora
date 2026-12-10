/**
 * The value of a `Relation Choice` field, such as `preview_image_link`.
 * plone.restapi serializes it as one summary of the target, and Nick as a
 * list with that one summary. An empty list, like `null`, means no target.
 */
export type RelationChoiceValue<T> = T | T[] | null | undefined;

/**
 * The target of a `Relation Choice` field, in either serialization: the
 * summary itself (plone.restapi) or the first item of a list (Nick).
 *
 * @param value - The field value.
 * @returns The target summary, or `undefined` when there is none.
 */
export function getRelationTarget<T>(
  value: RelationChoiceValue<T>,
): T | undefined {
  const target = Array.isArray(value) ? value[0] : value;
  return target ?? undefined;
}

/** The summary of an image relation target, as far as its image goes. */
export type RelationImageTarget = {
  '@id'?: string;
  image_field?: string | null;
  image_scales?: Record<string, unknown[] | undefined> | null;
};

/** An image of a relation target, with the path its URLs are relative to. */
export type RelationImage<I = Record<string, unknown>> = I & {
  download: string;
  base_path: string;
};

/**
 * The image of the target of a relation field, such as `preview_image_link`,
 * in either serialization. It is the first `image_scales` entry of the
 * target's `image_field` (`image` by default), with its `base_path` set: its
 * own one, or else the target's `@id`. Its URLs (`download` and those of its
 * `scales`) are relative to that path.
 *
 * @param value - The relation field value: a target summary, or a list of them.
 * @returns The image, or `undefined` when the target has no image.
 */
export function getRelationImage<I = Record<string, unknown>>(
  value: unknown,
): RelationImage<I> | undefined {
  const target = getRelationTarget(
    value as RelationChoiceValue<RelationImageTarget>,
  );
  if (!target || typeof target !== 'object') return undefined;
  const field = target.image_field || 'image';
  const image = target.image_scales?.[field]?.[0] as
    (I & { download?: unknown; base_path?: string }) | undefined;
  if (!image || typeof image.download !== 'string') return undefined;
  const basePath = image.base_path || target['@id'];
  if (!basePath) return undefined;
  return {
    ...image,
    download: image.download,
    base_path: basePath.replace(/\/+$/, ''),
  } as RelationImage<I>;
}
