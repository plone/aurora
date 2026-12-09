import { ElementApi, TextApi, createSlatePlugin } from 'platejs';
import type { NodeEntry, Path, SlateEditor, Value } from 'platejs';
import { applyNormalizedValue, cloneValueToWritable } from './legacy-utils';

/**
 * Slate element types that Volto stores for legacy bold text.
 */
export const LEGACY_BOLD_TYPES: ReadonlySet<string> = new Set(['strong', 'b']);

export type LegacyBoldNode = {
  type?: string;
  text?: string;
  bold?: boolean;
  children?: Value;
  [key: string]: unknown;
};

export const migrateLegacyBold = (editor: SlateEditor, path: Path) => {
  // Mark all text descendants as bold, then unwrap the legacy element.
  editor.tf.setNodes(
    { bold: true },
    {
      at: path,
      match: TextApi.isText,
      mode: 'all',
    },
  );

  editor.tf.unwrapNodes({
    at: path,
    match: (n) =>
      ElementApi.isElement(n) && LEGACY_BOLD_TYPES.has(n.type as string),
  });
};

export const migrateLegacyBoldInValue = (nodes: Value) => {
  const mutableNodes = cloneValueToWritable(nodes) as any[];

  const visit = (node: LegacyBoldNode, isBold = false): any[] => {
    const nextIsBold = isBold || LEGACY_BOLD_TYPES.has(node?.type as string);

    if (typeof node?.text === 'string') {
      if (nextIsBold) {
        node.bold = node.bold ?? true;
      }
      return [node];
    }

    if (!Array.isArray(node?.children)) {
      return [node];
    }

    const normalizedChildren = (node.children as any[]).flatMap((child: any) =>
      visit(child as LegacyBoldNode, nextIsBold),
    );

    if (LEGACY_BOLD_TYPES.has(node.type as string)) {
      return normalizedChildren;
    }

    node.children = normalizedChildren;
    return [node];
  };

  const normalized = mutableNodes.flatMap((node: any) => visit(node));
  mutableNodes.splice(0, mutableNodes.length, ...normalized);
  applyNormalizedValue(nodes, mutableNodes as any);
  return mutableNodes as any;
};

/**
 * Converts legacy Slate bold nodes (`type: "strong"` or `type: "b"`) into Plate bold marks.
 */
export const LegacyBoldPlugin = [
  createSlatePlugin({
    key: 'legacyBoldNormalizer',
    node: {
      isElement: true,
      type: 'strong',
      isInline: true,
    },
    normalizeInitialValue: ({ value }) => {
      const normalized = migrateLegacyBoldInValue(value);
      applyNormalizedValue(value, normalized);
    },
    extendEditor: ({ editor }) => {
      const { normalizeNode } = editor;

      editor.normalizeNode = (entry: NodeEntry) => {
        const [node, path] = entry;

        if (
          ElementApi.isElement(node) &&
          LEGACY_BOLD_TYPES.has(node.type as string)
        ) {
          migrateLegacyBold(editor, path);
          return;
        }

        (normalizeNode as (entry: NodeEntry) => void)(entry);
      };

      return editor;
    },
  }),
];
