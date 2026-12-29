/**
 * The width handles of a top-level table in the editor:
 *
 * - a border between two columns (`ColumnBorderGrip`, in the cells, instead
 *   of Plate's column resize handle): the column and its right neighbor
 *   share their width, the table grows only once the neighbor is at its
 *   minimum;
 * - the double edge on the right (`TableEdgeHandles`), both pinned to the
 *   frame's right edge, so they stay reachable when the table scrolls: the
 *   last column's own edge (inner) resizes that column and the table follows,
 *   the table's handle (outer) scales all columns and snaps to the steps.
 *
 * Past the room the pointer's distance from the frame's edge sets the
 * speed (a frame loop keeps the table growing while the pointer is held
 * still); the label shows the width and the direction (‹ ›). The rules are
 * the pure functions of `table-custom-width.ts`; this module measures the
 * DOM, runs the frame loop, previews and stores.
 *
 * Preview: the columns through Plate's `colSizeOverrides` (as Plate's own
 * column resizing does), the width as a custom width on the block
 * (`TablePreview`, `table-node.tsx` sets the class and
 * `--block-table-width`). The node is written once, when the drag ends: one
 * undo step, nothing when the drag changed nothing.
 */
/* The width handles are focusable separators (the ARIA window splitter
   pattern: a separator with a tab stop is a widget, moved with the arrow
   keys); jsx-a11y counts every separator as non-interactive. */
/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */
import * as React from 'react';
import { getTableColumnCount } from '@platejs/table';
import { useTableSet } from '@platejs/table/react';
import type { TTableElement } from 'platejs';

import { cn } from '../../../../lib/utils';
import { useTranslation } from '../i18n';
import type { TableWidth } from './table-width-plugin';
import { CENTERED_CLASS } from './table-align';
import { useReportRowResizing, useResizingReport } from './table-row-resizing';
import {
  type BorderDrag,
  type DragInput,
  dragResult,
  formatPx,
  hasColumnWidths,
  moveBorderDrag,
  moveTableDrag,
  seedSizes,
  speedRoomOf,
  shownWidth,
  startBorderDrag,
  startTableDrag,
  type StepWidths,
  sumOf,
  tableDragSizes,
  type TableDrag,
  NUDGE,
  nudgeColumn,
  nudgeTable,
  type WidthChange,
} from './table-custom-width';

/*
 * The sizes of the handles are in pixels, like the widths they set, so they
 * stay the same under a host's larger root font size.
 */

/** The color of a handle under the pointer and while it is dragged. */
const ACTIVE_LINE = `
  hover:after:bg-[var(--block-table-handle-active-color,var(--brand))]
  data-[resizing=true]:after:bg-[var(--block-table-handle-active-color,var(--brand))]
`;

/** On `body` while dragging: the handle's cursor stays, nothing is selected. */
const DRAGGING_CLASSES = ['cursor-col-resize', 'select-none'];

/** The text width and the content width of a table's block. */
export const measureBlock = (block: HTMLElement) => {
  const style = window.getComputedStyle(block);
  const content =
    block.clientWidth -
    (Number.parseFloat(style.paddingLeft) || 0) -
    (Number.parseFloat(style.paddingRight) || 0);
  return {
    style,
    text: Number.parseFloat(style.getPropertyValue('--block-table-text')),
    content,
  };
};

/**
 * The step widths of the table's block in px, as `styles/content.css`
 * resolves them: the room reaches from the text column's left edge to the
 * content area's right edge minus the side margin, never less than the text
 * column. `steps` are the steps the table can store.
 */
export const measureStepWidths = (
  block: HTMLElement,
  steps?: readonly TableWidth[],
): StepWidths => {
  const { style, text, content } = measureBlock(block);
  const px = (name: string) => Number.parseFloat(style.getPropertyValue(name));
  const margin = px('--block-table-margin') || 0;
  // The table starts at the text column's left edge.
  const start = Math.max(0, (content - text) / 2);
  return {
    text,
    medium: px('--block-table-medium'),
    wide: px('--block-table-wide'),
    room: Math.max(text, content - start - margin),
    steps,
  };
};

