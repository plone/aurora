import { computeDiff, type DiffOperation } from '@platejs/diff';
import {
  ElementApi,
  KEYS,
  NodeApi,
  TextApi,
  type Descendant,
  type TElement,
  type TText,
  type Value,
} from 'platejs';
import { createPlateEditor } from 'platejs/react';
import type { PlateConfig } from '../../types';
import { applyBlockWidthDefaultsInValue } from '../editor/plugins/block-width-plugin';

export type { DiffOperation } from '@platejs/diff';

/** A node of a diff: what changed in it is in its `diffOperation`. */
export type DiffNode<N extends Descendant = Descendant> = N & {
  diff?: true;
  diffOperation?: DiffOperation;
};

/** A piece of text that both versions have, or only one of them. */
export type DiffPart = { value: string; added?: boolean; removed?: boolean };

export const getDiffOperation = (node: Descendant) =>
  (node as DiffNode).diffOperation;

function omit(node: object, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(node).filter(([key]) => !keys.includes(key)),
  );
}

const isAddedOrRemoved = (node: Descendant) => {
  const type = getDiffOperation(node)?.type;
  return type === 'insert' || type === 'delete';
};

/*
 * Whole words. `computeDiff` compares character by character, so "small"
 * and "smart" have "sma" in common, which is hard to read.
 */

