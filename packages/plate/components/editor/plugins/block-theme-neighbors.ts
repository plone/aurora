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

/** What a block without a theme has, as the page around the blocks. */
const NO_THEME = '';

/**
 * The name of the theme that paints a block. Two themes are different even if
 * their colours are the same. A theme without colours, such as `default`, or
 * one that isn't configured paints nothing, so it counts as none.
 */
const getTheme = (editor: SlateEditor, element: TElement) => {
  const { style, values } = getElementStyleFields(editor, element);
  if (!toSurfaceAttribute(style)['data-surface']) return NO_THEME;
  // Another style field can set the colours of a theme too, without a name.
  return String(
    (values as Record<string, unknown>).theme ?? style['--theme-color'],
  );
};

type EditorCache = {
  /** By element: Slate replaces an element when it changes. */
  themeCache: WeakMap<TElement, string>;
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
    cache = { themeCache: new WeakMap(), neighbors: new Map() };
    caches.set(editor, cache);
  }

  if (cache.blocks !== editor.children) {
    const { themeCache } = cache;
    const blocks = editor.children as TElement[];
    const themes = blocks.map((block) => {
      let theme = themeCache.get(block);
      if (theme === undefined) {
        theme = getTheme(editor, block);
        themeCache.set(block, theme);
      }
      return theme;
    });
    // Before the first block and after the last one is the page.
    const at = (index: number, theme: string): Comparison =>
      (themes[index] ?? NO_THEME) === theme ? 'same' : 'different';
    cache.neighbors = new Map(
      blocks.map((block, index) => [
        block,
        NEIGHBORS[at(index - 1, themes[index])][at(index + 1, themes[index])],
      ]),
    );
    cache.blocks = blocks;
  }

  return cache.neighbors.get(element);
};
