import {
  createSlatePlugin,
  ElementApi,
  type SlateEditor,
  type TElement,
} from 'platejs';
import { toPlatePlugin, useEditorSelector } from 'platejs/react';

import { getThemeNeighbors } from './block-theme-neighbors';

export const BLOCK_THEME_NEIGHBORS_KEY = 'blockThemeNeighbors';

/**
 * Marks each top-level block with `data-theme-previous` and `data-theme-next`,
 * `same` or `different`: whether the theme changes from the block before it,
 * and to the block after it. `@plone/layout` gives a change more room.
 */
export const BaseBlockThemeNeighborsPlugin = createSlatePlugin({
  key: BLOCK_THEME_NEIGHBORS_KEY,
  inject: {
    isBlock: true,
    nodeProps: {
      transformProps: ({ editor, element, props }) =>
        element && ElementApi.isElement(element)
          ? { ...props, ...getThemeNeighbors(editor as SlateEditor, element) }
          : props,
    },
  },
});

/**
 * In the editor, a block doesn't render again when only its neighbour changes,
 * so each one subscribes to its own marks. Plate.js calls `transformProps`
 * while it renders the block, and its own plugins use hooks there too.
 */
export const BlockThemeNeighborsPlugin = toPlatePlugin(
  BaseBlockThemeNeighborsPlugin,
  {
    inject: {
      nodeProps: {
        transformProps: ({ element, props }) => {
          // eslint-disable-next-line react-hooks/rules-of-hooks
          const neighbors = useEditorSelector(
            (editor) =>
              element
                ? getThemeNeighbors(editor as SlateEditor, element as TElement)
                : undefined,
            [element],
          );
          return { ...props, ...neighbors };
        },
      },
    },
  },
);
