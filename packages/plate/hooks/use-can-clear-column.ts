import type { TElement } from 'platejs';
import { useEditorRef, usePluginOption } from 'platejs/react';

import { GridEditorPlugin } from '../components/editor/plugins/grid/grid-editor-plugin';
import { getGridOptions } from '../components/editor/plugins/grid/options';
import { isUnsetColumn } from '../components/editor/plugins/grid/unset-column';

/**
 * Whether a column can be cleared, to choose another block for it: in grids
 * with `singleBlock`, once it holds a block, or text.
 */
export const useCanClearColumn = (column: TElement) => {
  const editor = useEditorRef();
  const textColumn = usePluginOption(GridEditorPlugin, 'textColumn');
  return (
    !!getGridOptions(editor).singleBlock &&
    !isUnsetColumn(editor, column, textColumn)
  );
};
