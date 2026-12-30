import React from 'react';
import { BlockSelectionPlugin } from '@platejs/selection/react';
import {
  isDeepEqual,
  PLONE_BLOCK_TYPE,
  resolveBlockVariation,
} from '@plone/helpers';
import config from '@plone/registry';
import type { BlockExtension } from '@plone/types';
import { createSlatePlugin, ElementApi, PathApi, type TElement } from 'platejs';
import {
  PlateElement,
  type PlateEditor,
  toPlatePlugin,
  useEditorRef,
  useSelected,
  type PlateElementProps,
} from 'platejs/react';
import { BlockInnerContainer } from '../../ui/block-inner-container';
import { UnknownBlock } from '../../ui/unknown-block';

type NativeBlockElement = TElement & {
  id?: string;
  '@type'?: string;
  [key: string]: unknown;
};

type NativeBlockData = Record<string, unknown> & {
  '@type': string;
};

function toBlockData(element: NativeBlockElement): NativeBlockData | null {
  const blockType = element['@type'];
  if (!blockType || typeof blockType !== 'string') return null;

  const rest = { ...element } as Record<string, unknown>;
  delete rest.id;
  delete rest.type;
  delete rest.children;

  return {
    ...rest,
    '@type': blockType,
  };
}

function fromBlockData(data: NativeBlockData): Partial<NativeBlockElement> {
  const rest = { ...data } as Record<string, unknown>;
  delete rest.id;
  delete rest.type;
  delete rest.children;
  return rest;
}

function getBlockConfig(blockType: string) {
  const blocksConfig = config?.blocks?.blocksConfig as unknown | undefined;
  return (blocksConfig as Record<string, unknown> | undefined)?.[blockType] as
    | {
        edit?: React.ComponentType<any>;
        view?: React.ComponentType<any>;
        variations?: BlockExtension[];
      }
    | undefined;
}

function getBlockId(element: NativeBlockElement, path: number[]) {
  const explicitId = element?.id;
  return explicitId ? String(explicitId) : path.join('-');
}

/**
 * The Plone block that holds the selection, or else the closest block. Blocks
 * can be nested, in an accordion panel for example, so this is not the
 * top-level block.
 */
export const getClosestPloneBlockEntry = (editor: PlateEditor) =>
  editor.api.above<NativeBlockElement>({
    match: { type: PLONE_BLOCK_TYPE },
  }) ?? editor.api.block();

