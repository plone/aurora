/**
 * Alignment of a table: left-aligned to the text column (the default, no
 * property) or centered, `tableAlign: 'center'` on the table node.
 *
 * A centered table wider than the text column is centered on the page in the
 * editor and the view; one wider than the page minus the side margins starts
 * at the left margin and scrolls (`styles/content.css`). The width model is
 * the same as for a left-aligned table: while its width is dragged, the
 * frame keeps its left edge, so the right edges follow the pointer
 * (`table-width-drag.tsx`), and when the drag ends the table is centered
 * again at its new width.
 *
 * `TableAlignPlugin` renders the alignment as a class on the table's block
 * and removes a value it does not know.
 */
import { createSlatePlugin, ElementApi, KEYS } from 'platejs';

/** The node property holding the alignment. */
export const TABLE_ALIGN_KEY = 'tableAlign';

/** The one value stored; left-aligned is the property's absence. */
export const TABLE_ALIGN_CENTER = 'center';

/** The class on a centered table's block. */
export const CENTERED_CLASS = 'block-table--centered';

/** Whether a table node is centered. */
export const isCentered = (node: unknown) =>
  (node as Record<string, unknown> | null | undefined)?.[TABLE_ALIGN_KEY] ===
  TABLE_ALIGN_CENTER;

export const TableAlignPlugin = createSlatePlugin({
  key: 'tableAlign',
  inject: {
    isBlock: true,
    targetPlugins: [KEYS.table],
    nodeProps: {
      nodeKey: TABLE_ALIGN_KEY,
      transformClassName: ({ nodeValue }) =>
        nodeValue === TABLE_ALIGN_CENTER ? CENTERED_CLASS : undefined,
    },
  },
}).overrideEditor(({ editor, tf: { normalizeNode } }) => ({
  transforms: {
    normalizeNode(entry, options) {
      const [node, path] = entry;
      if (
        ElementApi.isElement(node) &&
        node.type === editor.getType(KEYS.table) &&
        TABLE_ALIGN_KEY in node &&
        node[TABLE_ALIGN_KEY] !== TABLE_ALIGN_CENTER
      ) {
        editor.tf.unsetNodes(TABLE_ALIGN_KEY, { at: path });
        return;
      }
      normalizeNode(entry, options);
    },
  },
}));
