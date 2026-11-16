import { KEYS, PathApi, type Path, type SlateEditor } from 'platejs';

import { setPanelOpen } from './editor-transforms';
import { createEmptyParagraph } from './transforms';

export {
  duplicateInnerBlock,
  getBlockLabel,
  getInnerBlockEntry,
  getInnerBlockLabel,
  isInnerBlockPath,
  moveInnerBlock,
  removeInnerBlock,
} from '../containers';

/*
 * Operations on the blocks of an accordion panel: the insert points, and the
 * keyboard and settings actions.
 */

/**
 * Inserts an empty paragraph at an index of a panel's content, opens the
 * panel, and opens the slash menu in the paragraph to choose a block.
 */
export const insertInnerBlockAt = (
  editor: SlateEditor,
  contentPath: Path,
  index: number,
) => {
  setPanelOpen(editor, PathApi.parent(contentPath), true);
  const at = [...contentPath, index];
  editor.tf.insertNodes(createEmptyParagraph(), { at });
  editor.tf.select(editor.api.start(at));
  editor.tf.focus();
  // Opens the slash menu in the new block, as typing "/" there would, but
  // without the "/": closing the menu leaves the block empty.
  if (KEYS.slashInput in editor.plugins) {
    editor.tf.insertNodes(
      {
        type: editor.getType(KEYS.slashInput),
        withoutTrigger: true,
        children: [{ text: '' }],
      },
      { select: true },
    );
  }
};
