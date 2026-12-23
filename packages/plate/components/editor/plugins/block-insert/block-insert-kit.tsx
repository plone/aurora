import type { Path, SlateEditor, TElement } from 'platejs';

import { createPlatePlugin } from 'platejs/react';

import {
  BlockInsertPoint,
  PageEndInsertPoint,
  type InsertScope,
} from '../../../ui/block-insert-point';
import { getGridOptions } from '../grid/options';
import { GRID_COLUMN_KEY } from '../grid/types';

/**
 * The gap after a piece of the stack, as `@plone/layout`'s `content.css`
 * sets it: the block's bottom padding. `--block-spacing-after` isn't
 * inherited, so it's read on the block and passed on to its insert point.
 */
const BLOCK_GAP =
  'var(--block-spacing-after, var(--block-spacing, calc(var(--spacing, 0.25rem) * 5)))';

/**
 * Where a block holds an insert point: at the top level of the page, or in
 * a column of a grid, unless its columns hold a single block. The panels of an accordion have their own.
 */
const insertScope = (
  editor: SlateEditor,
  path: Path | undefined,
): InsertScope | null => {
  if (!path) return null;
  if (path.length === 1) return 'page';
  const parent = editor.api.node<TElement>(path.slice(0, -1))?.[0];
  return parent?.type === GRID_COLUMN_KEY && !getGridOptions(editor).singleBlock
    ? 'column'
    : null;
};

/**
 * The insert points between the blocks of the page and of the columns of a
 * grid, and the one at the end of the page: a line with a + in the middle of
 * the content, as in the panels of an accordion. Each block holds the one
 * between it and the next.
 */
export const BlockInsertPlugin = createPlatePlugin({
  key: 'blockInsert',
  inject: {
    isBlock: true,
    nodeProps: {
      transformProps: ({ editor, element, props }) => {
        if (!element || !insertScope(editor, editor.api.findPath(element))) {
          return props;
        }
        return {
          ...props,
          className: [props.className, 'relative'].filter(Boolean).join(' '),
          style: { ...props.style, '--block-insert-gap': BLOCK_GAP },
        };
      },
    },
  },
  render: {
    afterEditable: () => <PageEndInsertPoint />,
    belowNodes: ({ editor, element, path }) => {
      if (editor.dom?.readOnly) return;
      const scope = insertScope(editor, path);
      if (!scope) return;
      // eslint-disable-next-line react/display-name
      return ({ children }) => (
        <>
          {children}
          <BlockInsertPoint element={element} scope={scope} />
        </>
      );
    },
  },
});

export const BlockInsertKit = [BlockInsertPlugin];
