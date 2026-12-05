import { withoutThemeField } from '../block-themes';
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
 * The accordion's rules: every block takes the accordion's theme, so its own
 * Theme isn't offered; an Image uses the panel's full width, so its width,
 * size and alignment aren't offered.
 */
export const defaultInnerBlockSchemaEnhancer: InnerBlockSchemaEnhancer = (
  initialSchema: BlockSettingsSchema,
  { blockType, t },
) => {
  const schema = withoutThemeField(
    initialSchema,
    t('plate.accordion.innerThemeNote', {
      defaultValue:
        "Inside an accordion, blocks take the accordion's theme, so their own isn't offered.",
    }),
  );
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
