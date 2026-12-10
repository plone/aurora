import { hasBlocksData } from '@plone/helpers';
import config from '@plone/registry';
import type { Value } from '@plone/plate/components/editor';
import { TITLE_BLOCK_TYPE } from '@plone/plate/components/editor/plugins/title';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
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
 * Whether the content type has blocks: a blocks field, such as the `blocks`
 * of the `volto.blocks` behavior, in its schema. Like in Volto, the forms of a
 * type without one have no blocks editor.
 */
export const schemaHasBlocks = (schema: SchemaWithBlocks): boolean =>
  hasBlocksData((schema.properties ?? {}) as unknown as Content);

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
 * Only a default with a `main` region counts. A default with the blocks of
 * the classic editor, such as Volto's content type layout editor saves, is
 * ignored: Plone Aurora does not convert it.
 */
export const getSchemaBlocksValue = ({
  schema,
}: Pick<InitialBlocksArgs, 'schema'>): Value | undefined => {
  const blocks = schema.properties?.blocks?.default;
  if (!isRecord(blocks)) return undefined;
  const value = getMainRegionValue({ blocks } as Partial<Content>);
  return value && structuredClone(value);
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

/**
 * The path of the node where the cursor starts: the first node, in document
 * order, whose type is `focus`, or a `ploneBlock` node whose block has the
 * `@type` `focus`. Returns `undefined` when no node matches.
 */
export const getInitialFocusPath = (
  value: Value,
  focus: string,
): number[] | undefined => {
  const search = (nodes: unknown[], parent: number[]): number[] | undefined => {
    for (const [index, node] of nodes.entries()) {
      if (!isRecord(node)) continue;
      const path = [...parent, index];
      if (
        node.type === focus ||
        (node.type === PLONE_BLOCK_TYPE && node['@type'] === focus)
      ) {
        return path;
      }
      if (Array.isArray(node.children)) {
        const found = search(node.children, path);
        if (found) return found;
      }
    }
    return undefined;
  };
  return search(value, []);
};

/** Writes the title into the document's first title node, if it is empty. */
export const withTitle = (value: Value, title: string): Value => {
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
 */
export const getInitialBlocksValue = (
  args: InitialBlocksArgs,
): Value | undefined => {
  const value = getSchemaBlocksValue(args) ?? getConfigBlocksValue(args.type);
  return value && withTitle(value, args.title ?? '');
};
