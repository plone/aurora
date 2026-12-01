import {
  ElementApi,
  PathApi,
  type Descendant,
  type SlateEditor,
  type TElement,
} from 'platejs';

import { getContainerSpecs } from './registry';

/*
 * Copying or cutting a selection inside a container, such as an image in an
 * accordion panel, gives a fragment that starts at the top of the document: the
 * container and its blocks parent wrap what was selected. Pasted on an empty
 * line, that fragment brings a whole new container with it. The fragment keeps
 * only what the selection holds in its closest blocks parent.
 */

/**
 * The fragment of the selection without the containers around it, when the
 * whole selection is in one blocks parent. Otherwise the fragment as it is: a
 * selection across blocks parents, such as two columns, copies their container.
 */
export const getInnerBlocksFragment = (
  editor: SlateEditor,
  fragment: Descendant[],
): Descendant[] => {
  const selection = editor.selection;
  if (!selection || fragment.length !== 1) return fragment;

  const blocksParentTypes = new Set(
    getContainerSpecs(editor).map((spec) => spec.blocksParent),
  );
  if (blocksParentTypes.size === 0) return fragment;

  // The closest blocks parent that holds both ends of the selection.
  const common = PathApi.common(selection.anchor.path, selection.focus.path);
  let blocksParentPath: number[] | undefined;
  for (let depth = common.length; depth > 0; depth -= 1) {
    const path = common.slice(0, depth);
    const node = editor.api.node(path)?.[0];
    if (
      ElementApi.isElement(node) &&
      blocksParentTypes.has(node.type as string)
    ) {
      blocksParentPath = path;
      break;
    }
  }
  if (!blocksParentPath) return fragment;

  // Walks down the fragment's single-child wrappers to the blocks parent. Each
  // one must be the copy of the node at the same depth, so a fragment that was
  // already unwrapped is left alone.
  let node: Descendant = fragment[0];
  for (let depth = 1; depth <= blocksParentPath.length; depth += 1) {
    const original = editor.api.node(blocksParentPath.slice(0, depth))?.[0];
    if (
      !ElementApi.isElement(node) ||
      !ElementApi.isElement(original) ||
      node.type !== original.type
    ) {
      return fragment;
    }
    if (depth === blocksParentPath.length) break;
    if ((node as TElement).children.length !== 1) return fragment;
    node = (node as TElement).children[0] as Descendant;
  }
  return (node as TElement).children as Descendant[];
};

/**
 * Overrides `getFragment` so that copy and cut inside a container's blocks
 * parent leave the container out. A container plugin applies it with
 * `overrideEditor`.
 */
export const withInnerBlocksFragment = ({
  editor,
  api: { getFragment },
}: {
  editor: SlateEditor;
  api: { getFragment: SlateEditor['api']['getFragment'] };
}) => ({
  api: {
    getFragment: () => getInnerBlocksFragment(editor, getFragment()),
  },
});
