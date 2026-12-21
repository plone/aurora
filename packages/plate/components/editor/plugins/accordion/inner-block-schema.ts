import { withContainerTheme } from '../block-themes';
import {
  withoutFields,
  type BlockSettingsSchema,
  type InnerBlockSchemaEnhancer,
} from '../containers';

export {
  enhanceInnerBlockSchema,
  withoutFields,
  type BlockSettingsSchema,
  type InnerBlockSchemaEnhancer,
} from '../containers';

/*
 * Blocks inside an accordion follow the accordion's layout, so some of their
 * own settings don't apply there. These are the accordion's default rules;
 * the `innerBlockSchemaEnhancer` option replaces them.
 */

/**
 * The accordion's rules: every block takes the accordion's theme, if it offers
 * one, so its own Theme isn't offered, and its settings show the one it
 * inherits; an Image uses the panel's full width, so its width, size and
 * alignment aren't offered.
 */
export const defaultInnerBlockSchemaEnhancer: InnerBlockSchemaEnhancer = (
  initialSchema: BlockSettingsSchema,
  context,
) => {
  const { blockType, t } = context;
  // The block's settings show the theme it inherits.
  const schema = withContainerTheme(initialSchema, context);
  if (blockType === 'image') {
    return withoutFields(
      schema,
      ['blockWidth', 'align', 'size'],
      t('plate.accordion.innerImageNote', {
        defaultValue:
          "Inside an accordion, images always use the panel's full width, so size and alignment aren't offered.",
      }),
    );
  }
  return schema;
};
