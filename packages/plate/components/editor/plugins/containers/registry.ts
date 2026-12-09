import {
  ElementApi,
  type Location,
  type NodeEntry,
  type SlateEditor,
  type TElement,
} from 'platejs';

import type {
  BlockContainerEntry,
  BlockContainerOption,
  BlockContainerSpec,
} from './types';

type EditorWithPlugins = Pick<SlateEditor, 'plugins'>;

/** The containers that the editor's plugins declare in their `container` option. */
export const getContainerSpecs = (
  editor: EditorWithPlugins,
): BlockContainerSpec[] => {
  const specs: BlockContainerSpec[] = [];
  for (const plugin of Object.values(editor.plugins ?? {})) {
    const option = (plugin?.options as { container?: BlockContainerOption })
      ?.container;
    if (!option) continue;
    specs.push(
      typeof option === 'function'
        ? option(editor as unknown as SlateEditor)
        : option,
    );
  }
  return specs;
};

/** The container whose blocks parent has the given element type, if any. */
export const getContainerSpecByBlocksParent = (
  editor: EditorWithPlugins,
  blocksParentType: string,
): BlockContainerSpec | undefined =>
  getContainerSpecs(editor).find(
    (spec) => spec.blocksParent === blocksParentType,
  );

/**
 * The container that a location sits in: its closest blocks parent, such as an
 * accordion panel's content, and the container element around it. For a
 * path, the node at the path itself doesn't count, so the entry of an inner
 * block is the container that holds it.
 */
export const getBlockContainer = (
  editor: SlateEditor,
  at: Location | null | undefined = editor.selection,
): BlockContainerEntry | undefined => {
  if (!at) return undefined;
  const specs = getContainerSpecs(editor);
  if (specs.length === 0) return undefined;
  const blocksParentTypes = new Set(specs.map((spec) => spec.blocksParent));

  let blocksParent: NodeEntry<TElement> | undefined;
  try {
    blocksParent = editor.api.above<TElement>({
      at,
      match: (node) =>
        ElementApi.isElement(node) &&
        blocksParentTypes.has(node.type as string),
    });
  } catch {
    return undefined;
  }
  if (!blocksParent) return undefined;

  const spec = specs.find(
    (item) => item.blocksParent === blocksParent[0].type,
  )!;
  const container = editor.api.above<TElement>({
    at: blocksParent[1],
    match: { type: spec.type },
  });
  if (!container) return undefined;

  return { spec, container, blocksParent };
};

/**
 * The containers around a location, from the closest one out. A block inside
 * a container inside another one sits in both.
 */
export const getBlockContainers = (
  editor: SlateEditor,
  at: Location | null | undefined = editor.selection,
): BlockContainerEntry[] => {
  const entries: BlockContainerEntry[] = [];
  let entry = getBlockContainer(editor, at);
  while (entry) {
    entries.push(entry);
    entry = getBlockContainer(editor, entry.container[1]);
  }
  return entries;
};
