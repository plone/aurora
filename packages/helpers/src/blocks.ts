import type {
  BlockConfigBase,
  BlockExtension,
  BlocksFormData,
  Content,
  JSONSchema,
  SchemaEnhancerArgs,
  User,
} from '@plone/types';

export function hasBlocksData(content: Content) {
  return (
    Object.keys(content).find(
      (key) => key !== 'volto.blocks' && key.endsWith('blocks'),
    ) !== undefined
  );
}

type RestrictedContext = {
  properties?: Content;
  navRoot?: Content;
  contentType?: string;
  user?: User | null;
};

/**
 * Whether a block is restricted, that is, not offered in the block chooser.
 * `restricted` can be a boolean or a function that decides from the context:
 * the content being edited, its navigation root, its type, and the user.
 */
export function isBlockRestricted(
  block: Pick<BlockConfigBase, 'restricted'> & Partial<BlockConfigBase>,
  { properties, navRoot, contentType, user }: RestrictedContext = {},
): boolean {
  return typeof block.restricted === 'function'
    ? Boolean(
        block.restricted({
          properties: properties as Content,
          block: block as BlockConfigBase,
          navRoot: navRoot as Content,
          contentType: contentType as string,
          user: user as User,
        }),
      )
    : Boolean(block.restricted);
}

// Schemas may hold functions (validators, side effects) and components, so
// they are cloned by hand: plain objects and arrays are copied, anything else
// is kept as it is.
function cloneSchema<T>(value: T): T {
  if (Array.isArray(value)) return value.map(cloneSchema) as T;
  if (value && typeof value === 'object' && !('$$typeof' in value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cloneSchema(item)]),
    ) as T;
  }
  return value;
}

/**
 * The variation of a block that its data selects: the one whose `id` is the
 * block's `variation`, or else the default one, also when the block stores a
 * variation that no longer exists. `undefined` for a block without
 * variations, or when none is selected and none is the default.
 */
export function resolveBlockVariation(
  blockConfig: Pick<BlockConfigBase, 'variations'> | null | undefined,
  data: Record<string, unknown> | null | undefined,
): BlockExtension | undefined {
  const variations = blockConfig?.variations ?? [];
  return (
    variations.find((item) => item.id === data?.variation) ??
    variations.find((item) => item.isDefault)
  );
}

/**
 * Adds the "Variation" field to a block's schema, first in its first
 * fieldset, when the block has more than one variation to choose from. The
 * field has the shape of Volto's, and the default variation as its default. A
 * schema with its own `variation` field keeps it. The original schema is not
 * changed.
 */
export function withVariationField<
  T extends Pick<JSONSchema, 'fieldsets' | 'properties'>,
>(
  schema: T,
  variations: readonly BlockExtension[] | undefined,
  title = 'Variation',
): T {
  if (!variations || variations.length < 2) return schema;
  if (schema.properties && 'variation' in schema.properties) return schema;

  const [first, ...rest] = schema.fieldsets?.length
    ? schema.fieldsets
    : [{ id: 'default', title: 'Default', fields: [] }];
  return {
    ...schema,
    fieldsets: [{ ...first, fields: ['variation', ...first.fields] }, ...rest],
    properties: {
      ...schema.properties,
      variation: {
        title,
        choices: variations.map((item) => [item.id, item.title]),
        noValueOption: false,
        default: variations.find((item) => item.isDefault)?.id,
      },
    },
  };
}

/**
 * Applies the schema enhancers of a block to its schema, like its settings
 * form does: the enhancer of the selected variation (or of the default one,
 * if none is selected), then the block's own `schemaEnhancer`. The original
 * schema is not changed.
 */
export function applySchemaEnhancer({
  schema,
  formData,
  blocksConfig,
  intl,
  navRoot,
  contentType,
}: {
  schema: JSONSchema;
  formData: BlocksFormData;
  blocksConfig: Partial<Record<string, BlockConfigBase>>;
  intl?: SchemaEnhancerArgs['intl'];
  navRoot?: Content;
  contentType?: string;
}): JSONSchema {
  const blockConfig = blocksConfig[formData['@type']];
  const variations = blockConfig?.variations ?? [];
  const args = { formData, intl, navRoot, contentType };

  let enhanced = schema;
  if (variations.length > 0) {
    const variation = resolveBlockVariation(blockConfig, formData);
    enhanced = variation?.schemaEnhancer
      ? variation.schemaEnhancer({ schema: cloneSchema(schema), ...args })
      : cloneSchema(schema);
  }

  if (blockConfig?.schemaEnhancer) {
    enhanced = blockConfig.schemaEnhancer({
      schema: enhanced === schema ? cloneSchema(schema) : enhanced,
      ...args,
    });
  }

  return enhanced || schema;
}