function PloneBlockAdapterContent(
  props: PlateElementProps<NativeBlockElement> & {
    path: number[];
    baseAttributes: PlateElementProps<NativeBlockElement>['attributes'];
    editor: PlateEditor;
    selected: boolean;
  },
) {
  const { children: _children, element, ...restProps } = props;
  const { baseAttributes, editor, path, selected } = props;
  const elementRef = React.useRef(element);
  elementRef.current = element;

  const blockData = React.useMemo(() => toBlockData(element), [element]);
  const blockType = blockData?.['@type'];
  const block = blockType ? getBlockConfig(blockType) : null;
  const blockId = React.useMemo(
    () => getBlockId(element, path),
    [element, path],
  );
  const Edit = block?.edit;
  const View = block?.view;
  const variation = resolveBlockVariation(block, blockData);

  const handleSetBlock = React.useCallback(
    (data: NativeBlockData) => {
      // A block may call this later, when an upload ends for example. Other
      // blocks may have been added or removed above it since its last render,
      // which doesn't render it again: find where it is now. A block that is
      // gone changes nothing.
      const at = editor.api.findPath(elementRef.current);
      if (!at) return;
      const mapped = fromBlockData(data);
      const current = editor.api.node(at)?.[0] as
        NativeBlockElement | undefined;
      if (current?.type !== PLONE_BLOCK_TYPE) return;
      const next = { ...current, ...mapped } as NativeBlockElement;

      if (!isDeepEqual(current, next)) {
        editor.tf.setNodes(mapped as any, { at });
      }
    },
    [editor],
  );

  const handleChangeBlock = React.useCallback(
    (_block: string, data: NativeBlockData) => {
      handleSetBlock(data);
    },
    [handleSetBlock],
  );

  const handleSelectBlock = React.useCallback(() => {
    const currentPath = editor.api.findPath(element);
    if (!currentPath) return;

    const elementId = element?.id;
    if (elementId) {
      editor.getApi(BlockSelectionPlugin).blockSelection.set(String(elementId));
    }

    editor.tf.focus();
    editor.tf.select(currentPath);
  }, [editor, element]);

  const interactiveAttributes = {
    ...baseAttributes,
  };

  // The frame of the selected block goes around its content, at its width: the
  // block itself also has the gap to the next one. An outline takes no room.
  const frameClassName = selected
    ? `
      rounded-sm outline-2 outline-quanta-sapphire
      [.block-image[data-style-align=left]_&]:outline-none
      [.block-image[data-style-align=right]_&]:outline-none
    `
    : undefined;

  if (!blockData) {
    return (
      <PlateElement
        {...restProps}
        attributes={baseAttributes}
        element={element}
      >
        {_children}
      </PlateElement>
    );
  }

  return (
    <PlateElement
      {...restProps}
      attributes={interactiveAttributes}
      element={element}
      className={restProps.className}
    >
      {/* Only the block's own UI is non-editable, and it gets its own
          Suspense boundary for lazy Edit/View components. The element and its
          spacer must be in the DOM, and editable, as soon as the block is
          inserted; otherwise Slate cannot put the caret on the block and the
          browser drops it at the start of the editor. */}
      <div contentEditable={false}>
        <React.Suspense fallback={null}>
          {/* A floated image collapses its container, so its frame would be a
              stray full-width line: it has none. */}
          <BlockInnerContainer className={frameClassName}>
            {!block ? (
              <UnknownBlock blockType={blockData['@type']} />
            ) : Edit ? (
              <Edit
                data={blockData}
                variation={variation}
                block={blockId}
                selected={selected}
                setBlock={handleSetBlock}
                onChangeBlock={handleChangeBlock}
                onSelectBlock={handleSelectBlock}
                blocksConfig={config.blocks.blocksConfig}
                blocksErrors={{}}
                navRoot={config.settings?.navRootPath}
                contentType={blockData['@type']}
              />
            ) : View ? (
              <View data={blockData} variation={variation} />
            ) : null}
          </BlockInnerContainer>
        </React.Suspense>
      </div>
      {/* Void elements must render their children: Slate needs the spacer
          text in the DOM to select, copy and drag the block. */}
      {_children}
    </PlateElement>
  );
}

export function PloneBlockAdapterElement(
  props: PlateElementProps<NativeBlockElement>,
) {
  const { element, ...restProps } = props;
  const baseAttributes = {
    ...restProps.attributes,
  };
  const editor = useEditorRef();
  const selected = useSelected();
  const path = React.useMemo(
    () => editor.api.findPath(element),
    [editor, element],
  );

  if (!path) return null;

  return (
    <PloneBlockAdapterContent
      {...props}
      path={path}
      baseAttributes={baseAttributes}
      editor={editor}
      selected={selected}
    />
  );
}

