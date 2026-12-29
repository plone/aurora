/**
 * Keeps the calculated cells of a table's footer row up to date while
 * editing.
 *
 * Whenever a table is normalized (after any change inside it), every footer
 * cell with a `calc` gets the result for its column written into it as text
 * (see `table-calc.ts`). The text is stored with the page, so the view needs
 * no calculation of its own. It is written in the content language (see
 * `getContentLanguage`), not in the language of the interface.
 */
import {
  createSlatePlugin,
  ElementApi,
  KEYS,
  PathApi,
  RangeApi,
  type TElement,
} from 'platejs';

import {
  getHostContentLanguage,
  getTranslation,
  warnOfMissingContentLanguage,
} from '../i18n';
import { calcOf, calcUpdates, isFooterRow } from './table-calc';
import { cellsOf } from './table-moves';

export const TableCalcPlugin = createSlatePlugin({
  key: 'tableCalc',
}).overrideEditor(({ editor, tf: { normalizeNode } }) => ({
  transforms: {
    normalizeNode(entry, options) {
      const [node, path] = entry;
      if (
        ElementApi.isElement(node) &&
        node.type === editor.getType(KEYS.table)
      ) {
        const footer = (node.children as TElement[]).at(-1);
        if (
          isFooterRow(footer) &&
          cellsOf(footer).some((cell) => calcOf(cell))
        ) {
          warnOfMissingContentLanguage(editor);
        }
        const [update] = calcUpdates(
          node,
          // Undefined without one: see `calcUpdates`.
          getHostContentLanguage(editor),
          getTranslation(editor).t,
        );
        if (update) {
          const cellPath = [...path, update.row, update.col];
          const caretInCell =
            !!editor.selection &&
            PathApi.isDescendant(editor.selection.anchor.path, cellPath);
          // Only the text is replaced, the cell's paragraph stays, so node ids
          // are stable.
          // Delete and insert separately: `insertText` with a range as `at`
          // also moves the editor's selection there (Slate), which would
          // pull a caret typing elsewhere into this cell.
          const range = editor.api.range(cellPath);
          if (range && !RangeApi.isCollapsed(range)) {
            editor.tf.delete({ at: range });
          }
          if (update.text) {
            editor.tf.insertText(update.text, {
              at: editor.api.start(cellPath),
            });
          }
          // Deleting the old text leaves a caret inside it at the start;
          // keep it at the end of the result.
          if (caretInCell) editor.tf.select(editor.api.end(cellPath));
          return;
        }
      }
      normalizeNode(entry, options);
    },
  },
}));