/** The table's frame (its inner container, or the discussion wrapper's). */
const frameOf = (block: HTMLElement) =>
  block.querySelector<HTMLElement>('.block-inner-container:not(table *)');

/**
 * The first row whose cells are the table's columns (no merged cells), the
 * gutter cell of the row grip left out.
 */
const columnCellsOf = (table: HTMLTableElement, columns: number) => {
  for (const row of Array.from(table.rows)) {
    const cells = Array.from(row.cells).filter(
      (cell) => cell.getAttribute('contenteditable') !== 'false',
    );
    if (cells.length === columns && cells.every((cell) => cell.colSpan === 1)) {
      return cells;
    }
  }
  return null;
};

/**
 * The first column's left edge, from the table's (`tableLeft`): where the
 * row of single cells (`cells`, see `columnCellsOf`) starts, or, when every
 * row has a merged cell, right of the row grip's gutter cell (the first
 * cell of a row, not editable; a column of width 0 in the editor). 0
 * without either.
 */
export const columnsOffsetOf = (
  table: HTMLTableElement,
  cells: HTMLElement[] | null,
  tableLeft: number,
) => {
  if (cells) return cells[0].getBoundingClientRect().left - tableLeft;
  for (const row of Array.from(table.rows)) {
    const gutter = row.cells[0];
    if (gutter?.getAttribute('contenteditable') === 'false') {
      return gutter.getBoundingClientRect().right - tableLeft;
    }
  }
  return 0;
};

export type DragTarget = { kind: 'table' } | { kind: 'border'; index: number };

/** What the table shows while a drag is on. */
export type TablePreview = {
  width: number;
  sizes: number[];
  label: string;
  /**
   * A centered table's frame keeps its left edge during a drag (px from the
   * block's content box), so the right edge follows the pointer as for a
   * left-aligned table; null for a left-aligned table. It is centered again
   * at its new width when the drag ends.
   */
  pinnedLeft: number | null;
};

export type TableWidthDragApi = {
  start: (event: React.PointerEvent<HTMLElement>, target: DragTarget) => void;
  /** Arrow keys on a handle: 10px narrower or wider. */
  nudge: (event: React.KeyboardEvent<HTMLElement>, target: DragTarget) => void;
  /** The handle being dragged: `table` or `border-<index>`. */
  active: string | null;
};

/**
 * The drag of a top-level table, for its handles; null where the table
 * cannot be resized (nested, read-only, narrow content area).
 */
export const TableWidthDragContext =
  React.createContext<TableWidthDragApi | null>(null);

const keyOf = (target: DragTarget) =>
  target.kind === 'table' ? 'table' : `border-${target.index}`;

/** The direction of the speed zones in the label. */
const arrows = (speed: number) =>
  speed > 4
    ? ' ››'
    : speed > 0
      ? ' ›'
      : speed < -4
        ? ' ‹‹'
        : speed < 0
          ? ' ‹'
          : ' ·';

type Running = {
  target: DragTarget;
  state: TableDrag | BorderDrag;
  startSizes: number[];
  widths: StepWidths;
  pinnedLeft: number | null;
  frame: HTMLElement;
  scroller: HTMLElement;
  table: HTMLElement;
  /** The first column's left edge, from the table's. */
  columnsOffset: number;
  startX: number;
  pointerX: number;
  moved: boolean;
  time: number;
  raf: number;
  shown: string;
  release: () => void;
};

/**
 * What a drag or a nudge starts from: the frame, the scroll container, the
 * table and the step widths, and the columns as they are rendered (a table
 * on a step as it is displayed; without a row of single cells, the stored
 * widths scaled to the table, or equal columns). Null when the table
 * cannot be measured.
 */
