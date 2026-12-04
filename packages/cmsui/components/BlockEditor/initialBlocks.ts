import config from '@plone/registry';
import type { Value } from '@plone/plate/components/editor';
import { TITLE_BLOCK_TYPE } from '@plone/plate/components/editor/plugins/title';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';
import type { Content } from '@plone/types';

interface SchemaWithBlocks {
  properties?: Record<string, { default?: unknown } | undefined>;
}

interface InitialBlocksArgs {
  /** The content type, for example `Document`. */
  type: string;
  /** The content type's schema, from `@types`. */
  schema: SchemaWithBlocks;
  /** The item's title, written into the document's title node. */
  title?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A Plate node is an object with a `children` list. */
const isPlateValue = (value: unknown): value is Value =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((node) => isRecord(node) && Array.isArray(node.children));

/**
 * The value of the content's `main` region, if it has a non-empty one.
 */
export const getMainRegionValue = (
  content: Partial<Content> | undefined,
): Value | undefined => {
  const region = content?.blocks?.[MAIN_REGION] as
    Record<string, unknown> | undefined;
  return region?.['@type'] === PLATE_TYPE && isPlateValue(region.value)
    ? region.value
    : undefined;
};

/**
 * The value that the editor starts with when nothing else gives one: a title
 * and an empty paragraph.
 */
export const getDefaultBlocksValue = (title = ''): Value => [
  {
    type: TITLE_BLOCK_TYPE,
    children: [{ text: title }],
  },
  {
    type: 'p',
    children: [{ text: '' }],
  },
];

/**
 * The value from the default of the `blocks` field in the content type's
 * schema, the blocks that the backend gives a new item.
 *
 * The default may already have a `main` region. Otherwise it has the blocks
 * of the classic editor, which the `default` `contentNormalizer` utility turns
 * into a `main` region. It is registered on the server only, so call this
 * function from a loader.
 */
export const getSchemaBlocksValue = ({
  type,
  schema,
  title = '',
}: InitialBlocksArgs): Value | undefined => {
  const blocks = schema.properties?.blocks?.default;
  if (!isRecord(blocks) || Object.keys(blocks).length === 0) return undefined;
  const layout = schema.properties?.blocks_layout?.default;

  // The normalizer changes the content in place: keep the schema untouched.
  const content = structuredClone({
    '@type': type,
    title,
    blocks,
    blocks_layout: isRecord(layout) ? layout : { items: [] },
  }) as unknown as Content;
  const normalize = config.getUtility({
    name: 'default',
    type: 'contentNormalizer',
  }).method;
  normalize?.(content);

  return getMainRegionValue(content);
};

/**
 * The value from `config.blocks.initialBlocks`, for the content type.
 *
 * Plone Aurora expects a Plate document there. A list in Volto's shape, of
 * block types or of block data, is ignored with a warning.
 */
export const getConfigBlocksValue = (type: string): Value | undefined => {
  const initialBlocks = config.blocks?.initialBlocks as
    Record<string, unknown> | undefined;
  const value = initialBlocks?.[type];
  if (value === undefined) return undefined;
  if (!isPlateValue(value)) {
    // eslint-disable-next-line no-console
    console.warn(
      `config.blocks.initialBlocks.${type} is not a Plate document, so it is ignored. ` +
        'Each entry must be a Plate node, with `children`.',
    );
    return undefined;
  }
  return structuredClone(value);
};

/** Writes the title into the document's first title node, if it is empty. */
const withTitle = (value: Value, title: string): Value => {
  if (!title) return value;
  let done = false;
  return value.map((node) => {
    if (done || node.type !== TITLE_BLOCK_TYPE) return node;
    done = true;
    const text = (node.children as Array<{ text?: string }>)
      .map((child) => child.text ?? '')
      .join('');
    return text ? node : { ...node, children: [{ text: title }] };
  });
};

/**
 * The value that the editor starts with, for an item whose `main` region is
 * empty: the default of the content type's schema, or else the content type's
 * entry in `config.blocks.initialBlocks`. Returns `undefined` when neither
 * gives one: the editor then starts with `getDefaultBlocksValue`.
 *
 * Call it from a loader: the schema default needs the server.
 */
export const getInitialBlocksValue = (
  args: InitialBlocksArgs,
): Value | undefined => {
  const value = getSchemaBlocksValue(args) ?? getConfigBlocksValue(args.type);
  return value && withTitle(value, args.title ?? '');
};
