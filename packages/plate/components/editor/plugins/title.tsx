import {
  createRuleFactory,
  ElementApi,
  KEYS,
  NodeApi,
  PathApi,
  RangeApi,
  type AnyInputRule,
  type At,
  type BaseInputRule,
  type Path,
  type SelectionInputRuleContext,
  type SlateEditor,
} from 'platejs';
import {
  PlateElement,
  type PlateElementProps,
  type TPlateEditor,
  createPlatePlugin,
  toPlatePlugin,
} from 'platejs/react';
import { BlockInnerContainer } from '../../ui/block-inner-container';
import { useMetadataTextBinding } from './metadata-text-binding';

export const TITLE_BLOCK_TYPE = 'title';
const TITLE_PLACEHOLDER = 'Type the title...';

const isTitleNode = (node: unknown) =>
  ElementApi.isElement(node) && node.type === TITLE_BLOCK_TYPE;

/**
 * Markdown shortcuts that make another block of a line, such as `## ` or `1. `,
 * without the title block: there, they are left as typed. The condition is
 * added to the rule, since Plate ignores the `enabled` option of the rules that
 * have a condition of their own.
 */
export const outsideTitle = (rules: AnyInputRule[]): AnyInputRule[] =>
  rules.map((rule) => {
    const enabled = rule.enabled as BaseInputRule['enabled'];

    return {
      ...rule,
      enabled: (context: SelectionInputRuleContext) =>
        !isTitleNode(context.editor.api.block({ highest: true })?.[0]) &&
        enabled?.(context) !== false,
    };
  });

/**
 * A location without the title: the parts of it above and below the title. A
 * location that doesn't hold the title is returned as it is.
 */
const getPartsAroundTitle = (editor: SlateEditor, at: At): At[] => {
  const titleIndex = editor.children.findIndex(isTitleNode);
  const range = titleIndex < 0 ? undefined : editor.api.range(at);
  if (!range) return [at];

  const [start, end] = RangeApi.edges(range);
  if (start.path[0] > titleIndex || end.path[0] < titleIndex) return [at];

  return [
    start.path[0] < titleIndex && editor.api.range(start, [titleIndex - 1]),
    end.path[0] > titleIndex && editor.api.range([titleIndex + 1], end),
  ].filter((part) => !!part);
};

/**
 * Whether the caret is at an edge of the block at `path`, with nothing between
 * the two. The points can differ, such as at the start of a link that starts
 * the block.
 */
const isAtBlockEdge = (
  editor: SlateEditor,
  path: Path,
  edge: 'start' | 'end',
) => {
  const caret = editor.selection?.anchor;
  const focus = editor.api[edge](path);
  if (!caret || !focus || !editor.api.isCollapsed()) return false;

  const at = { anchor: caret, focus };
  return (
    !editor.api.string(at) &&
    // Nor the edge of another block, such as an empty line in a column.
    !editor.api.isAt({ at, blocks: true }) &&
    !editor.api.some({
      at,
      match: (node) => ElementApi.isElement(node) && editor.api.isVoid(node),
    })
  );
};

/**
 * Moves the caret from the title to a new line below it, for a block that is
 * inserted from there: it would split the title, or replace an empty one.
 */
export const leaveTitle = (editor: SlateEditor) => {
  const [node, path] = editor.api.block({ highest: true }) ?? [];
  if (!path || !isTitleNode(node)) return false;

  editor.tf.insertNodes(editor.api.create.block(), {
    at: PathApi.next(path),
    select: true,
  });
  return true;
};

/** Whether the top-level block at `index` is a line without any content. */
const isEmptyLine = (editor: SlateEditor, index: number) => {
  const node = editor.children[index];

  return ElementApi.isElement(node) && editor.api.isEmpty(node);
};

const getTitleNodeEntry = (nodes: unknown[]) => {
  for (let index = 0; index < nodes.length; index += 1) {
    if (isTitleNode(nodes[index])) {
      return {
        index,
        node: nodes[index],
      };
    }
  }

  return null;
};

const getNodeText = (node: unknown): string => {
  if (!node || typeof node !== 'object') return '';
  if ('text' in node && typeof node.text === 'string') return node.text;
  if (!('children' in node) || !Array.isArray(node.children)) return '';

  return node.children.map((child) => getNodeText(child)).join('');
};