const measureTable = (
  block: HTMLElement,
  node: TTableElement,
  steps?: readonly TableWidth[],
) => {
  const frame = frameOf(block);
  const scroller = frame?.querySelector<HTMLElement>(
    ':scope > .block-table__scroll',
  );
  const table = scroller?.querySelector('table');
  if (!frame || !scroller || !table) return null;
  const widths = measureStepWidths(block, steps);
  const columns = getTableColumnCount(node);
  const cells = columnCellsOf(table, columns);
  const tableBox = table.getBoundingClientRect();
  const stored = (node.colSizes as number[] | undefined) ?? [];
  const rendered = cells
    ? cells.map((cell) => cell.getBoundingClientRect().width)
    : hasColumnWidths(stored, columns)
      ? stored.map((size) => (size * tableBox.width) / sumOf(stored))
      : Array.from({ length: columns }, () => tableBox.width / columns);
  const startSizes = seedSizes(rendered);
  if (!startSizes) return null;
  const columnsOffset = columnsOffsetOf(table, cells, tableBox.left);
  return {
    frame,
    scroller,
    table,
    tableBox,
    widths,
    startSizes,
    columnsOffset,
  };
};

/**
 * The columns of a top-level table as they are rendered, in whole pixels
 * (what a drag starts from, see `measureTable`); null when the table
 * cannot be measured. For a column delete on a table without a stored
 * width for every column.
 */
export const measureColumnWidths = (block: HTMLElement, node: TTableElement) =>
  measureTable(block, node)?.startSizes ?? null;

/**
 * Applies the drag rules to where the pointer and the table are now
 * (`frames`: the time since the last frame, for the speed); returns the
 * input it read.
 */
const advance = (drag: Running, frames: number) => {
  const input: DragInput = {
    pointerX: drag.pointerX,
    edgeX: drag.frame.getBoundingClientRect().right,
    tableX: drag.table.getBoundingClientRect().left + drag.columnsOffset,
    frames,
  };
  input.tableStartX = input.tableX + drag.scroller.scrollLeft;
  drag.state =
    drag.state.kind === 'table'
      ? moveTableDrag(drag.state, input, drag.widths)
      : moveBorderDrag(drag.state, input, drag.widths);
  return input;
};

/**
 * The drag controller of a table: `start` for the handles' pointerdown,
 * `preview` for the table while a drag is on. `onCommit` stores the result
 * (the caller knows the width transforms). A drag is canceled, nothing
 * stored, when `enabled` turns false or the table unmounts.
 */
