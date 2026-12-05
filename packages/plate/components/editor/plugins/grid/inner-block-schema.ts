import { withoutThemeField } from '../block-themes';
import { withoutFields } from '../containers/inner-block-schema';
import type { InnerBlockConfig } from '../containers/types';

/*
 * The grid's default rules for the blocks inside its columns. The grid's
 * `blocksConfig` option replaces them, one block type at a time.
 */

export const DEFAULT_GRID_BLOCKS_CONFIG: Record<string, InnerBlockConfig> = {
  // Every block takes the grid's theme.
  '*': {
    schemaEnhancer: (schema, { t }) =>
      withoutThemeField(
        schema,
        t('plate.grid.innerThemeNote', {
          defaultValue:
            "Inside a grid, blocks take the grid's theme, so their own isn't offered.",
        }),
      ),
  },
  // An image uses its column's width.
  image: {
    schemaEnhancer: (schema, { t }) =>
      withoutFields(
        schema,
        ['blockWidth', 'align', 'size'],
        t('plate.grid.innerImageNote', {
          defaultValue:
            "Inside a grid, an image uses its column's width, so size and alignment aren't offered.",
        }),
      ),
  },
  // A teaser is a card in its column, with its image above its text.
  teaser: {
    schemaEnhancer: (schema, { t }) =>
      withoutFields(
        schema,
        ['align'],
        t('plate.grid.innerTeaserNote', {
          defaultValue:
            "Inside a grid, a teaser shows its image above its text, so alignment isn't offered.",
        }),
      ),
  },
};
