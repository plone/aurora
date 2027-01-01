import config from '@plone/registry';
import {
  applySchemaEnhancer,
  getStyleFieldDefinitionsFromRegistry,
  getStyleFieldsFromBlockSchema,
  resolveStyleFields,
  type ResolveStyleDefinitions,
} from '@plone/helpers';
import type {
  BlockConfigBase,
  BlocksFormData,
  StyleDefinition,
} from '@plone/types';

const DEFAULT_BLOCK_WIDTH = 'default';

const VOLTO_STYLE_SUFFIX = ':noprefix';

/**
 * The names of the CSS that volto-light-theme 6 and 7 stored instead of a
 * name, by custom property. An image could also store the CSS of its size.
 */
const VOLTO_STYLE_NAMES: Record<string, Record<string, string>> = {
  '--block-width': {
    'var(--narrow-container-width)': 'narrow',
    'var(--default-container-width)': 'default',
    'var(--layout-container-width)': 'layout',
    '100%': 'full',
  },
  '--block-alignment': {
    'var(--align-left)': 'left',
    'var(--align-center)': 'center',
    'var(--align-right)': 'right',
  },
};
const VOLTO_SIZE_NAMES: Record<string, string> = {
  'var(--size-small)': 's',
  'var(--size-medium)': 'm',
  'var(--size-large)': 'l',
};

/**
 * The name of a style value of volto-light-theme. CSS gets the name of the
 * style definition with the same CSS, such as a width that the site adds, or
 * the one that it had in volto-light-theme. Anything else stays as it is.
 */
const getVoltoStyleName = (
  value: unknown,
  definitions: readonly StyleDefinition[],
) => {
  if (typeof value === 'string') return VOLTO_SIZE_NAMES[value] ?? value;
  if (!value || typeof value !== 'object') return value;

  const css = value as Record<string, unknown>;
  const definition = definitions.find(({ style }) => {
    const entries = Object.entries(style ?? {});
    return (
      entries.length > 0 &&
      entries.every(([property, setting]) => css[property] === setting)
    );
  });
  if (definition) return definition.name;

  for (const [property, names] of Object.entries(VOLTO_STYLE_NAMES)) {
    const name = names[String(css[property])];
    if (name) return name;
  }
  return value;
};

/** The blocks of Volto whose alignment could also be a width. */
const VOLTO_MEDIA_BLOCK_TYPES = ['image', 'video', 'maps'];
const VOLTO_ALIGN_WIDTHS: Record<string, string> = {
  full: 'full',
  wide: 'default',
};

/**
 * The width of an image that floats, as in volto-light-theme 8: narrow, as the
 * text beside it, unless the image is large.
 */
const getVoltoFloatWidth = (
  blockType: string,
  align: string | undefined,
  size: string | undefined,
) => {
  if (blockType !== 'image' || (align !== 'left' && align !== 'right')) {
    return undefined;
  }
  return size === 'l' ? 'default' : 'narrow';
};

/**
 * The style fields of a registered block, such as its width, alignment and
 * size, to store at the top level of its node. volto-light-theme stores them
 * in `styles`, with a suffix: `styles['blockWidth:noprefix']`. Since version 8
 * it stores their names, and before, their CSS. A value that the block already
 * has where Aurora reads it wins, and one that the block doesn't offer is left
 * alone in `styles`.
 */
export const getMigratedStyleFields = (block: Record<string, unknown>) => {
  const blockType = block['@type'] as string;
  const blocksConfig = config.blocks?.blocksConfig as
    Record<string, BlockConfigBase> | undefined;
  const blockConfig = blocksConfig?.[blockType];
  const styleFields = getStyleFieldsFromBlockSchema(
    blockConfig?.blockSchema && {
      // With its enhancers, as the editor reads its style fields.
      blockSchema: (args) =>
        applySchemaEnhancer({
          schema:
            typeof blockConfig.blockSchema === 'function'
              ? blockConfig.blockSchema(args)
              : blockConfig.blockSchema,
          formData: block as BlocksFormData,
          blocksConfig: { [blockType]: blockConfig },
        }),
    },
    block as BlocksFormData,
  );

  const defaultBlockWidth =
    styleFields.blockWidth?.defaultValue ??
    blockConfig?.defaultBlockWidth ??
    DEFAULT_BLOCK_WIDTH;
  // Every block has a width, also one without a field for it. Without the
  // defaults, only the values that the block offers are left.
  const fieldConfigs = Object.fromEntries(
    Object.entries({ blockWidth: {}, ...styleFields }).map(
      ([fieldName, fieldConfig]) => [
        fieldName,
        { ...fieldConfig, defaultValue: undefined },
      ],
    ),
  );
  const resolveDefinitions: ResolveStyleDefinitions = (fieldName, args) =>
    blockConfig?.styleDefinitions?.[fieldName] ??
    getStyleFieldDefinitionsFromRegistry(fieldName, args);
  const getKnownValues = (data: Record<string, unknown>) =>
    resolveStyleFields({ data, fieldConfigs, resolveDefinitions }).values;

  const styles = (block.styles ?? {}) as Record<string, unknown>;
  const current = getKnownValues(block);
  const fromVolto = getKnownValues({
    '@type': blockType,
    ...Object.fromEntries(
      Object.keys(fieldConfigs).map((fieldName) => [
        fieldName,
        getVoltoStyleName(
          styles[`${fieldName}${VOLTO_STYLE_SUFFIX}`],
          resolveDefinitions(fieldName, { data: block, blockType, fieldName }),
        ),
      ]),
    ),
  });
  const alignWidth = VOLTO_MEDIA_BLOCK_TYPES.includes(blockType)
    ? VOLTO_ALIGN_WIDTHS[String(block.align)]
    : undefined;
  const size = current.size ?? fromVolto.size;
  const converted = Object.keys(fromVolto);

  return {
    ...Object.fromEntries(
      Object.entries(fromVolto).filter(([fieldName]) => !current[fieldName]),
    ),
    blockWidth:
      current.blockWidth ??
      // Volto's older alignment field decides the width, whatever is stored.
      getVoltoFloatWidth(blockType, current.align, size) ??
      fromVolto.blockWidth ??
      getVoltoFloatWidth(blockType, fromVolto.align, size) ??
      alignWidth ??
      defaultBlockWidth,
    ...(converted.length > 0
      ? {
          styles: Object.fromEntries(
            Object.entries(styles).filter(
              ([key]) =>
                !converted.some(
                  (fieldName) => key === `${fieldName}${VOLTO_STYLE_SUFFIX}`,
                ),
            ),
          ),
        }
      : {}),
  };
};
