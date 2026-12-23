import * as React from 'react';

import type { Path, SlateEditor, TElement } from 'platejs';

import { KEYS, PathApi } from 'platejs';
import { useEditorRef, useEditorSelector } from 'platejs/react';
import { createPortal } from 'react-dom';

import { cn } from '../../lib/utils';
import {
  getInsertTarget,
  isEmptyParagraph,
} from '../editor/plugins/block-insert/transforms';
import { useTranslation } from '../editor/plugins/i18n';
import { TITLE_BLOCK_TYPE } from '../editor/plugins/title';
import { InsertPoint } from './insert-point';

/*
 * The insert points of the page and of the columns of a grid. Each block
 * holds the one after it, laid over its own gap, the bottom padding that
 * separates it from the next block: they take no room, so the page is laid
 * out as in the published view, and nothing moves when one shows.
 *
 * The block always goes in right below the line:
 *
 * - Between two blocks, it shows while the pointer is over the gap. On a
 *   touch screen, which has no hover, the two around the block with the
 *   selection show.
 * - Above an empty line it always shows: grey, and blue while the line has
 *   the selection. The block chosen there takes the line's place.
 * - After the last block of the page it always shows too.
 *
 * A column that only has an empty line is the exception: the column's
 * toolbar is above it, so the insert point is below.
 *
 * Only the one at the end of the page is in the Tab order: elsewhere, Enter
 * at the end of a block makes an empty one, and "/" there chooses another.
 */

/** Where a block holds an insert point. */
export type InsertScope = 'page' | 'column';

const getSiblings = (editor: SlateEditor, path: Path) =>
  (editor.api.node<TElement>(PathApi.parent(path))?.[0] ?? editor).children;

/**
 * The block's path. `findPath` reads maps that React updates when it renders,
 * so right after blocks move it can still give the old one, where another
 * block, or none, is now. It's then looked up in the editor's value.
 */
const findBlockPath = (editor: SlateEditor, element: TElement) => {
  const path = editor.api.findPath(element);
  if (path && getSiblings(editor, path)?.[path.at(-1)!] === element) {
    return path;
  }
  return editor.api.node<TElement>({
    at: [],
    match: (node) => node === element,
  })?.[1];
};

/** The block's place among its siblings, read from the editor's value. */
const getPlace = (editor: SlateEditor, element: TElement) => {
  const path = findBlockPath(editor, element);
  if (!path) return '';
  const siblings = getSiblings(editor, path);
  const index = path.at(-1)!;
  const focus = editor.selection?.focus.path;
  const selected =
    focus && PathApi.isAncestor(PathApi.parent(path), focus)
      ? focus[path.length - 1]
      : -1;
  return [
    index,
    index === siblings.length - 1,
    isEmptyParagraph(editor, siblings[index]),
    isEmptyParagraph(editor, siblings[index + 1]),
    selected === index,
    selected === index + 1,
    (siblings[0] as TElement).type === TITLE_BLOCK_TYPE,
    siblings[index + 1]?.type === editor.getType(KEYS.hr),
    index === siblings.length - 2,
  ]
    .map(Number)
    .join(':');
};

/**
 * The block's own DOM node. The insert point goes right in it, whatever the
 * markup of the block, so it always sits in the gap, at the same width.
 */
const useBlockNode = (element: TElement) => {
  const editor = useEditorRef();
  const [node, setNode] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    setNode(editor.api.toDOMNode(element) ?? null);
  }, [editor, element]);
  return node;
};

/** How far a list item or an indented block is from the start of the page. */
const getIndent = (editor: SlateEditor, element: TElement) => {
  const indent = Number(element.indent) || 0;
  if (!indent) return undefined;
  const { offset = 24, unit = 'px' } = editor.getOptions({ key: 'indent' }) as {
    offset?: number;
    unit?: string;
  };
  return `${-indent * offset}${unit}`;
};

export function BlockInsertPoint({
  element,
  scope,
}: {
  element: TElement;
  scope: InsertScope;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const node = useBlockNode(element);
  // A block isn't rendered again when only its position changes.
  const place = useEditorSelector(
    (editor) => getPlace(editor, element),
    [element],
  );
  if (!node || !place) return null;

  const [
    index,
    isLast,
    isEmpty,
    nextIsEmpty,
    selected,
    nextSelected,
    titled,
    nextIsSeparator,
    nextIsLast,
  ] = place.split(':').map(Number);
  // The insert point of an empty line at the end is the one above it.
  if (isLast && isEmpty && index > 0) return null;

  const inPage = scope === 'page';
  // The empty line that the block takes the place of, if any.
  const replaces = !!nextIsEmpty || !!(isLast && isEmpty);
  const isEnd = !!isLast || !!(nextIsEmpty && nextIsLast);
  const isPageEnd = inPage && isEnd;
  const alwaysShown = isPageEnd || replaces;
  const nearSelection = !!selected || !!nextSelected;
  // The line it's about has the selection.
  const current = nextIsEmpty ? !!nextSelected : !!selected;
  // The blocks are numbered without the title.
  const before = titled ? index : index + 1;

  const getLabel = () => {
    if (isPageEnd) {
      return t('plate.blockInsert.addAtEnd', {
        defaultValue: 'Add a block at the end of the page',
      });
    }
    if (isEnd) {
      return t('plate.blockInsert.addToColumn', {
        defaultValue: 'Add a block at the end of the column',
      });
    }
    if (replaces) {
      return t('plate.blockInsert.replaceEmptyLine', {
        defaultValue: 'Choose a block for this empty line',
      });
    }
    if (inPage && element.type === TITLE_BLOCK_TYPE) {
      return t('plate.blockInsert.insertAtTop', {
        defaultValue: 'Insert a block at the top of the page',
      });
    }
    return t('plate.blockInsert.insertBetween', {
      defaultValue: 'Insert a block between block {{before}} and {{after}}',
      before,
      after: before + 1,
    });
  };

  const getPosition = () => {
    // The last block of a column has no gap: it's over the column's padding.
    if (!inPage && isLast) return 'top-full h-8';
    // The separator brings its own room: there's no gap before it.
    if (nextIsSeparator) return 'top-full h-3.5';
    return 'bottom-0 h-(--block-insert-gap) min-h-3.5';
  };

  return createPortal(
    <InsertPoint
      data-block-insert={
        isPageEnd ? 'end' : inPage ? index + 1 : `column:${index + 1}`
      }
      className={cn(
        'absolute right-0 left-0 z-10',
        // As wide as the content, whatever the width of the block.
        inPage && 'mx-auto max-w-(--default-container-width)',
        getPosition(),
        // On a touch screen, a tap elsewhere goes to the blocks.
        !alwaysShown && !nearSelection && 'pointer-coarse:pointer-events-none',
      )}
      // A touch screen shows the two around the selection.
      shown={alwaysShown ? 'always' : nearSelection ? 'touch' : 'hover'}
      style={{ left: getIndent(editor, element) }}
      tone={alwaysShown && !current ? 'muted' : 'primary'}
      buttonTabIndex={isPageEnd ? undefined : -1}
      // A touch target that's big enough. It overlaps the neighbouring
      // blocks a little, but doesn't move them.
      buttonClassName="pointer-coarse:size-9"
      label={getLabel()}
      getTarget={() => {
        const path = findBlockPath(editor, element);
        return path && getInsertTarget(editor, path);
      }}
    />,
    node,
  );
}