const isPathInside = (path: number[], ancestorPath: number[]) =>
  ancestorPath.every((segment, index) => path[index] === segment);

const isSelectionInside = (selection: any, path: number[]) => {
  if (!selection) return false;

  return (
    isPathInside(selection.anchor.path, path) &&
    isPathInside(selection.focus.path, path)
  );
};

const setTitleNodeText = (
  editor: TPlateEditor,
  titlePath: number[],
  titleNode: unknown,
  value: string,
) => {
  editor.tf.replaceNodes(
    {
      ...(titleNode as object),
      children: [{ text: value }],
    } as any,
    { at: titlePath },
  );
};

function TitleMetadataSync() {
  useMetadataTextBinding({
    field: 'title',
    getState: (editor) => {
      const titleEntry = getTitleNodeEntry(editor.children as unknown[]);

      return { value: titleEntry && getNodeText(titleEntry.node) };
    },
    writeToEditor: (editor, value) => {
      const titleEntry = getTitleNodeEntry(editor.children as unknown[]);

      if (!titleEntry) return;

      const titlePath = [titleEntry.index];
      const hasCaret = isSelectionInside(editor.selection, titlePath);
      setTitleNodeText(editor, titlePath, titleEntry.node, value);
      // Replacing the title moves its caret into the block below.
      if (hasCaret) editor.tf.select(titlePath, { edge: 'end' });
    },
  });

  return null;
}

export function TitleBlockElement(props: PlateElementProps) {
  const showPlaceholder = getNodeText(props.element) === '';

  return (
    <PlateElement
      as="h1"
      // Styled by `.slate-title` in `styles/content.css`; `relative`
      // positions the placeholder.
      className="relative"
      {...props}
    >
      <BlockInnerContainer className="relative">
        {showPlaceholder ? (
          <span
            aria-hidden="true"
            contentEditable={false}
            className={`
              pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2
              text-muted-foreground/80 select-none
            `}
          >
            {TITLE_PLACEHOLDER}
          </span>
        ) : null}
        <span className="relative z-10">{props.children}</span>
      </BlockInnerContainer>
    </PlateElement>
  );
}

