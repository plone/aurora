import config from '@plone/registry';
import { applySchemaEnhancer, withVariationField } from '@plone/helpers';
import type { BlockConfigBase, BlocksFormData } from '@plone/types';
import type { Path, SlateEditor } from 'platejs';

import {
  emptySettingsSchema,
  offersBlockTheme,
  withThemeField,
} from '../block-themes';
import { getTranslation } from '../i18n';
import { enhanceInnerBlockSchema } from './inner-block-schema';
import { getBlockContainer } from './registry';
import type { BlockSettingsSchema } from './types';

const getGlobalBlockConfig = (blockType: string) =>
  (
    config as unknown as {
      blocks?: { blocksConfig?: Record<string, BlockConfigBase> };
    }
  )?.blocks?.blocksConfig?.[blockType];

const resolveSchema = (
  schema: BlockConfigBase['blockSchema'],
  args: Record<string, unknown>,
): BlockSettingsSchema =>
  (typeof schema === 'function'
    ? (schema as (args: Record<string, unknown>) => unknown)(args)
    : schema) as BlockSettingsSchema;

const getInContainer = (editor: SlateEditor | undefined, at?: Path) => {
  if (!editor?.api || !at) return false;
  try {
    return !!getBlockContainer(editor, at);
  } catch {
    return false;
  }
};

/**
 * The config of a Plone block, as it applies at a path. Its `blockSchema`
 * has the Variation field, if the block has more than one variation, and the
 * Theme field of the block themes, if the block offers one (see
 * `block-themes`), even when the block has no schema of its own. The
 * `schemaEnhancer` of the selected variation and the block's own apply between
 * the two, so they can change the Variation field, or add a Theme field of
 * their own. Inside a container, the container's overrides apply: the schema
 * goes through the container's schema enhancers. Without an editor or `at`,
 * it's the global config, with those fields.
 */
export const getBlockConfig = (
  editor: SlateEditor | undefined,
  blockType: string,
  { at }: { at?: Path } = {},
): BlockConfigBase | undefined => {
  const blockConfig = getGlobalBlockConfig(blockType);
  if (!blockConfig) return blockConfig;

  const themed = offersBlockTheme(blockType, 'plone');
  const inContainer = getInContainer(editor, at);
  const { variations } = blockConfig;
  const hasVariations = !!variations && variations.length > 1;
  const hasEnhancers =
    !!blockConfig.schemaEnhancer ||
    !!variations?.some((variation) => variation.schemaEnhancer);
  const changed = themed || hasVariations || hasEnhancers;
  if (!changed && (!inContainer || !blockConfig.blockSchema)) {
    return blockConfig;
  }

  const blockSchema = blockConfig.blockSchema;
  const t = editor?.plugins ? getTranslation(editor).t : undefined;
  return {
    ...blockConfig,
    blockSchema: ((args: Record<string, unknown>) => {
      let schema = blockSchema
        ? resolveSchema(blockSchema, args)
        : emptySettingsSchema(
            typeof blockConfig.title === 'string' ? blockConfig.title : '',
          );
      if (hasVariations) {
        schema = withVariationField(
          schema,
          variations,
          t?.('plate.blockSettings.variation', { defaultValue: 'Variation' }),
        );
      }
      if (hasEnhancers) {
        const formData = (args?.formData ?? args?.data ?? {}) as BlocksFormData;
        schema = applySchemaEnhancer({
          // An enhancer may add its fields to the first fieldset.
          schema: schema.fieldsets?.length
            ? schema
            : {
                ...schema,
                fieldsets: [{ id: 'default', title: 'Default', fields: [] }],
              },
          formData: { ...formData, '@type': blockType },
          blocksConfig: { [blockType]: blockConfig },
          t,
        });
      }
      if (themed) schema = withThemeField(schema, { t });
      if (inContainer) {
        schema = enhanceInnerBlockSchema(editor!, at!, schema, blockType);
      }
      return schema;
    }) as BlockConfigBase['blockSchema'],
  };
};
