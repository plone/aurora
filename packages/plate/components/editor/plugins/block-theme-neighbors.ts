import type { SlateEditor, TElement } from 'platejs';

import { toSurfaceAttribute } from './block-theme-surface';
import { getElementStyleFields } from './style-fields-plugin';

type Comparison = 'same' | 'different';

/** Whether the blocks before and after a block have its theme. */
export type ThemeNeighbors = {
  'data-theme-previous': Comparison;
  'data-theme-next': Comparison;
};

// Shared objects, so a block whose marks don't change doesn't render again.
const compare = (previous: Comparison, next: Comparison): ThemeNeighbors => ({
  'data-theme-previous': previous,
  'data-theme-next': next,
});
const NEIGHBORS = {
  same: {
    same: compare('same', 'same'),
    different: compare('same', 'different'),
  },
  different: {
    same: compare('different', 'same'),
    different: compare('different', 'different'),
  },
};

/** The background of the page, where a block without a theme is. */
const PAGE = '';

/** The background that a block's theme paints, or the page's without one. */
const getBackground = (editor: SlateEditor, element: TElement) => {
  const { style } = getElementStyleFields(editor, element);
  return toSurfaceAttribute(style)['data-surface']
    ? String(style['--theme-color'])
    : PAGE;
};

type EditorCache = {
  /** By element: Slate replaces an element when it changes. */
  backgrounds: WeakMap<TElement, string>;
  blocks?: unknown;
  neighbors: Map<TElement, ThemeNeighbors>;
};
const caches = new WeakMap<SlateEditor, EditorCache>();

/**
 * The marks of a top-level block, for the spacing at a change of theme. They
 * are calculated once for each value of the editor, for all its blocks. A
 * block nested in another one has none.
 *
 * It compares the blocks of the value and never looks up a path: while the
 * editor updates, the paths of the blocks after an inserted one are outdated.
 */
export const getThemeNeighbors = (
  editor: SlateEditor,
  element: TElement,
): ThemeNeighbors | undefined => {
  let cache = caches.get(editor);
  if (!cache) {
    cache = { backgrounds: new WeakMap(), neighbors: new Map() };
    caches.set(editor, cache);
  }

  if (cache.blocks !== editor.children) {
    const { backgrounds } = cache;
    const blocks = editor.children as TElement[];
    const colors = blocks.map((block) => {
      let background = backgrounds.get(block);
      if (background === undefined) {
        background = getBackground(editor, block);
        backgrounds.set(block, background);
      }
      return background;
    });
    // Before the first block and after the last one is the page.
    const at = (index: number, color: string): Comparison =>
      (colors[index] ?? PAGE) === color ? 'same' : 'different';
    cache.neighbors = new Map(
      blocks.map((block, index) => [
        block,
        NEIGHBORS[at(index - 1, colors[index])][at(index + 1, colors[index])],
      ]),
    );
    cache.blocks = blocks;
  }

  return cache.neighbors.get(element);
};
