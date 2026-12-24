import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import {
  ElementApi,
  KEYS,
  TextApi,
  type Descendant,
  type SlateEditor,
} from 'platejs';

import { getContainerSpecs } from './registry';

/*
 * Containers with `singleBlock`: each blocks parent, such as a grid column,
 * holds either one Plone block, or text.
 */

type EditorWithPlugins = Pick<SlateEditor, 'plugins'>;

/** What a blocks parent holds: nothing yet, text, or a block of its own. */
export type BlocksParentContent = 'empty' | 'text' | 'block';

/** Whether a node is an empty paragraph, even with the slash menu open in it. */
export const isBlankParagraph = (node: unknown) =>
  ElementApi.isElement(node) &&
  node.type === KEYS.p &&
  !node.listStyleType &&
  node.children.every((child) =>
    TextApi.isText(child) ? !child.text : child.type === KEYS.slashInput,
  );

/**
 * Whether a block type, as in `allowedBlocks`, is text: a Plate.js element
 * that isn't a container.
 */
export const isTextBlockId = (editor: EditorWithPlugins, id: string) =>
  id !== PLONE_BLOCK_TYPE &&
  !!editor.plugins[id] &&
  !getContainerSpecs(editor).some((spec) => spec.type === id);

/** What a block is for its blocks parent. */
const getContent = (
  editor: EditorWithPlugins,
  node: Descendant,
): BlocksParentContent => {
  if (isBlankParagraph(node)) return 'empty';
  const isBlock =
    ElementApi.isElement(node) &&
    (node.type === PLONE_BLOCK_TYPE ||
      getContainerSpecs(editor).some((spec) => spec.type === node.type));
  return isBlock ? 'block' : 'text';
};

/** What a blocks parent holds: its first block that isn't blank decides. */
export const getBlocksParentContent = (
  editor: EditorWithPlugins,
  blocks: Descendant[],
): BlocksParentContent =>
  blocks
    .map((block) => getContent(editor, block))
    .find((content) => content !== 'empty') ?? 'empty';

/**
 * The positions of the blocks that a blocks parent can't hold next to its
 * first one: everything after a Plone block, and the Plone blocks after text.
 */
export const getSurplusBlocks = (
  editor: EditorWithPlugins,
  blocks: Descendant[],
): number[] => {
  let holds: BlocksParentContent = 'empty';
  return blocks.flatMap((block, index) => {
    const content = getContent(editor, block);
    if (content === 'empty') return [];
    if (holds === 'empty') {
      holds = content;
      return [];
    }
    return holds === 'text' && content === 'text' ? [] : [index];
  });
};
