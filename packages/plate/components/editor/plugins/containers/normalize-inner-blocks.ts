import {
  ElementApi,
  KEYS,
  PathApi,
  TextApi,
  type Descendant,
  type Path,
  type SlateEditor,
  type TElement,
} from 'platejs';

import {
  createEmptyParagraph,
  getAvailableInnerBlocks,
  getInnerBlockId,
} from './inner-blocks';
import {
  getBlockContainers,
  getContainerSpecByBlocksParent,
  getContainerSpecs,
} from './registry';
import {
  getBlocksParentContent,
  getSurplusBlocks,
  isBlankParagraph,
} from './single-block';

/** Whether a block only holds text and inline elements, like a paragraph. */
export const isTextLikeBlock = (editor: SlateEditor, node: TElement) =>
  !editor.api.isVoid(node) &&
  node.children.every(
    (child) =>
      TextApi.isText(child) ||
      (ElementApi.isElement(child) && editor.api.isInline(child)),
  );

/**
 * Keeps the blocks of a container's blocks parent valid: at least one block,
 * and only blocks the container can hold. A block it can't hold:
 *
 * - becomes a paragraph, when it's a text block and paragraphs are allowed;
 * - is unwrapped, leaving its blocks in place, when it's a container of
 *   blocks, such as a quote, or a container declared with
 *   `whenDisallowed: 'unwrap'`;
 * - moves after the container otherwise, so no content is lost.
 *
 * In a container with `singleBlock`, the blocks that don't fit next to the first
 * one move after the container too, a container that can't be nested moves as a
 * whole instead of being unwrapped, and a Plone block has no empty lines around
 * it.
 *
 * Call it from the `normalizeNode` of the plugin that owns the blocks parent,
 * once the blocks parent itself is in place. Returns `true` when it changed the
 * editor, and the node is normalized again.
 */
export const normalizeInnerBlocks = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
): boolean => {
  const spec = getContainerSpecByBlocksParent(editor, node.type);
  if (!spec) return false;
  const container = editor.api.above<TElement>({
    at: path,
    match: { type: spec.type },
  });
  if (!container) return false;

  if (!node.children.some((child) => ElementApi.isElement(child))) {
    editor.tf.insertNodes(createEmptyParagraph(), { at: [...path, 0] });
    return true;
  }

  const available = getAvailableInnerBlocks(
    editor,
    spec,
    getBlockContainers(editor, container[1]),
  );
  const canBecomeParagraph = available.includes(KEYS.p);
  const specs = getContainerSpecs(editor);
  const toParagraph: Path[] = [];
  const toUnwrap: Path[] = [];
  const toLift: Path[] = [];

  node.children.forEach((child: Descendant, index) => {
    if (!ElementApi.isElement(child)) return;
    const id = getInnerBlockId(child);
    if (id && available.includes(id)) return;

    const at = [...path, index];
    const known = Boolean(editor.plugins[child.type]);
    const childSpec = specs.find((item) => item.type === child.type);
    if (!known || editor.api.isVoid(child)) {
      toLift.push(at);
    } else if (childSpec) {
      const unwrap = childSpec.whenDisallowed === 'unwrap' && !spec.singleBlock;
      (unwrap ? toUnwrap : toLift).push(at);
    } else if (canBecomeParagraph && isTextLikeBlock(editor, child)) {
      toParagraph.push(at);
    } else if (child.children.every((item) => ElementApi.isElement(item))) {
      toUnwrap.push(at);
    } else {
      toLift.push(at);
    }
  });

  // One kind of change per pass, so the paths stay valid; the blocks parent is
  // normalized again after each one.
  if (toParagraph.length > 0) {
    editor.tf.withoutNormalizing(() => {
      for (const at of toParagraph) {
        editor.tf.setNodes({ type: KEYS.p }, { at });
      }
    });
    return true;
  }

  if (toUnwrap.length > 0) {
    // A container, such as a quote, leaves its blocks in place.
    editor.tf.withoutNormalizing(() => {
      for (const at of [...toUnwrap].reverse()) {
        editor.tf.unwrapNodes({ at });
      }
    });
    return true;
  }

  if (toLift.length === 0 && spec.singleBlock) {
    toLift.push(
      ...getSurplusBlocks(editor, node.children).map((index) => [
        ...path,
        index,
      ]),
    );
  }

  if (toLift.length > 0) {
    // Blocks the container can't hold go after the container, in their order:
    // moving the last one first keeps them in order.
    editor.tf.withoutNormalizing(() => {
      for (const at of [...toLift].reverse()) {
        editor.tf.moveNodes({ at, to: PathApi.next(container[1]) });
      }
    });
    return true;
  }

  if (
    spec.singleBlock &&
    node.children.length > 1 &&
    getBlocksParentContent(editor, node.children) === 'block'
  ) {
    const blank = node.children.flatMap((child, index) =>
      isBlankParagraph(child) ? [[...path, index]] : [],
    );
    editor.tf.withoutNormalizing(() => {
      for (const at of blank.reverse()) editor.tf.removeNodes({ at });
    });
    return blank.length > 0;
  }

  return false;
};