export function useTableWidthDrag({
  blockRef,
  element,
  enabled,
  steps,
  stepName,
  onCommit,
}: {
  blockRef: React.RefObject<HTMLElement | null>;
  element: TTableElement;
  enabled: boolean;
  /** The steps the table can store. */
  steps: readonly TableWidth[];
  stepName: (step: TableWidth) => string;
  onCommit: (change: WidthChange) => void;
}) {
  const { t, i18n } = useTranslation();
  const { language } = i18n;
  const setColSizeOverrides = useTableSet('colSizeOverrides') as (
    value: Map<number, number>,
  ) => void;
  const [preview, setPreview] = React.useState<TablePreview | null>(null);
  const [active, setActive] = React.useState<string | null>(null);
  const running = React.useRef<Running | null>(null);
  const latest = React.useRef({
    element,
    steps,
    stepName,
    onCommit,
    t,
    language,
  });
  latest.current = { element, steps, stepName, onCommit, t, language };

  const finish = React.useCallback(
    (commit: boolean) => {
      const drag = running.current;
      if (!drag) return;
      running.current = null;
      cancelAnimationFrame(drag.raf);
      drag.release();
      // Where the pointer was released, which no frame may have seen yet
      // (no time passed: no growth by speed).
      if (commit && drag.moved) advance(drag, 0);
      const sizes =
        drag.state.kind === 'table'
          ? tableDragSizes(drag.state)
          : drag.state.sizes;
      const change =
        commit && drag.moved
          ? dragResult(
              sizes,
              drag.startSizes,
              drag.widths,
              drag.state.kind === 'table' ? drag.state.step : null,
              { byWidth: drag.state.kind !== 'table' },
            )
          : null;
      setActive(null);
      const clear = () => {
        setPreview(null);
        setColSizeOverrides(new Map());
      };
      if (!change) {
        clear();
        return;
      }
      // The preview goes once the stored width has rendered (as Plate's
      // column resizing does): otherwise the table showed its old width
      // for a render, and a scrolled frame lost its scroll position.
      latest.current.onCommit(change);
      setTimeout(clear, 0);
    },
    [setColSizeOverrides],
  );

  // One frame of a drag: the rules of `table-custom-width.ts` on where the
  // pointer and the table are now.
  const tick = React.useCallback(
    (now: number) => {
      const drag = running.current;
      if (!drag) return;
      const input = advance(drag, (now - drag.time) / (1000 / 60));
      drag.time = now;
      const { state, widths } = drag;
      const sizes =
        state.kind === 'table' ? tableDragSizes(state) : state.sizes;
      const width = sumOf(sizes);
      const current = latest.current;
      const px = (value: number) => formatPx(current.language, value);
      const speedMode = state.mode === 'speed';
      let label: string;
      if (state.kind === 'table') {
        // What releasing here stores: the step, the custom width, or
        // nothing (the table as it is).
        const shown = shownWidth(
          dragResult(sizes, drag.startSizes, widths, state.step, {
            byWidth: false,
          }),
          current.element,
          Math.round(state.width),
        );
        label = shown.step
          ? `${current.stepName(shown.step)} (${px(shown.width)})`
          : px(shown.width);
      } else {
        const { index } = state;
        const table = current.t('plate.table.tableWidth', {
          defaultValue: 'Table {{width}}',
          width: px(width),
        });
        label =
          index < sizes.length - 1
            ? `${px(sizes[index])} | ${px(sizes[index + 1])}` +
              (width !== sumOf(drag.startSizes) ? ` · ${table}` : '')
            : `${px(sizes[index])} · ${table}`;
      }
      if (speedMode) label += arrows(state.speed);
      // The label shows from the start of the drag; its arrows show the speed.
      const shown = `${sizes.join(',')}|${label}`;
      if (shown !== drag.shown) {
        drag.shown = shown;
        setColSizeOverrides(new Map(sizes.map((size, index) => [index, size])));
        setPreview({ width, sizes, label, pinnedLeft: drag.pinnedLeft });
      }
      // Keep the growing edge in view, in speed mode only: the table's end
      // while the handle grows it past the room, the dragged border
      // otherwise. Positioning never scrolls (the border is at the
      // pointer), and the drag rules do not measure the scrolled table
      // while positioning: a pointer held still changes nothing.
      const { scroller } = drag;
      if (speedMode && state.kind === 'table') {
        if (width > speedRoomOf(widths) + 0.5) {
          scroller.scrollLeft = scroller.scrollWidth;
        }
      } else if (speedMode && state.kind === 'border') {
        const borderX = input.tableX + sumOf(sizes.slice(0, state.index + 1));
        const visible = input.edgeX - 24;
        if (borderX > visible) scroller.scrollLeft += borderX - visible;
      }
      drag.raf = requestAnimationFrame(tick);
    },
    [setColSizeOverrides],
  );

  const start = React.useCallback(
    (event: React.PointerEvent<HTMLElement>, target: DragTarget) => {
      const block = blockRef.current;
      if (!enabled || !block || running.current || event.button !== 0) return;
      const measured = measureTable(
        block,
        latest.current.element,
        latest.current.steps,
      );
      if (!measured) return;
      const { frame, scroller, table, startSizes, columnsOffset } = measured;
      // A centered table: its frame keeps its left edge while dragged, the
      // speed zones start at the right margin seen from there (the steps
      // stay those of the room).
      let { widths } = measured;
      let pinnedLeft: number | null = null;
      if (block.classList.contains(CENTERED_CLASS)) {
        const { style, content } = measureBlock(block);
        pinnedLeft =
          frame.getBoundingClientRect().left -
          block.getBoundingClientRect().left -
          (Number.parseFloat(style.paddingLeft) || 0);
        const margin =
          Number.parseFloat(style.getPropertyValue('--block-table-margin')) ||
          0;
        widths = {
          ...widths,
          speedRoom: Math.max(widths.text, content - pinnedLeft - margin),
        };
      }
      // Keep the caret where it is, select nothing.
      event.preventDefault();
      event.stopPropagation();
      const pointerX = event.clientX;
      const edgeX = frame.getBoundingClientRect().right;
      const state =
        target.kind === 'table'
          ? startTableDrag(startSizes, pointerX, edgeX, widths)
          : startBorderDrag(startSizes, target.index, pointerX, widths);
      const handle = event.currentTarget;
      const pointerId = event.pointerId;
      // Only the pointer that started the drag: another finger or a pen
      // moving without a button, or released, would end it.
      const onMove = (moveEvent: PointerEvent) => {
        const drag = running.current;
        if (!drag || moveEvent.pointerId !== pointerId) return;
        drag.pointerX = moveEvent.clientX;
        if (moveEvent.clientX !== drag.startX) drag.moved = true;
        // A release that never arrived (outside the window).
        if (moveEvent.buttons === 0) finish(true);
      };
      // A canceled pointer ends the drag like a release: what it reached is
      // stored. (Not on `lostpointercapture`: the handles can go away during
      // a drag, when the window becomes too narrow, and that ends it storing
      // nothing, see `enabled` below.)
      const onUp = (upEvent: PointerEvent) => {
        if (upEvent.pointerId === pointerId) finish(true);
      };
      try {
        handle.setPointerCapture(pointerId);
      } catch {
        // Not capturable (a synthetic event): the window listeners do.
      }
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      document.body.classList.add(...DRAGGING_CLASSES);
      running.current = {
        target,
        state,
        startSizes,
        widths,
        pinnedLeft,
        frame,
        scroller,
        table,
        columnsOffset,
        startX: pointerX,
        pointerX,
        moved: false,
        time: performance.now(),
        raf: 0,
        shown: '',
        release: () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          document.body.classList.remove(...DRAGGING_CLASSES);
          try {
            if (handle.hasPointerCapture(pointerId)) {
              handle.releasePointerCapture(pointerId);
            }
          } catch {
            // The handle is gone.
          }
        },
      };
      // The columns as they are displayed from the drag's first render on:
      // `active` turns off the scaled widths of a table on a step
      // (TableCellElement), and until the first frame sets the preview the
      // cells would render their stored widths (a clamped table jumped to
      // its step width for a frame).
      setColSizeOverrides(
        new Map(startSizes.map((size, index) => [index, size])),
      );
      setActive(keyOf(target));
      running.current.raf = requestAnimationFrame(tick);
    },
    [blockRef, enabled, finish, tick, setColSizeOverrides],
  );

  // A table that can no longer be resized (the window became too narrow,
  // the editor read-only) or that goes away ends its drag, storing nothing.
  React.useEffect(() => {
    if (!enabled) finish(false);
  }, [enabled, finish]);
  React.useEffect(() => () => finish(false), [finish]);

  // The arrow keys move a focused handle by 10px, the
  // table's handle scaling all columns, a border or the last edge its
  // column; the result is a custom width, one change per key.
  const nudge = React.useCallback(
    (event: React.KeyboardEvent<HTMLElement>, target: DragTarget) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const block = blockRef.current;
      if (!enabled || !block || running.current) return;
      event.preventDefault();
      event.stopPropagation();
      const measured = measureTable(
        block,
        latest.current.element,
        latest.current.steps,
      );
      if (!measured) return;
      const delta = event.key === 'ArrowRight' ? NUDGE : -NUDGE;
      const change =
        target.kind === 'table'
          ? nudgeTable(measured.startSizes, delta, measured.widths)
          : nudgeColumn(measured.startSizes, target.index, delta);
      if (change) latest.current.onCommit(change);
    },
    [blockRef, enabled],
  );

  const api = React.useMemo<TableWidthDragApi>(
    () => ({ start, nudge, active }),
    [start, nudge, active],
  );
  return { api, preview };
}

