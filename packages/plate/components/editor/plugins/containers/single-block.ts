import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import {
  ElementApi,
  KEYS,
  PathApi,
  TextApi,
  type Descendant,
  type Location,
  type NodeEntry,
  type Path,
  type SlateEditor,
  type TElement,
} from 'platejs';

import { getAvailableInnerBlocks } from './inner-blocks';
import { getBlockContainers, getContainerSpecs } from './registry';

/*
 * Containers with `singleBlock`: each blocks parent, such as a grid column,
 * holds either one Plone block, or text. The rule applies where blocks are
 * added. Content that already breaks it stays as it is, so opening and editing
 * an existing page never moves or drops any of its blocks.
 */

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

/** Whether a node takes a blocks parent for itself: a Plone block, or a container. */
const isStandaloneBlock = (
  editor: Pick<SlateEditor, 'plugins'>,
  node: Descendant,
) =>
  ElementApi.isElement(node) &&
  (node.type === PLONE_BLOCK_TYPE ||
    getContainerSpecs(editor).some((spec) => spec.type === node.type));

/** What a blocks parent holds. With both text and Plone blocks, it's `text`. */
export const getBlocksParentContent = (
  editor: Pick<SlateEditor, 'plugins'>,
  blocks: Descendant[],
): BlocksParentContent => {
  const content = blocks.filter((block) => !isBlankParagraph(block));
  if (content.length === 0) return 'empty';
  return content.every((block) => isStandaloneBlock(editor, block))
    ? 'block'
    : 'text';
};

/**
 * Splits new blocks into the ones that fit in a blocks parent with the given
 * blocks, and the ones that don't, which go after the container. The first
 * block decides what an empty one holds.
 */
export const splitForSingleBlock = <T extends Descendant>(
  editor: Pick<SlateEditor, 'plugins'>,
  current: Descendant[],
  blocks: T[],
): { inside: T[]; after: T[] } => {
  let content = getBlocksParentContent(editor, current);
  const inside: T[] = [];
  const after: T[] = [];
  for (const block of blocks) {
    if (isBlankParagraph(block)) {
      inside.push(block);
      continue;
    }
    const kind = isStandaloneBlock(editor, block) ? 'block' : 'text';
    if (content === 'empty' || (content === 'text' && kind === 'text')) {
      content = kind;
      inside.push(block);
    } else {
      after.push(block);
    }
  }
  return { inside, after };
};

/**
 * The blocks that can be added at a location inside a container, or
 * `undefined` outside one. In a container with `singleBlock`, Plone blocks and
 * other containers are only available while the blocks parent is empty.
 */
export const getInsertableInnerBlocks = (
  editor: SlateEditor,
  at: Location | null | undefined = editor.selection,
): string[] | undefined => {
  const [closest, ...ancestors] = getBlockContainers(editor, at);
  if (!closest) return undefined;
  const available = getAvailableInnerBlocks(editor, closest.spec, ancestors);
  if (
    !closest.spec.singleBlock ||
    getBlocksParentContent(editor, closest.blocksParent[0].children) === 'empty'
  ) {
    return available;
  }
  const containers = new Set(getContainerSpecs(editor).map(({ type }) => type));
  return available.filter((id) => editor.plugins[id] && !containers.has(id));
};

/** The `singleBlock` container that blocks inserted at a location go into. */
const getSingleBlockTarget = (
  editor: SlateEditor,
  at: Location | null | undefined,
): { blocksParent: NodeEntry<TElement>; container: Path } | undefined => {
  const closest = getBlockContainers(editor, at)[0];
  if (!closest?.spec.singleBlock) return undefined;
  // A path deeper than the blocks parent's children is inside one of them.
  if (
    PathApi.isPath(at) &&
    !PathApi.equals(PathApi.parent(at), closest.blocksParent[1])
  ) {
    return undefined;
  }
  return {
    blocksParent: closest.blocksParent,
    container: closest.container[1],
  };
};

/**
 * Overrides the transforms that add blocks, such as a paste, so a blocks parent
 * of a `singleBlock` container never gets a second block: the blocks that
 * don't fit go after the container, in their order. A container plugin applies
 * it with `overrideEditor`.
 */
export const withSingleBlock = ({
  editor,
  tf: { insertFragment, insertNodes },
}: {
  editor: SlateEditor;
  tf: Pick<SlateEditor['tf'], 'insertFragment' | 'insertNodes'>;
}) => {
  /** Inserts the blocks that fit with `insert`, and the rest after the container. */
  const place = (
    nodes: Descendant[],
    at: Location | null | undefined,
    select: boolean,
    insert: (nodes: Descendant[]) => void,
  ): boolean => {
    if (!nodes.some((node) => ElementApi.isElement(node))) return false;
    const target = getSingleBlockTarget(editor, at);
    if (!target) return false;
    const { inside, after } = splitForSingleBlock(
      editor,
      target.blocksParent[0].children,
      nodes,
    );
    if (after.length === 0) return false;
    editor.tf.withoutNormalizing(() => {
      insertNodes(after as TElement[], {
        at: PathApi.next(target.container),
        select: select && inside.length === 0,
      });
      if (inside.length > 0) insert(inside);
    });
    return true;
  };

  return {
    transforms: {
      insertNodes: ((nodes: Descendant | Descendant[], options: any) => {
        const placed = place(
          Array.isArray(nodes) ? nodes : [nodes],
          options?.at ?? editor.selection,
          !!options?.select,
          (inside) => insertNodes(inside as TElement[], options),
        );
        if (!placed) insertNodes(nodes as TElement, options);
      }) as SlateEditor['tf']['insertNodes'],
      insertFragment: ((fragment: Descendant[], options: any) => {
        const placed = place(
          fragment,
          options?.at ?? editor.selection,
          true,
          (inside) => insertFragment(inside as TElement[], options),
        );
        if (!placed) insertFragment(fragment as TElement[], options);
      }) as SlateEditor['tf']['insertFragment'],
    },
  };
};
