import * as React from 'react';

import { PathApi, type TElement } from 'platejs';
import { useEditorRef } from 'platejs/react';
import { useDrag, useDrop, type DropItem } from 'react-aria-components';

import { cn } from '../../lib/utils';
import { moveColumnTo } from '../editor/plugins/grid/column-actions';
import { findGridNodePath } from '../editor/plugins/grid/editor-transforms';

/*
 * Dragging a column by its grip to another column of its grid, with React
 * Aria's drag and drop: the mouse, touch, the keyboard and screen readers all
 * work, and React Aria announces where a drop will go. A dropped column takes
 * the place of the one it's dropped on. Drops on another grid are refused.
 */

/** The drag type of grid columns: only grid columns accept it. */
export const GRID_COLUMN_DRAG_TYPE = 'application/x-plone-grid-column';

type DraggedColumn = { id: string; gridId: string };

// The column being dragged, so drop targets know, while it's dragged, which
// of them accept it. A drag's items can only be read on drop.
let dragged: DraggedColumn | null = null;
const listeners = new Set<() => void>();
const setDragged = (next: DraggedColumn | null) => {
  dragged = next;
  listeners.forEach((listener) => listener());
};
const useDraggedColumn = () =>
  React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => dragged,
    () => null,
  );

/**
 * The side of the column at `over` where a column dragged from `from` lands:
 * it takes `over`'s place, so it goes after it when it comes from the left.
 */
export const getDropSide = (from: number, over: number): 'left' | 'right' =>
  from < over ? 'right' : 'left';

const gridIdOf = (editor: any, element: TElement) => {
  const path = findGridNodePath(editor, element);
  const grid = path ? editor.api.parent(path)?.[0] : undefined;
  return grid ? String((grid as TElement).id ?? '') : '';
};

/** Keeps Slate from treating the column's drag as a drag of the text. */
const stopPropagation = (event: React.SyntheticEvent) =>
  event.stopPropagation();

/**
 * The drag source of a column: props for its grip. The whole column follows
 * the pointer while it's dragged.
 */
export const useGridColumnDrag = (element: TElement, label: string) => {
  const editor = useEditorRef();
  const { dragProps, dragButtonProps, isDragging } = useDrag({
    hasDragButton: true,
    getItems: () => [
      {
        [GRID_COLUMN_DRAG_TYPE]: JSON.stringify({ id: element.id, label }),
      },
    ],
    getAllowedDropOperations: () => ['move'],
    onDragStart: () =>
      setDragged({
        id: String(element.id),
        gridId: gridIdOf(editor, element),
      }),
    onDragEnd: () => setDragged(null),
  });

  return {
    isDragging,
    dragButtonProps,
    dragProps: {
      ...dragProps,
      onDragStart: (event: React.DragEvent<HTMLElement>) => {
        dragProps.onDragStart?.(event);
        stopPropagation(event);
        const column = editor.api.toDOMNode(element);
        const grip = event.currentTarget.getBoundingClientRect();
        if (column && event.dataTransfer?.setDragImage) {
          const box = column.getBoundingClientRect();
          event.dataTransfer.setDragImage(
            column,
            grip.left - box.left + grip.width / 2,
            grip.top - box.top + grip.height / 2,
          );
        }
      },
      onDragEnd: (event: React.DragEvent<HTMLElement>) => {
        dragProps.onDragEnd?.(event);
        stopPropagation(event);
      },
    },
  };
};

const readDraggedId = async (items: DropItem[]) => {
  const item = items.find(
    (entry) => entry.kind === 'text' && entry.types.has(GRID_COLUMN_DRAG_TYPE),
  );
  if (!item || item.kind !== 'text') return undefined;
  try {
    return String(JSON.parse(await item.getText(GRID_COLUMN_DRAG_TYPE)).id);
  } catch {
    return undefined;
  }
};

/**
 * The drop target of a column: it covers the column while a column of the
 * same grid is dragged, and shows a line where the dragged one will land.
 */
export function GridColumnDropTarget({
  element,
  label,
}: {
  element: TElement;
  /** Names the target while dragging with the keyboard. */
  label: string;
}) {
  const editor = useEditorRef();
  const ref = React.useRef<HTMLDivElement>(null);
  const current = useDraggedColumn();
  const accepts = (column: DraggedColumn | null) =>
    !!column &&
    column.id !== String(element.id) &&
    column.gridId === gridIdOf(editor, element);

  const { dropProps, isDropTarget } = useDrop({
    ref,
    getDropOperation: (types) =>
      types.has(GRID_COLUMN_DRAG_TYPE) && accepts(dragged) ? 'move' : 'cancel',
    onDrop: async (event) => {
      const id = await readDraggedId(event.items);
      const dropPath = findGridNodePath(editor as any, element);
      if (!id || !dropPath) return;
      const gridPath = PathApi.parent(dropPath);
      const grid = editor.api.node(gridPath)?.[0] as TElement | undefined;
      const from = (grid?.children ?? []).findIndex(
        (column) => (column as TElement).id === id,
      );
      const to = dropPath.at(-1)!;
      if (from < 0 || from === to) return;
      moveColumnTo(editor as any, gridPath, from, to);
    },
  });

  const active = accepts(current);
  let side: 'left' | 'right' | undefined;
  if (active && isDropTarget) {
    const path = findGridNodePath(editor as any, element);
    const grid = path ? editor.api.parent(path)?.[0] : undefined;
    const from = ((grid as TElement | undefined)?.children ?? []).findIndex(
      (column) => String((column as TElement).id) === current!.id,
    );
    if (path && from >= 0) side = getDropSide(from, path.at(-1)!);
  }

  return (
    <div
      {...dropProps}
      ref={ref}
      contentEditable={false}
      data-grid-column-drop=""
      aria-label={label}
      onDrop={(event) => {
        dropProps.onDrop?.(event);
        stopPropagation(event);
      }}
      className={cn(
        'absolute inset-0 z-30 rounded-md select-none',
        active ? 'pointer-events-auto' : 'pointer-events-none',
        isDropTarget && 'bg-quanta-sapphire/10',
      )}
    >
      {side && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 w-1 rounded-full bg-quanta-sapphire',
            side === 'left'
              ? 'left-[calc(var(--block-grid-gap)/-2-2px)]'
              : 'right-[calc(var(--block-grid-gap)/-2-2px)]',
          )}
        />
      )}
    </div>
  );
}