/**
 * The double edge on the right of a table's frame: the last column's edge
 * and the table's handle, with the label while dragging. Children of the
 * frame, next to the scroll container, so they add no scroll width. They span
 * the table's height below the 12px of the column grips.
 */
export function TableEdgeHandles({
  api,
  preview,
  columns,
}: {
  api: TableWidthDragApi;
  preview: TablePreview | null;
  columns: number;
}) {
  const { t } = useTranslation();
  const last = columns - 1;
  // The last column's edge highlights the row under the pointer, as a
  // border between two columns does in its cell; not while dragging.
  const showSegment = (event: React.PointerEvent<HTMLElement>) => {
    if (api.active) return;
    const edge = event.currentTarget;
    const table = edge.parentElement?.querySelector('table');
    if (!table) return;
    const row = Array.from(table.rows)
      .map((item) => item.getBoundingClientRect())
      .find((box) => event.clientY >= box.top && event.clientY < box.bottom);
    if (!row) return;
    const top = edge.getBoundingClientRect().top;
    edge.style.setProperty(
      '--block-table-segment-top',
      `${Math.max(0, row.top - top)}px`,
    );
    edge.style.setProperty(
      '--block-table-segment-height',
      `${row.bottom - Math.max(row.top, top)}px`,
    );
  };
  return (
    <>
      <div
        className={cn(
          `
            block-table__column-edge absolute top-[12px] right-0 bottom-0 z-45 w-[8px]
            cursor-col-resize touch-none select-none
            print:hidden
          `,
          // The line on the row under the pointer, see `showSegment`.
          `
            after:absolute after:top-[var(--block-table-segment-top,0)] after:right-0
            after:h-[var(--block-table-segment-height,100%)] after:w-[2px] after:content-['']
          `,
          ACTIVE_LINE,
        )}
        contentEditable={false}
        suppressContentEditableWarning
        role="separator"
        aria-orientation="vertical"
        aria-label={t('plate.table.resizeLastColumn', {
          defaultValue: 'Resize the last column',
        })}
        data-resizing={api.active === `border-${last}`}
        tabIndex={0}
        onPointerMove={showSegment}
        onPointerDown={(event) =>
          api.start(event, { kind: 'border', index: last })
        }
        onKeyDown={(event) => api.nudge(event, { kind: 'border', index: last })}
      />
      <div
        className={cn(
          // In the margin right of the frame.
          `
            block-table__resize-handle absolute top-[12px] -right-[16px] bottom-0 z-45 w-[14px]
            cursor-ew-resize touch-none select-none
            print:hidden
          `,
          `
            after:absolute after:inset-y-0 after:left-[8px] after:w-[3px] after:rounded-[2px]
            after:bg-[var(--block-table-handle-color,var(--input))] after:content-['']
          `,
          ACTIVE_LINE,
        )}
        contentEditable={false}
        suppressContentEditableWarning
        role="separator"
        aria-orientation="vertical"
        aria-label={t('plate.table.resizeTable', {
          defaultValue: 'Resize table',
        })}
        data-resizing={api.active === 'table'}
        tabIndex={0}
        onPointerDown={(event) => api.start(event, { kind: 'table' })}
        onKeyDown={(event) => api.nudge(event, { kind: 'table' })}
      />
      {preview && (
        <span
          className={`
            block-table__resize-label pointer-events-none absolute -top-[10px] right-0 z-46
            rounded-[4px] bg-[var(--block-table-label-background,var(--foreground))] px-[6px]
            py-[2px] text-[12px] leading-[1.4] whitespace-nowrap
            text-[color:var(--block-table-label-color,var(--background))]
            tabular-nums
            print:hidden
          `}
          contentEditable={false}
        >
          {preview.label}
        </span>
      )}
    </>
  );
}

/**
 * The border right of column `index`, between two columns of a top-level
 * table (in place of Plate's column resize handle).
 */
export function ColumnBorderGrip({
  api,
  index,
}: {
  api: TableWidthDragApi;
  index: number;
}) {
  const { t } = useTranslation();
  // The row of the cell hides its grip while the border is dragged.
  useResizingReport(api.active === `border-${index}`, useReportRowResizing());
  return (
    <div
      className={cn(
        `
          block-table__column-border absolute -top-[8px] -right-[4px] z-40 h-[calc(100%+8px)]
          w-[8px] cursor-col-resize touch-none
          print:hidden
        `,
        `
          after:absolute after:top-[8px] after:bottom-0 after:left-[3px] after:w-[2px]
          after:content-['']
        `,
        ACTIVE_LINE,
      )}
      role="separator"
      aria-orientation="vertical"
      aria-label={t('plate.table.resizeColumn', {
        defaultValue: 'Resize column',
      })}
      data-col={index}
      data-resizing={api.active === `border-${index}`}
      tabIndex={0}
      onPointerDown={(event) => api.start(event, { kind: 'border', index })}
      onKeyDown={(event) => api.nudge(event, { kind: 'border', index })}
    />
  );
}
