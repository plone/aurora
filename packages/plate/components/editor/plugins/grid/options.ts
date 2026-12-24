import type { SlateEditor } from 'platejs';

import {
  GRID_KEY,
  type GridGap,
  type GridLayouts,
  type GridPluginOptions,
} from './types';

export const GRID_GAPS: GridGap[] = ['s', 'm', 'l'];
export const DEFAULT_GRID_GAP: GridGap = 'm';

export const DEFAULT_GRID_LAYOUTS: GridLayouts = {
  1: [[1]],
  2: [
    [1, 1],
    [2, 1],
    [1, 2],
  ],
  3: [
    [1, 1, 1],
    [2, 1, 1],
    [1, 2, 1],
    [1, 1, 2],
  ],
  4: [[1, 1, 1, 1]],
};

export const DEFAULT_GRID_OPTIONS: GridPluginOptions = {
  maxColumns: 4,
  singleBlock: false,
  layouts: DEFAULT_GRID_LAYOUTS,
  allowedBlocks: [
    'p',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'blockquote',
    'image',
    'teaser',
    'video',
    'listing',
  ],
};

/** The grid plugin options, with the defaults for any missing one. */
export const getGridOptions = (
  editor: Pick<SlateEditor, 'getOptions'>,
): GridPluginOptions => {
  let options: Partial<GridPluginOptions> = {};
  try {
    options = editor.getOptions({ key: GRID_KEY }) ?? {};
  } catch {
    // The editor has no grid plugin.
  }

  const maxColumns = Math.max(
    1,
    Math.floor(options.maxColumns ?? DEFAULT_GRID_OPTIONS.maxColumns),
  );
  return {
    ...options,
    maxColumns,
    layouts: options.layouts ?? DEFAULT_GRID_OPTIONS.layouts,
    allowedBlocks: options.allowedBlocks ?? DEFAULT_GRID_OPTIONS.allowedBlocks,
  };
};

/** The layouts offered for a column count. */
export const getGridLayouts = (
  options: Pick<GridPluginOptions, 'layouts'>,
  count: number,
): number[][] =>
  (options.layouts[count] ?? []).filter((layout) => layout.length === count);

/** The index of the layout that matches column sizes, or `-1`. */
export const findMatchingLayout = (
  sizes: number[],
  layouts: number[][],
): number =>
  layouts.findIndex(
    (layout) =>
      layout.length === sizes.length &&
      layout.every((size, index) => size === sizes[index]),
  );

/** The equal layout for a column count. */
export const equalLayout = (count: number) =>
  Array.from({ length: count }, () => 1);

/** The grid's settings schema. */
export const getGridSchema = () => ({
  title: 'Grid',
  fieldsets: [
    {
      id: 'default',
      title: 'Default',
      fields: ['headline', 'gap', 'stack'],
    },
  ],
  properties: {
    headline: { title: 'Headline', type: 'string' },
    gap: {
      title: 'Gap',
      type: 'string',
      default: DEFAULT_GRID_GAP,
      choices: GRID_GAPS.map((gap) => [gap, gap.toUpperCase()]),
    },
    stack: { title: 'Stack on narrow widths', type: 'boolean', default: true },
  },
  required: [],
});

/** The grid's `schema` option. */
export const gridSchema = () => getGridSchema();