/** Letters and digits, also joined by a character as in "10:30" or "e-mail". */
const WORD = /[\p{L}\p{N}\p{M}]+(?:[-_'’.,:/@][\p{L}\p{N}\p{M}]+)*/gu;

type Operation = DiffOperation['type'] | undefined;

type Character = {
  value: string;
  operation: Operation;
  /** The leaf that it comes from. */
  leaf: number;
  /** Both versions have it, in a word that isn't the same. */
  changed?: boolean;
};

const isChanged = ({ operation, changed }: Character) =>
  changed || operation === 'insert' || operation === 'delete';

/** The words of one version, as the positions of their characters. */
function wordsOf(characters: Character[], skipped: Operation): number[][] {
  const positions = characters.flatMap(({ operation }, index) =>
    operation === skipped ? [] : [index],
  );
  const text = positions.map((index) => characters[index].value).join('');
  return Array.from(text.matchAll(WORD), ({ index, 0: word }) =>
    positions.slice(index, index + word.length),
  );
}

function expandLeaves(leaves: DiffNode<TText>[]): DiffNode<TText>[] {
  if (!leaves.some(isAddedOrRemoved)) return leaves;

  const characters = leaves.flatMap((node, leaf) =>
    node.text.split('').map((value): Character => ({
      value,
      leaf,
      operation: getDiffOperation(node)?.type,
    })),
  );
  const words = [
    ...wordsOf(characters, 'insert'),
    ...wordsOf(characters, 'delete'),
  ];
  // A character marked in a word of one version is also in a word of the
  // other one, so this goes on until there is nothing more to mark.
  let pending = words;
  for (let marked = true; marked;) {
    marked = false;
    pending = pending.filter((word) => {
      const span = characters.slice(word[0], word[word.length - 1] + 1);
      if (!span.some(isChanged)) return true;
      for (const index of word) {
        characters[index].changed = true;
      }
      marked = true;
      return false;
    });
  }

  const result: DiffNode<TText>[] = [];
  let lastKey = '';
  const push = ({ value, leaf }: Character, type: Operation) => {
    const { diffOperation } = leaves[leaf];
    // What was removed has the formatting that it had.
    const source =
      type === 'delete' ? sideOf(leaves[leaf], 'base') : leaves[leaf];
    const format = omit(source ?? {}, ['text', 'diff', 'diffOperation']);
    const key = JSON.stringify([type, format, type === 'update' && leaf]);
    if (key === lastKey) {
      result[result.length - 1].text += value;
      return;
    }
    lastKey = key;
    result.push({
      ...format,
      text: value,
      ...(type && {
        diff: true,
        diffOperation: type === 'update' ? diffOperation : { type },
      }),
    } as DiffNode<TText>);
  };

  // What was removed goes before what was added.
  let run: Character[] = [];
  const flush = () => {
    for (const type of ['delete', 'insert'] as const) {
      const other = type === 'delete' ? 'insert' : 'delete';
      for (const character of run) {
        if (character.operation !== other) push(character, type);
      }
    }
    run = [];
  };
  for (const character of characters) {
    if (isChanged(character)) {
      run.push(character);
    } else {
      flush();
      push(character, character.operation);
    }
  }
  flush();
  return result;
}

/** Marks the whole words that changed, not only their characters. */
function expandToWords(nodes: Descendant[]): Descendant[] {
  const result: Descendant[] = [];
  let leaves: DiffNode<TText>[] = [];
  const flush = () => {
    result.push(...expandLeaves(leaves));
    leaves = [];
  };
  for (const node of nodes) {
    if (TextApi.isText(node)) {
      leaves.push(node as DiffNode<TText>);
      continue;
    }
    flush();
    result.push(
      isAddedOrRemoved(node)
        ? node
        : { ...node, children: expandToWords(node.children) },
    );
  }
  flush();
  return result;
}

/*
 * Elements. `computeDiff` gives an element with changes in both its content
 * and its properties as removed and added. So it does with every link that
 * changed.
 */

type Options = {
  isInline: (node: Descendant) => boolean;
  areRelated: (a: TElement, b: TElement) => boolean | null;
};

const NOT_PROPERTIES = ['id', 'children', 'diff', 'diffOperation'];

const isSameValue = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

function changedProperties(from: TElement, to: TElement) {
  const properties: Record<string, unknown> = {};
  const newProperties: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (NOT_PROPERTIES.includes(key) || isSameValue(from[key], to[key])) {
      continue;
    }
    properties[key] = from[key];
    newProperties[key] = to[key];
  }
  return { properties, newProperties };
}

function isSameElement(a: TElement, b: TElement, { isInline }: Options) {
  if (a['@type'] !== b['@type']) return false;
  if (a.id !== undefined && a.id === b.id) return true;
  const text = NodeApi.string(a);
  return (
    isInline(a) &&
    a.type === b.type &&
    text !== '' &&
    text === NodeApi.string(b)
  );
}

const withoutDiff = (node: TElement) =>
  omit(node, ['diff', 'diffOperation']) as TElement;

/** An element removed and added again becomes one element that changed. */
function mergeElements(nodes: Descendant[], options: Options): Descendant[] {
  const result: (Descendant | undefined)[] = [...nodes];
  nodes.forEach((node, index) => {
    if (!ElementApi.isElement(node)) return;
    const type = getDiffOperation(node)?.type;
    if (type === undefined || type === 'update') {
      result[index] = {
        ...node,
        children: mergeElements(node.children, options),
      };
      return;
    }
    if (type !== 'delete') return;
    for (let next = index + 1; next < nodes.length; next++) {
      const other = nodes[next];
      if (TextApi.isText(other)) {
        // Plate has an empty text between two inline elements.
        if (other.text === '') continue;
        return;
      }
      const otherType = getDiffOperation(other)?.type;
      if (otherType === 'delete') continue;
      if (otherType !== 'insert') return;
      if (result[next] !== other || !isSameElement(node, other, options)) {
        continue;
      }
      const [from, to] = [withoutDiff(node), withoutDiff(other)];
      const changes = changedProperties(from, to);
      result[index] = undefined;
      result[next] = {
        ...to,
        children: diffNodes(from.children, to.children, options),
        ...(Object.keys(changes.newProperties).length > 0 && {
          diff: true,
          diffOperation: { type: 'update', ...changes },
        }),
      } as DiffNode;
      return;
    }
  });
  return result.filter((node) => node !== undefined);
}

function diffNodes(
  base: Descendant[],
  compare: Descendant[],
  options: Options,
): Descendant[] {
  return mergeElements(
    computeDiff(base, compare, {
      isInline: options.isInline as any,
      elementsAreRelated: options.areRelated,
      // The editor gives an id to the nodes without one: nothing changed.
      ignoreProps: ['id'],
    }),
    options,
  );
}

function collectIds(nodes: Descendant[], ids = new Set<unknown>()) {
  for (const node of nodes) {
    if (!ElementApi.isElement(node)) continue;
    if (node.id !== undefined) ids.add(node.id);
    collectIds(node.children, ids);
  }
  return ids;
}

/** An empty paragraph is only space between the others. */
const isEmptyParagraph = (node: Descendant) =>
  ElementApi.isElement(node) &&
  node.type === KEYS.p &&
  node.children.every((child) => TextApi.isText(child) && !child.text.trim());

/**
 * Applies what the editor sets when it opens a page, so that the first time
 * that a page is saved in the editor doesn't show as a change of every block.
 */
function withEditorDefaults(value: Value): Value {
  const copy = value.map((node) => {
    const { listStart, ...rest } = node;
    return (listStart === 1 ? rest : { ...node }) as TElement;
  });
  applyBlockWidthDefaultsInValue(copy);
  return copy;
}

/**
 * Compares two Plate documents. Returns the document with the nodes of both,
 * where the ones that changed have a `diffOperation`.
 */
export function diffValues(
  base: Value,
  compare: Value,
  editorConfig: PlateConfig,
): DiffNode<TElement>[] {
  // Not `createSlateEditor`: it changes the components of the plugins, which
  // the renderer of every page shares.
  const editor = createPlateEditor({ plugins: editorConfig.plugins });
  const baseIds = collectIds(base);
  const compareIds = collectIds(compare);
  const nodes = diffNodes(
    withEditorDefaults(base),
    withEditorDefaults(compare),
    {
      isInline: (node) =>
        ElementApi.isElement(node) && editor.api.isInline(node),
      areRelated: (a, b) =>
        compareIds.has(a.id) || baseIds.has(b.id) ? a.id === b.id : null,
    },
  );
  return expandToWords(nodes).filter(
    (node) => !(isAddedOrRemoved(node) && isEmptyParagraph(node)),
  ) as DiffNode<TElement>[];
}

/** Whether something changed in a node, or in one that it has. */
export const hasChanges = (node: Descendant): boolean =>
  getDiffOperation(node) !== undefined ||
  (ElementApi.isElement(node) && node.children.some(hasChanges));

/** Compares two plain texts by their words. */
export function diffText(base: string, compare: string): DiffPart[] {
  if (base === compare) return base ? [{ value: base }] : [];
  const paragraph = (text: string) => [{ type: KEYS.p, children: [{ text }] }];
  const [node] = expandToWords(
    computeDiff(paragraph(base), paragraph(compare)),
  ) as TElement[];
  return (node.children as DiffNode<TText>[])
    .filter(({ text }) => text)
    .map(({ text, diffOperation }) => ({
      value: text,
      ...(diffOperation?.type === 'insert' && { added: true }),
      ...(diffOperation?.type === 'delete' && { removed: true }),
    }));
}

export type DiffSide = 'base' | 'compare';

/**
 * A node of a diff as one of the versions had it, or nothing if it didn't
 * have it. What changed keeps its `diffOperation`.
 */
export function sideOf<N extends Descendant>(
  node: N,
  side: DiffSide,
): N | undefined {
  const operation = getDiffOperation(node);
  if (operation?.type === (side === 'base' ? 'insert' : 'delete')) {
    return undefined;
  }
  const result: Record<string, unknown> = { ...node };
  if (side === 'base' && operation?.type === 'update') {
    const { properties, newProperties } = operation;
    for (const key of Object.keys({ ...newProperties, ...properties })) {
      if (properties[key] === undefined) delete result[key];
      else result[key] = properties[key];
    }
  }
  if (ElementApi.isElement(node)) {
    const children = node.children.flatMap((child) => {
      const own = sideOf(child, side);
      return own ? [own] : [];
    });
    result.children = children.length > 0 ? children : [{ text: '' }];
  }
  return result as unknown as N;
}