export const BasePloneBlockKeyboardPlugin = createSlatePlugin({
  key: `${PLONE_BLOCK_TYPE}Keyboard`,
  handlers: {
    onKeyDown: ({ editor, event }: { editor: PlateEditor; event: any }) => {
      if (event.defaultPrevented) return;

      const nativeEvent = (event as any)?.nativeEvent ?? event;
      if (!nativeEvent) return;
      if (!editor.selection || !editor.api.isCollapsed()) return;

      const currentEntry = getClosestPloneBlockEntry(editor);
      if (!currentEntry) return;

      const [currentNode, currentBlockPath] = currentEntry;
      const currentIsPloneBlock =
        ElementApi.isElement(currentNode) &&
        currentNode.type === PLONE_BLOCK_TYPE;

      if (nativeEvent.key === 'Enter' && currentIsPloneBlock) {
        event.preventDefault();

        const nextPath = PathApi.next(currentBlockPath);
        const nextNode = editor.api.node(nextPath)?.[0];

        if (
          ElementApi.isElement(nextNode) &&
          nextNode.type !== PLONE_BLOCK_TYPE
        ) {
          editor.tf.focus();
          editor.tf.select([...nextPath, 0]);
          editor.tf.collapse({ edge: 'start' });
          return;
        }

        editor.tf.insertNodes(
          editor.api.create.block({
            type: 'p',
            children: [{ text: '' }],
          }),
          {
            at: nextPath,
            select: true,
          },
        );
        return;
      }

      if (nativeEvent.key === 'ArrowUp' && currentIsPloneBlock) {
        event.preventDefault();

        let previousPath: number[] | undefined;
        try {
          previousPath = PathApi.previous(currentBlockPath);
        } catch {
          return;
        }
        if (!previousPath) return;

        const previousNode = editor.api.node(previousPath)?.[0];
        editor.tf.focus();
        if (
          ElementApi.isElement(previousNode) &&
          previousNode.type === PLONE_BLOCK_TYPE
        ) {
          editor.tf.select([...previousPath, 0]);
          editor.tf.collapse({ edge: 'start' });
          return;
        }
        editor.tf.select([...previousPath, 0]);
        editor.tf.collapse({ edge: 'end' });
        return;
      }

      if (nativeEvent.key === 'ArrowDown' && currentIsPloneBlock) {
        event.preventDefault();

        const nextPath = PathApi.next(currentBlockPath);
        const nextNode = editor.api.node(nextPath)?.[0];
        if (!nextNode) return;

        editor.tf.focus();
        if (
          ElementApi.isElement(nextNode) &&
          nextNode.type === PLONE_BLOCK_TYPE
        ) {
          editor.tf.select([...nextPath, 0]);
          editor.tf.collapse({ edge: 'start' });
          return;
        }
        editor.tf.select([...nextPath, 0]);
        editor.tf.collapse({ edge: 'start' });
        return;
      }

      if (nativeEvent.key === 'ArrowDown') {
        let nextPath: number[] | undefined;
        try {
          nextPath = PathApi.next(currentBlockPath);
        } catch {
          return;
        }

        if (!nextPath) return;

        const nextNode = editor.api.node(nextPath)?.[0];
        if (
          ElementApi.isElement(nextNode) &&
          nextNode.type === PLONE_BLOCK_TYPE
        ) {
          event.preventDefault();
          editor.tf.focus();
          editor.tf.select([...nextPath, 0]);
          editor.tf.collapse({ edge: 'start' });
        }
        return;
      }

      if (nativeEvent.key !== 'ArrowUp') return;

      let previousPath: number[] | undefined;
      try {
        previousPath = PathApi.previous(currentBlockPath);
      } catch {
        return;
      }

      if (!previousPath) return;

      const previousNode = editor.api.node(previousPath)?.[0];
      if (
        ElementApi.isElement(previousNode) &&
        previousNode.type === PLONE_BLOCK_TYPE
      ) {
        event.preventDefault();
        editor.tf.focus();
        editor.tf.select([...previousPath, 0]);
        editor.tf.collapse({ edge: 'start' });
      }
    },
  } as any,
});

export const BasePloneBlockAdapterPlugin = createSlatePlugin({
  key: PLONE_BLOCK_TYPE,
  node: {
    component: PloneBlockAdapterElement,
    isVoid: true,
    isElement: true,
    type: PLONE_BLOCK_TYPE,
  },
  extendEditor: ({ editor }) => {
    const insertBreak = editor.tf.insertBreak;

    editor.tf.insertBreak = () => {
      const blockEntry = getClosestPloneBlockEntry(editor);
      if (blockEntry) {
        const [node, path] = blockEntry;
        if (ElementApi.isElement(node) && node.type === PLONE_BLOCK_TYPE) {
          const nextPath = PathApi.next(path);
          const nextNode = editor.api.node(nextPath)?.[0];

          if (
            ElementApi.isElement(nextNode) &&
            nextNode.type !== PLONE_BLOCK_TYPE
          ) {
            editor.tf.focus();
            editor.tf.select([...nextPath, 0]);
            editor.tf.collapse({ edge: 'start' });
            return;
          }

          editor.tf.insertNodes(
            editor.api.create.block({
              type: 'p',
              children: [{ text: '' }],
            }),
            {
              at: PathApi.next(path),
              select: true,
            },
          );
          return;
        }
      }

      insertBreak();
    };

    return editor;
  },
});

export const PloneBlockKeyboardPlugin = toPlatePlugin(
  BasePloneBlockKeyboardPlugin,
);

export const PloneBlockAdapterPlugin = toPlatePlugin(
  BasePloneBlockAdapterPlugin,
);