export const BaseTitleBlockPlugin = createPlatePlugin({
  key: TITLE_BLOCK_TYPE,
  handlers: {
    onKeyDown: ({ editor, event }: any) => {
      const nativeEvent = (event as any)?.nativeEvent ?? event;
      if (!nativeEvent || nativeEvent.key !== 'Enter') return;
      if (!editor.selection || !editor.api.isCollapsed()) return;

      const currentEntry = editor.api.block({ highest: true });
      if (!currentEntry) return;

      const [currentNode, currentPath] = currentEntry;
      if (
        !ElementApi.isElement(currentNode) ||
        currentNode.type !== TITLE_BLOCK_TYPE
      ) {
        return;
      }

      event.preventDefault();
      editor.tf.insertNodes(
        editor.api.create.block({
          type: 'p',
          children: [{ text: '' }],
        }) as any,
        {
          at: PathApi.next(currentPath as number[]),
          select: true,
        },
      );
    },
  },
  node: {
    component: TitleBlockElement,
    isElement: true,
    type: TITLE_BLOCK_TYPE,
  },
  extendEditor: ({ editor }) => {
    const insertBreak = editor.tf.insertBreak;
    const normalizeNode = editor.normalizeNode as (entry: any) => void;

    editor.tf.insertBreak = () => {
      const blockEntry = editor.api.block({ highest: true });
      if (blockEntry) {
        const [node, path] = blockEntry;
        if (ElementApi.isElement(node) && node.type === TITLE_BLOCK_TYPE) {
          editor.tf.insertNodes(
            editor.api.create.block({
              type: 'p',
              children: [{ text: '' }],
            }) as any,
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

    editor.normalizeNode = (entry: any) => {
      const [, path] = entry;

      if (path.length === 0) {
        const titleIndexes = editor.children.reduce<number[]>(
          (acc, child, index) => {
            if (
              ElementApi.isElement(child) &&
              child.type === TITLE_BLOCK_TYPE
            ) {
              acc.push(index);
            }

            return acc;
          },
          [],
        );

        if (titleIndexes.length > 1) {
          // Keep the first Title block and drop all additional instances.
          titleIndexes
            .slice(1)
            .reverse()
            .forEach((index) => {
              editor.tf.removeNodes({ at: [index] });
            });
          return;
        }
      }

      normalizeNode(entry);
    };

    return editor;
  },
}).overrideEditor(
  // The title block stays a title: the page's title field is bound to it. It
  // can still be removed, from its menu or by deleting the selected block.
  ({
    editor,
    tf: { apply, deleteBackward, deleteForward, replaceNodes, wrapNodes },
  }) => ({
    transforms: {
      apply(operation) {
        // The menus, the keyboard shortcuts and the reset of a block all set
        // its type. Undo and redo run without saving, and only give back what
        // was there.
        if (
          operation.type === 'set_node' &&
          'type' in operation.newProperties &&
          editor.api.isSaving() !== false &&
          isTitleNode(NodeApi.get(editor, operation.path))
        ) {
          return;
        }
        apply(operation);
      },
      deleteBackward(unit) {
        const [node, path] = editor.api.block({ highest: true }) ?? [];
        if (path && isTitleNode(node) && isAtBlockEdge(editor, path, 'start')) {
          // Only an empty line above the title is removed.
          if (isEmptyLine(editor, path[0] - 1)) {
            editor.tf.removeNodes({ at: PathApi.previous(path) });
          }
          return;
        }
        deleteBackward(unit);
      },
      deleteForward(unit) {
        const [node, path] = editor.api.block({ highest: true }) ?? [];
        const next = path && editor.children[path[0] + 1];
        if (
          next &&
          (isTitleNode(node) || isTitleNode(next)) &&
          isAtBlockEdge(editor, path, 'end')
        ) {
          const isEmpty = isEmptyLine(editor, path[0]);
          if (isTitleNode(next)) {
            // Only an empty line above the title is removed.
            if (isEmpty) editor.tf.removeNodes({ at: path });
            return;
          }
          // An empty title isn't removed in place of the divider below it.
          if (isEmpty && editor.api.isVoid(next)) {
            editor.tf.removeNodes({ at: PathApi.next(path) });
            return;
          }
        }
        deleteForward(unit);
      },
      // Columns replace the block that they are made of.
      replaceNodes(nodes, options) {
        const at = options?.at;
        const [node] = Array.isArray(nodes) ? nodes : [nodes];
        if (
          PathApi.isPath(at) &&
          !options?.children &&
          !isTitleNode(node) &&
          isTitleNode(NodeApi.get(editor, at))
        ) {
          return;
        }
        replaceNodes(nodes, options);
      },
      wrapNodes(element, options) {
        const at = options?.at ?? editor.selection;
        // A link wraps text inside the title.
        if (!at || editor.api.isInline(element)) {
          return wrapNodes(element, options);
        }
        // The last part first: wrapping blocks moves the ones below them.
        for (const part of getPartsAroundTitle(editor, at).reverse()) {
          wrapNodes(element, { ...options, at: part });
        }
      },
    },
  }),
);

/**
 * Markdown shortcut for the title: typing `# ` at the start of a top-level
 * paragraph turns it into the title block, but only while the document has
 * none (it can be removed). This mirrors the slash menu, which only offers
 * "Title" when there is no title block. There is no H1 plugin, since the title
 * is the page's H1, so with a title present `# ` is left as typed.
 */
export const TitleRules = {
  markdown: createRuleFactory({
    type: 'blockStart',
    match: '#',
    trigger: ' ',
    node: TITLE_BLOCK_TYPE,
    enabled: ({ editor }) => {
      if (editor.children.some(isTitleNode)) return false;

      const blockEntry = editor.api.block();
      if (!blockEntry) return false;

      const [node, path] = blockEntry;
      return path.length === 1 && node.type === editor.getType(KEYS.p);
    },
  }),
};

export const TitleBlock = toPlatePlugin(BaseTitleBlockPlugin as any).configure({
  inputRules: [TitleRules.markdown()],
  render: {
    afterEditable: TitleMetadataSync,
  },
});
