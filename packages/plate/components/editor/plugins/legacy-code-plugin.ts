import type { Value } from 'platejs';
import { applyNormalizedValue, cloneValueToWritable } from './legacy-utils';

export type LegacyCodeNode = {
  type?: string;
  text?: string;
  code?: boolean;
  children?: Value;
  [key: string]: unknown;
};

/**
 * Slate element type that Volto stores for inline code.
 */
export const LEGACY_CODE_TYPE = 'code';

const isLegacyCodeElement = (node: LegacyCodeNode) =>
  node?.type === LEGACY_CODE_TYPE && Array.isArray(node?.children);

/**
 * Converts legacy Slate inline code elements (`type: "code"`) into text with
 * the Plate `code` mark. Without it, the element renders as an untyped block
 * and the code breaks onto its own line.
 */
export const migrateLegacyCodeInValue = (nodes: Value) => {
  const mutableNodes = cloneValueToWritable(nodes) as any[];

  const visit = (node: LegacyCodeNode, isCode = false): any[] => {
    const isLegacyCode = isLegacyCodeElement(node);
    const nextIsCode = isCode || isLegacyCode;

    if (typeof node?.text === 'string') {
      if (nextIsCode) {
        node.code = node.code ?? true;
      }
      return [node];
    }

    if (!Array.isArray(node?.children)) {
      return [node];
    }

    const normalizedChildren = (node.children as any[]).flatMap((child: any) =>
      visit(child as LegacyCodeNode, nextIsCode),
    );

    if (isLegacyCode) {
      return normalizedChildren;
    }

    node.children = normalizedChildren;
    return [node];
  };

  const normalized = mutableNodes.flatMap((node: any) =>
    visit(node as LegacyCodeNode),
  );
  mutableNodes.splice(0, mutableNodes.length, ...normalized);
  applyNormalizedValue(nodes, mutableNodes as any);
  return mutableNodes as any;
};
