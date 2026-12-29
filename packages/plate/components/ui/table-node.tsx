import * as React from 'react';

import type * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';

import {
  BlockSelectionPlugin,
  useBlockSelected,
} from '@platejs/selection/react';
import {
  getCellIndices,
  getTableColumnCount,
  getTableEntries,
  setCellBackground,
} from '@platejs/table';
import {
  TablePlugin,
  TableProvider,
  useTableBordersDropdownMenuContentState,
  useTableCellElement,
  useTableCellElementResizable,
  useTableElement,
  useTableMergeState,
} from '@platejs/table/react';
import { PopoverAnchor } from '@radix-ui/react-popover';
import {
  AlignHorizontalJustifyCenterIcon,
  CombineIcon,
  EraserIcon,
  Grid2X2Icon,
  GripHorizontal,
  GripVertical,
  MoveDown,
  MoveHorizontalIcon,
  MoveLeft,
  MoveRight,
  MoveUp,
  PaintBucketIcon,
  PanelBottomIcon,
  PanelTopIcon,
  SigmaIcon,
  SquareSplitHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import {
  KEYS,
  NodeApi,
  type TElement,
  type TTableCellElement,
  type TTableElement,
  type TTableRowElement,
  type SlateEditor,
} from 'platejs';
import {
  type PlateElementProps,
  PlateElement,
  useComposedRef,
  useEditorPlugin,
  useEditorRef,
  useEditorSelector,
  useElement,
  useFocusedLast,
  usePluginOption,
  useReadOnly,
  useRemoveNodeButton,
  useSelected,
  withHOC,
} from 'platejs/react';
import { useElementSelector } from 'platejs/react';
import { WidthDefaultIcon, WidthFullIcon, WidthLayoutIcon } from '@plone/icons';

import {
  BLOCK_WIDTH_KEY,
  BlockWidthPlugin,
  getBlockWidthConfig,
} from '../editor/plugins/block-width-plugin';
import { useTranslation } from '../editor/plugins/i18n';
import {
  isCentered,
  TABLE_ALIGN_CENTER,
  TABLE_ALIGN_KEY,
} from '../editor/plugins/table/table-align';
import {
  CALC_KEY,
  CALC_KINDS,
  calcOf,
  FOOTER_KEY,
  isFooterRow,
  type CalcKind,
} from '../editor/plugins/table/table-calc';
import {
  cellWidthStyle,
  CUSTOM_WIDTH_CLASS,
  customWidthOf,
  deletedColumnChange,
  formatPx,
  frameWidthOf,
  hasColumnWidths,
  insertedColSizes,
  scaledTableMinWidth,
  seedColSizes,
  stepColSizes,
  stepWidth,
  sumOf,
  TABLE_WIDTH_KEY,
  TABLE_WIDTH_VAR,
  TOP_LEVEL_CLASS,
  type WidthChange,
} from '../editor/plugins/table/table-custom-width';
import {
  hasMergedCells,
  isHeaderRow,
  moveColumn,
  moveRow,
} from '../editor/plugins/table/table-moves';
import {
  RowResizingProvider,
  useRowResizing,
} from '../editor/plugins/table/table-row-resizing';
import {
  ColumnInsertLeftIcon,
  ColumnInsertRightIcon,
  ColumnRemoveIcon,
  RowInsertBottomIcon,
  RowInsertTopIcon,
  RowRemoveIcon,
  WidthMediumIcon,
} from '../editor/plugins/table/table-toolbar-icons';
import {
  ColumnBorderGrip,
  measureBlock,
  measureColumnWidths,
  measureStepWidths,
  TableEdgeHandles,
  TableWidthDragContext,
  useTableWidthDrag,
} from '../editor/plugins/table/table-width-drag';
import {
  allowedTableWidths,
  type TableWidth,
} from '../editor/plugins/table/table-width-plugin';
import {
  useColumnDragAndDrop,
  useRowDragAndDrop,
} from '../editor/plugins/table/use-table-drag-and-drop';
import { useHostInsets } from '../editor/plate-host-context';
import { Button } from './button';
import { BlockInnerContainer } from './block-inner-container';
import { cellBorderAttributes } from './table-node-static';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { Popover, PopoverContent } from './popover';
import { cn } from '../../lib/utils';

import { blockSelectionVariants } from './block-selection';
import {
  ColorDropdownMenuItems,
  DEFAULT_COLORS,
} from './font-color-toolbar-button';
import { ResizeHandle } from './resize-handle';
import {
  BorderAllIcon,
  BorderBottomIcon,
  BorderLeftIcon,
  BorderNoneIcon,
  BorderRightIcon,
  BorderTopIcon,
} from './table-icons';
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarMenuGroup,
} from './toolbar';

/** The width steps of a table and their texts, narrowest first. */
const TABLE_WIDTHS = [
  {
    value: 'default',
    icon: WidthDefaultIcon,
    key: 'plate.table.widths.default',
    defaultValue: 'Text width',
  },
  {
    value: 'medium',
    icon: WidthMediumIcon,
    key: 'plate.table.widths.medium',
    defaultValue: 'Medium',
  },
  {
    value: 'layout',
    icon: WidthLayoutIcon,
    key: 'plate.table.widths.layout',
    defaultValue: 'Wide',
  },
  {
    value: 'full',
    icon: WidthFullIcon,
    key: 'plate.table.widths.full',
    defaultValue: 'Full width',
  },
] as const;

const CALC_TEXTS: Record<CalcKind, string> = {
  sum: 'Sum',
  average: 'Average',
  min: 'Minimum',
  max: 'Maximum',
  count: 'Count',
};

/** The width steps the block width config allows for `table`. */
const stepsOf = (editor: SlateEditor, table: TElement) =>
  allowedTableWidths(getBlockWidthConfig(editor, table).widths);

type BlockWidthTransforms = {
  blockWidth: { setWidth: (value: string, options?: object) => void };
};

// The table's width step. `mode: 'highest'` makes the block width plugin's
// `setNodes` match the table, not the paragraphs in its cells.
const setTableStep = (editor: SlateEditor, path: number[], value: string) => {
  (
    editor.getTransforms(BlockWidthPlugin) as unknown as BlockWidthTransforms
  ).blockWidth.setWidth(value, { at: path, mode: 'highest' });
};

// A step for a table that may have a custom width: the custom width goes, the
// step is set. Part of the caller's change (call it
// inside `withoutNormalizing`, one undo step).
const setTableStepWithoutCustomWidth = (
  editor: SlateEditor,
  table: TTableElement,
  path: number[],
  value: string,
) => {
  if (TABLE_WIDTH_KEY in table) {
    editor.tf.unsetNodes(TABLE_WIDTH_KEY, { at: path });
  }
  setTableStep(editor, path, value);
};

// Stores what a drag of a width handle ended with, as one change (one undo
// step): the column widths, and the step it ended on (the custom width goes)
// or the custom width (see `dragResult`); a border drag that kept the table's
// width leaves the width as it is.
const storeWidthChange = (
  editor: SlateEditor,
  table: TTableElement,
  change: WidthChange,
) => {
  const path = editor.api.findPath(table);
  if (!path) return;
  editor.tf.withoutNormalizing(() => {
    editor.tf.setNodes({ colSizes: change.colSizes }, { at: path });
    if (change.step) {
      setTableStepWithoutCustomWidth(editor, table, path, change.step);
    } else if (change.tableWidth) {
      editor.tf.setNodes(
        { [TABLE_WIDTH_KEY]: change.tableWidth },
        { at: path },
      );
    }
  });
};

export const TableElement = withHOC(
  TableProvider,
  function TableElement({
    children,
    ...props
  }: PlateElementProps<TTableElement>) {
    const readOnly = useReadOnly();
    const isSelectionAreaVisible = usePluginOption(
      BlockSelectionPlugin,
      'isSelectionAreaVisible',
    );
    const hasControls = !readOnly && !isSelectionAreaVisible;
    const isSelectingCell = usePluginOption(TablePlugin, 'isSelectingCell');
    const { marginLeft, props: tableProps } = useTableElement();

    const isSelectingTable = useBlockSelected(props.element.id as string);

    // The width handles, on top-level tables only (a table in another block
    // fills it): borders between columns, the last column's edge and the
    // table's handle (see `table-width-drag.tsx`). While dragging, the width
    // is previewed on the block (inline `--block-table-width` and the custom
    // width class, the same CSS as a stored width), the columns through
    // Plate's column size overrides; the node is written once, when the drag
    // ends.
    const { t } = useTranslation();
    const editor = useEditorRef();
    const blockRef = React.useRef<HTMLDivElement>(null);
    // No handles where the content area is narrower than the text column
    // (a small window, or the editor's sidebar and navigation tree taking
    // the room): every step and custom width is the content area there,
    // nothing can be resized.
    const topLevel = props.path.length === 1;
    const hasWidthHandles = hasControls && topLevel;
    const [narrow, setNarrow] = React.useState(false);
    React.useEffect(() => {
      const block = blockRef.current;
      if (!hasWidthHandles || !block) return;
      const update = () => {
        const { text, content } = measureBlock(block);
        setNarrow(content < text - 0.5);
      };
      update();
      const observer = new ResizeObserver(update);
      observer.observe(block);
      return () => observer.disconnect();
    }, [hasWidthHandles]);
    const resizable = hasWidthHandles && !narrow;
    const stepName = React.useCallback(
      (step: TableWidth) => {
        const item = TABLE_WIDTHS.find(({ value }) => value === step);
        return item ? t(item.key, { defaultValue: item.defaultValue }) : step;
      },
      [t],
    );
    const onCommit = React.useCallback(
      (change: WidthChange) => storeWidthChange(editor, props.element, change),
      [editor, props.element],
    );
    const { api: dragApi, preview } = useTableWidthDrag({
      blockRef,
      element: props.element,
      enabled: resizable,
      steps: stepsOf(editor, props.element),
      stepName,
      onCommit,
    });
    // A top-level table on a step (not while its width is dragged, the
    // preview is a custom width): the cells take their share of its width
    // (`TableCellElement`), the table keeps each column at the minimum width.
    const scaledMinWidth =
      topLevel && customWidthOf(props.element) === null && !dragApi.active
        ? scaledTableMinWidth(
            props.element.colSizes as number[] | undefined,
            getTableColumnCount(props.element),
          )
        : 0;

    const content = (
      <PlateElement
        {...props}
        ref={useComposedRef(props.ref, blockRef)}
        className={cn(
          topLevel && TOP_LEVEL_CLASS,
          preview && CUSTOM_WIDTH_CLASS,
          // The editor's margin for the handles of the right edge
          !readOnly && 'block-table--editing',
          // A centered table's frame keeps its left edge while dragged
          preview?.pinnedLeft != null && 'block-table--drag-pinned',
        )}
        style={
          preview
            ? ({
                [TABLE_WIDTH_VAR]: `${preview.width}px`,
                ...(preview.pinnedLeft != null
                  ? { '--block-table-drag-left': `${preview.pinnedLeft}px` }
                  : {}),
              } as React.CSSProperties)
            : undefined
        }
      >
        <BlockInnerContainer
          // Positions the width handles
          className={resizable ? 'relative' : undefined}
        >
          <div
            className={cn(
              'block-table__scroll',
              // A gutter of 24px left of the table for the row grips: the
              // container reaches into the space left of the text column and
              // gives it back as padding, on top of the left area of a wide
              // table (`--block-table-pad`), so the table still starts at the
              // text column and the grips aren't clipped. 12px on top for the
              // column grips.
              hasControls &&
                `
                  -ml-6 pt-[12px] pl-[calc(--spacing(6)+var(--block-table-pad,0px))]
                  *:data-[slot=block-selection]:left-6
                `,
            )}
            style={
              !hasControls && marginLeft
                ? { paddingLeft: marginLeft }
                : undefined
            }
          >
            <div className="block-table__wrapper">
              <table
                className={cn(
                  'block-table__table',
                  isSelectingCell && 'selection:bg-transparent',
                )}
                {...tableProps}
                // The columns of a table on a step are shares of its width:
                // no narrower than keeps each at the minimum.
                style={
                  scaledMinWidth ? { minWidth: scaledMinWidth } : undefined
                }
              >
                <tbody>{children}</tbody>
              </table>

              {isSelectingTable && (
                <div
                  className={blockSelectionVariants()}
                  contentEditable={false}
                />
              )}
            </div>
          </div>
          {resizable && (
            <TableEdgeHandles
              api={dragApi}
              preview={preview}
              columns={getTableColumnCount(props.element)}
            />
          )}
        </BlockInnerContainer>
      </PlateElement>
    );

    if (readOnly) {
      return content;
    }

    return (
      // The column borders in the cells start drags too.
      <TableWidthDragContext.Provider value={resizable ? dragApi : null}>
        <TableFloatingToolbar>{content}</TableFloatingToolbar>
      </TableWidthDragContext.Provider>
    );
  },
);

function TableFloatingToolbar({
  children,
  ...props
}: React.ComponentProps<typeof PopoverContent>) {
  const { editor, tf } = useEditorPlugin(TablePlugin);
  const { t, i18n } = useTranslation();
  const selected = useSelected();
  const element = useElement<TTableElement>();
  const { props: buttonProps } = useRemoveNodeButton({ element });
  const collapsedInside = useEditorSelector(
    (editor) => selected && editor.api.isCollapsed(),
    [selected],
  );
  const isFocusedLast = useFocusedLast();

  const { canMerge, canSplit } = useTableMergeState();

  // Where the caret is, for the move buttons and the calculation menu.
  const position = useEditorSelector(
    (editor) => {
      const entries = getTableEntries(editor);
      if (!entries) return null;
      const table = entries.table[0] as TElement;
      return {
        tablePath: (entries.table[1] as number[]).join('.'),
        row: (entries.row[1] as number[]).at(-1) as number,
        col: (entries.cell[1] as number[]).at(-1) as number,
        rows: table.children.length,
        cols: (table.children[0] as TElement | undefined)?.children.length ?? 0,
        header: isHeaderRow(table.children[0] as TElement | undefined),
        merged: hasMergedCells(table),
        footer: isFooterRow(table.children.at(-1) as TElement | undefined),
        inFooter:
          isFooterRow(table.children.at(-1) as TElement | undefined) &&
          (entries.row[1] as number[]).at(-1) === table.children.length - 1,
        calc: calcOf(entries.cell[0] as TElement),
      };
    },
    [],
    { equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  const firstBodyRow = position?.header ? 1 : 0;
  // The footer row stays last.
  const lastBodyRow = position
    ? position.rows - 1 - (position.footer ? 1 : 0)
    : 0;
  const canMoveRowUp =
    !!position && !position.inFooter && position.row > firstBodyRow;
  const canMoveRowDown =
    !!position && position.row >= firstBodyRow && position.row < lastBodyRow;
  const canMoveColumnLeft = !!position && !position.merged && position.col > 0;
  const canMoveColumnRight =
    !!position && !position.merged && position.col < position.cols - 1;
  const tablePathOf = () =>
    position ? position.tablePath.split('.').map(Number) : [];

  // The first row is a header row when all of its cells are `th` cells.
  // `element` is the table this toolbar belongs to.
  const firstRow = element.children[0] as TTableRowElement | undefined;
  const hasHeaderRow =
    !!firstRow &&
    firstRow.children.every(
      (cell) => (cell as TElement).type === editor.getType(KEYS.th),
    );
  const toggleHeaderRow = () => {
    const tablePath = editor.api.findPath(element);
    if (!tablePath || !firstRow) return;
    const type = editor.getType(hasHeaderRow ? KEYS.td : KEYS.th);
    editor.tf.withoutNormalizing(() => {
      firstRow.children.forEach((_cell, index) => {
        editor.tf.setNodes({ type }, { at: [...tablePath, 0, index] });
      });
    });
  };

  // The footer row toggle works like the total row of a spreadsheet: on adds
  // an empty footer row (`footer: true`) at the bottom, off removes it. The
  // calculation menu marks the footer cell the caret is in (`calc`), and
  // `TableCalcPlugin` writes the result into it.
  const rowCount = element.children.length;
  const lastRow = element.children[rowCount - 1] as
    TTableRowElement | undefined;
  const hasFooterRow = isFooterRow(lastRow as TElement | undefined);
  const toggleFooterRow = () => {
    const tablePath = editor.api.findPath(element);
    if (!tablePath || !lastRow) return;
    if (hasFooterRow) {
      editor.tf.removeNodes({ at: [...tablePath, rowCount - 1] });
      return;
    }
    const cells = lastRow.children.map(() => ({
      type: editor.getType(KEYS.td),
      children: [{ type: editor.getType(KEYS.p), children: [{ text: '' }] }],
    }));
    editor.tf.insertNodes(
      { type: editor.getType(KEYS.tr), [FOOTER_KEY]: true, children: cells },
      { at: [...tablePath, rowCount], select: true },
    );
  };
  const setCalc = (kind: CalcKind | null) => {
    const entries = getTableEntries(editor);
    if (!entries) return;
    const at = entries.cell[1];
    if (kind) editor.tf.setNodes({ [CALC_KEY]: kind }, { at });
    else editor.tf.unsetNodes(CALC_KEY, { at });
  };

  // The text toolbar's block width button never shows inside a table (its
  // block is the cell's paragraph), so the width is set here, on the table
  // this toolbar belongs to (see `setTableStep`).
  const steps = stepsOf(editor, element);
  const tableWidth = (element as Record<string, unknown>)[BLOCK_WIDTH_KEY];
  const activeWidth = typeof tableWidth === 'string' ? tableWidth : 'default';
  const activeStep =
    TABLE_WIDTHS.find((step) => step.value === activeWidth) ?? TABLE_WIDTHS[0];
  // With a custom width no step is checked, and the trigger shows a neutral
  // icon and the width in px.
  const customWidth = customWidthOf(element);
  const ActiveWidthIcon = customWidth ? MoveHorizontalIcon : activeStep.icon;
  const widthName = customWidth
    ? formatPx(i18n.language, customWidth)
    : t(activeStep.key, { defaultValue: activeStep.defaultValue });
  // A width only applies to a top-level block. A table inside a column or
  // another block fills its container, so the buttons are shown disabled.
  const nestedTable = editor.api.findPath(element)?.length !== 1;
  // An inserted column gets the width of the column it was inserted next to
  // and the stored widths are fitted to the frame, in the insert's undo step
  // (same tick); Plate stores 0 for it (the 120px minimum), so a table whose
  // widths filled its frame would scroll. See `insertedColSizes`. The frame:
  // the step or custom width of a top-level table, the rendered frame of a
  // nested one. A custom width is the sum of the columns: when their minimums
  // do not fit it, it grows with them.
  const insertColumn = (side: 'before' | 'after') => {
    const tablePath = editor.api.findPath(element);
    const block = editor.api.toDOMNode(element);
    const before = element.colSizes as number[] | undefined;
    const frame = !block
      ? undefined
      : tablePath?.length === 1
        ? frameWidthOf(element, measureStepWidths(block, steps))
        : block
            .querySelector('table')
            ?.closest('.block-inner-container')
            ?.getBoundingClientRect().width;
    // Where Plate inserts the column: at the caret cell's first column, or
    // after its last one (a merged cell spans several).
    const cell = getTableEntries(editor)?.cell[0] as
      TTableCellElement | undefined;
    const index = cell
      ? side === 'before'
        ? getCellIndices(editor, cell).col
        : getCellIndices(editor, cell).col +
          editor.getApi(TablePlugin).table.getColSpan(cell)
      : -1;
    tf.insert.tableColumn(side === 'before' ? { before: true } : undefined);
    if (!tablePath || frame === undefined) return;
    const table = editor.api.node<TTableElement>(tablePath)?.[0];
    const colSizes = insertedColSizes(
      before,
      table?.colSizes as number[] | undefined,
      index,
      side,
      frame,
    );
    if (!colSizes) return;
    const custom = customWidthOf(table);
    editor.tf.setNodes(
      custom !== null && sumOf(colSizes) > custom
        ? { colSizes, [TABLE_WIDTH_KEY]: sumOf(colSizes) }
        : { colSizes },
      { at: tablePath },
    );
  };

  // A custom width is the sum of the columns: after a column delete it is the
  // sum of the columns left (a step when it lands on one, the text width at
  // least), in the delete's undo step (same tick). See `deletedColumnChange`.
  // Plate removes only the column's entry in `colSizes`. A table with a custom
  // width but without a stored width for every column first stores the columns
  // as they are rendered, as a drag does, in the same step (already as
  // displayed: not scaled to the custom width again).
  const deleteColumn = () => {
    const tablePath = editor.api.findPath(element);
    const block = editor.api.toDOMNode(element);
    let before = element.colSizes as number[] | undefined;
    let custom = customWidthOf(element);
    if (!tablePath || tablePath.length !== 1 || !block || custom === null) {
      tf.remove.tableColumn();
      return;
    }
    if (!hasColumnWidths(before, getTableColumnCount(element))) {
      const rendered = measureColumnWidths(block, element);
      if (rendered) {
        editor.tf.setNodes({ colSizes: rendered }, { at: tablePath });
        before = rendered;
        custom = sumOf(rendered);
      }
    }
    tf.remove.tableColumn();
    // The last column takes the table with it.
    const table = editor.api.node<TTableElement>(tablePath)?.[0];
    if (table?.type !== editor.getType(KEYS.table)) return;
    const change = deletedColumnChange(
      before,
      table.colSizes as number[] | undefined,
      measureStepWidths(block, steps),
      custom,
    );
    if (change) storeWidthChange(editor, table, change);
  };

  // A step also removes the custom width, in one undo step, and stored column
  // widths are scaled to the step's width (see `stepColSizes`).
  const setTableWidth = (value: string) => {
    const tablePath = editor.api.findPath(element);
    if (!tablePath) return;
    const block = editor.api.toDOMNode(element);
    const colSizes = block
      ? stepColSizes(
          element.colSizes as number[] | undefined,
          stepWidth(value, measureStepWidths(block, steps)),
        )
      : undefined;
    editor.tf.withoutNormalizing(() => {
      if (colSizes) editor.tf.setNodes({ colSizes }, { at: tablePath });
      setTableStepWithoutCustomWidth(editor, element, tablePath, value);
    });
  };

  // Left-aligned (no property) or centered, see `table-align.ts`.
  const centered = isCentered(element);
  const toggleCentered = () => {
    const tablePath = editor.api.findPath(element);
    if (!tablePath) return;
    if (centered) {
      editor.tf.unsetNodes(TABLE_ALIGN_KEY, { at: tablePath });
    } else {
      editor.tf.setNodes(
        { [TABLE_ALIGN_KEY]: TABLE_ALIGN_CENTER },
        { at: tablePath },
      );
    }
  };

  // Only the table holding the selection opens its toolbar: `canMerge` and
  // `canSplit` are editor-wide.
  const toolbarOpen =
    isFocusedLast && selected && (canMerge || canSplit || collapsedInside);

  // The host's panels that lie over the page would take the clicks of the
  // buttons under them. Radix only avoids the edges of the window, so the
  // panels go in as collision padding. The toolbar is at most as wide as the
  // space that is left, and wraps.
  const hostInsets = useHostInsets(toolbarOpen);

  return (
    <Popover open={toolbarOpen} modal={false}>
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      <PopoverContent
        asChild
        onOpenAutoFocus={(e) => e.preventDefault()}
        contentEditable={false}
        collisionPadding={hostInsets}
        {...props}
      >
        <Toolbar
          className={cn(
            `
              block-table__toolbar flex w-auto max-w-(--radix-popover-content-available-width)
              flex-row flex-wrap rounded-md border bg-popover p-1 shadow-md
              print:hidden
            `,
            // A pressed toggle differs from a hovered button, so a click shows
            // its effect while the pointer is still on it.
            `
              [&_[role=radio][aria-checked=true]]:bg-brand/15
              [&_[role=radio][aria-checked=true]]:text-brand
              [&_[role=radio][aria-checked=true]:hover]:bg-brand/25
            `,
          )}
          contentEditable={false}
        >
          <ToolbarGroup>
            <ColorDropdownMenu
              tooltip={t('plate.table.backgroundColor', {
                defaultValue: 'Background color',
              })}
            >
              <PaintBucketIcon />
            </ColorDropdownMenu>
            {canMerge && (
              <ToolbarButton
                onClick={() => tf.table.merge()}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.mergeCells', {
                  defaultValue: 'Merge cells',
                })}
              >
                <CombineIcon />
              </ToolbarButton>
            )}
            {canSplit && (
              <ToolbarButton
                onClick={() => tf.table.split()}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.splitCell', {
                  defaultValue: 'Split cell',
                })}
              >
                <SquareSplitHorizontalIcon />
              </ToolbarButton>
            )}

            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <ToolbarButton
                  tooltip={t('plate.table.cellBorders', {
                    defaultValue: 'Cell borders',
                  })}
                >
                  <Grid2X2Icon />
                </ToolbarButton>
              </DropdownMenuTrigger>

              <DropdownMenuPortal>
                <TableBordersDropdownMenuContent />
              </DropdownMenuPortal>
            </DropdownMenu>

            <ToolbarButton
              pressed={hasHeaderRow}
              onClick={toggleHeaderRow}
              onMouseDown={(e) => e.preventDefault()}
              tooltip={t('plate.table.headerRow', {
                defaultValue: 'Header row',
              })}
            >
              <PanelTopIcon />
            </ToolbarButton>
            <ToolbarButton
              pressed={hasFooterRow}
              onClick={toggleFooterRow}
              onMouseDown={(e) => e.preventDefault()}
              tooltip={t('plate.table.footerRow', {
                defaultValue: 'Footer row',
              })}
            >
              <PanelBottomIcon />
            </ToolbarButton>
            {position?.inFooter && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <ToolbarButton
                    pressed={position.calc !== null}
                    tooltip={t('plate.table.calculation', {
                      defaultValue: 'Calculation',
                    })}
                  >
                    <SigmaIcon />
                  </ToolbarButton>
                </DropdownMenuTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuContent
                    className="min-w-[180px]"
                    onCloseAutoFocus={(e) => {
                      e.preventDefault();
                      editor.tf.focus();
                    }}
                    align="start"
                    side="right"
                    sideOffset={0}
                  >
                    <DropdownMenuRadioGroup
                      value={position.calc ?? 'none'}
                      onValueChange={(value) =>
                        setCalc(value === 'none' ? null : (value as CalcKind))
                      }
                    >
                      <DropdownMenuRadioItem value="none">
                        {t('plate.table.calculations.none', {
                          defaultValue: 'None',
                        })}
                      </DropdownMenuRadioItem>
                      {CALC_KINDS.map((kind) => (
                        <DropdownMenuRadioItem key={kind} value={kind}>
                          {t(`plate.table.calculations.${kind}`, {
                            defaultValue: CALC_TEXTS[kind],
                          })}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenuPortal>
              </DropdownMenu>
            )}

            {collapsedInside && (
              <ToolbarGroup>
                <ToolbarButton
                  tooltip={t('plate.table.deleteTable', {
                    defaultValue: 'Delete table',
                  })}
                  {...buttonProps}
                >
                  <Trash2Icon className="block-table__delete-icon text-destructive" />
                </ToolbarButton>
              </ToolbarGroup>
            )}
          </ToolbarGroup>

          {collapsedInside && (
            <ToolbarGroup>
              <ToolbarButton
                onClick={() => {
                  // Always a body row: Plate would copy the header type of the
                  // row above.
                  tf.insert.tableRow({ before: true, header: false });
                }}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.insertRowBefore', {
                  defaultValue: 'Insert row before',
                })}
              >
                <RowInsertTopIcon />
              </ToolbarButton>
              <ToolbarButton
                onClick={() => {
                  tf.insert.tableRow({ header: false });
                }}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.insertRowAfter', {
                  defaultValue: 'Insert row after',
                })}
              >
                <RowInsertBottomIcon />
              </ToolbarButton>
              <ToolbarButton
                disabled={!canMoveRowUp}
                onClick={() =>
                  position &&
                  moveRow(editor, tablePathOf(), position.row, position.row - 1)
                }
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.moveRowUp', {
                  defaultValue: 'Move row up',
                })}
              >
                <MoveUp />
              </ToolbarButton>
              <ToolbarButton
                disabled={!canMoveRowDown}
                onClick={() =>
                  position &&
                  moveRow(editor, tablePathOf(), position.row, position.row + 1)
                }
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.moveRowDown', {
                  defaultValue: 'Move row down',
                })}
              >
                <MoveDown />
              </ToolbarButton>
              <ToolbarButton
                onClick={() => {
                  tf.remove.tableRow();
                }}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.deleteRow', {
                  defaultValue: 'Delete row',
                })}
              >
                <RowRemoveIcon className="block-table__delete-icon text-destructive" />
              </ToolbarButton>
            </ToolbarGroup>
          )}

          {collapsedInside && (
            <ToolbarGroup>
              <ToolbarButton
                onClick={() => insertColumn('before')}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.insertColumnBefore', {
                  defaultValue: 'Insert column before',
                })}
              >
                <ColumnInsertLeftIcon />
              </ToolbarButton>
              <ToolbarButton
                onClick={() => insertColumn('after')}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.insertColumnAfter', {
                  defaultValue: 'Insert column after',
                })}
              >
                <ColumnInsertRightIcon />
              </ToolbarButton>
              <ToolbarButton
                disabled={!canMoveColumnLeft}
                onClick={() =>
                  position &&
                  moveColumn(
                    editor,
                    tablePathOf(),
                    position.col,
                    position.col - 1,
                  )
                }
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.moveColumnLeft', {
                  defaultValue: 'Move column left',
                })}
              >
                <MoveLeft />
              </ToolbarButton>
              <ToolbarButton
                disabled={!canMoveColumnRight}
                onClick={() =>
                  position &&
                  moveColumn(
                    editor,
                    tablePathOf(),
                    position.col,
                    position.col + 1,
                  )
                }
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.moveColumnRight', {
                  defaultValue: 'Move column right',
                })}
              >
                <MoveRight />
              </ToolbarButton>
              <ToolbarButton
                onClick={deleteColumn}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.deleteColumn', {
                  defaultValue: 'Delete column',
                })}
              >
                <ColumnRemoveIcon className="block-table__delete-icon text-destructive" />
              </ToolbarButton>
            </ToolbarGroup>
          )}

          {/* The trigger shows the icon of the current step; its tooltip, which
              is also its accessible name, says which ("Width: Medium"). It is
              disabled for a nested table; disabled buttons take no pointer
              events, so the reason is the native tooltip of the span around
              it. */}
          <ToolbarGroup>
            <span
              title={
                nestedTable
                  ? t('plate.table.widthNested', {
                      defaultValue:
                        'The table takes the width of the surrounding block',
                    })
                  : undefined
              }
            >
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <ToolbarButton
                    isDropdown
                    disabled={nestedTable}
                    tooltip={`${t('plate.table.width', { defaultValue: 'Width' })}: ${widthName}`}
                  >
                    <ActiveWidthIcon className="size-4" />
                  </ToolbarButton>
                </DropdownMenuTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuContent
                    className="min-w-[180px]"
                    onCloseAutoFocus={(e) => {
                      e.preventDefault();
                      editor.tf.focus();
                    }}
                    align="end"
                    side="bottom"
                    sideOffset={4}
                    collisionPadding={hostInsets}
                  >
                    <DropdownMenuRadioGroup
                      // No step is checked for a custom width.
                      value={customWidth ? '' : activeWidth}
                      onValueChange={setTableWidth}
                    >
                      {TABLE_WIDTHS.filter(({ value }) =>
                        steps.includes(value),
                      ).map(({ value, icon: Icon, key, defaultValue }) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                          <Icon className="size-4" />
                          {t(key, { defaultValue })}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenuPortal>
              </DropdownMenu>
            </span>
            <span
              title={
                nestedTable
                  ? t('plate.table.widthNested', {
                      defaultValue:
                        'The table takes the width of the surrounding block',
                    })
                  : undefined
              }
            >
              <ToolbarButton
                pressed={centered}
                disabled={nestedTable}
                onClick={toggleCentered}
                onMouseDown={(e) => e.preventDefault()}
                tooltip={t('plate.table.centerTable', {
                  defaultValue: 'Center table',
                })}
              >
                <AlignHorizontalJustifyCenterIcon />
              </ToolbarButton>
            </span>
          </ToolbarGroup>
        </Toolbar>
      </PopoverContent>
    </Popover>
  );
}

function TableBordersDropdownMenuContent(
  props: React.ComponentProps<typeof DropdownMenuPrimitive.Content>,
) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const {
    getOnSelectTableBorder,
    hasBottomBorder,
    hasLeftBorder,
    hasNoBorders,
    hasOuterBorders,
    hasRightBorder,
    hasTopBorder,
  } = useTableBordersDropdownMenuContentState();

  return (
    <DropdownMenuContent
      className="min-w-[220px]"
      onCloseAutoFocus={(e) => {
        e.preventDefault();
        editor.tf.focus();
      }}
      align="start"
      side="right"
      sideOffset={0}
      {...props}
    >
      <DropdownMenuGroup>
        <DropdownMenuCheckboxItem
          checked={hasTopBorder}
          onCheckedChange={getOnSelectTableBorder('top')}
        >
          <BorderTopIcon />
          <div>
            {t('plate.table.borders.top', { defaultValue: 'Top Border' })}
          </div>
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={hasRightBorder}
          onCheckedChange={getOnSelectTableBorder('right')}
        >
          <BorderRightIcon />
          <div>
            {t('plate.table.borders.right', { defaultValue: 'Right Border' })}
          </div>
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={hasBottomBorder}
          onCheckedChange={getOnSelectTableBorder('bottom')}
        >
          <BorderBottomIcon />
          <div>
            {t('plate.table.borders.bottom', { defaultValue: 'Bottom Border' })}
          </div>
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={hasLeftBorder}
          onCheckedChange={getOnSelectTableBorder('left')}
        >
          <BorderLeftIcon />
          <div>
            {t('plate.table.borders.left', { defaultValue: 'Left Border' })}
          </div>
        </DropdownMenuCheckboxItem>
      </DropdownMenuGroup>

      <DropdownMenuGroup>
        <DropdownMenuCheckboxItem
          checked={hasNoBorders}
          onCheckedChange={getOnSelectTableBorder('none')}
        >
          <BorderNoneIcon />
          <div>
            {t('plate.table.borders.none', { defaultValue: 'No Border' })}
          </div>
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={hasOuterBorders}
          onCheckedChange={getOnSelectTableBorder('outer')}
        >
          <BorderAllIcon />
          <div>
            {t('plate.table.borders.outside', {
              defaultValue: 'Outside Borders',
            })}
          </div>
        </DropdownMenuCheckboxItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  );
}

function ColorDropdownMenu({
  children,
  tooltip,
}: {
  children: React.ReactNode;
  tooltip: string;
}) {
  const [open, setOpen] = React.useState(false);

  const { t } = useTranslation();
  const editor = useEditorRef();
  const selectedCells = usePluginOption(TablePlugin, 'selectedCells');

  const onUpdateColor = React.useCallback(
    (color: string) => {
      setOpen(false);
      setCellBackground(editor, { color, selectedCells: selectedCells ?? [] });
    },
    [selectedCells, editor],
  );

  const onClearColor = React.useCallback(() => {
    setOpen(false);
    setCellBackground(editor, {
      color: null,
      selectedCells: selectedCells ?? [],
    });
  }, [selectedCells, editor]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <ToolbarButton tooltip={tooltip}>{children}</ToolbarButton>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start">
        <ToolbarMenuGroup
          label={t('plate.table.colors', { defaultValue: 'Colors' })}
        >
          <ColorDropdownMenuItems
            className="px-2"
            colors={DEFAULT_COLORS}
            updateColor={onUpdateColor}
          />
        </ToolbarMenuGroup>
        <DropdownMenuGroup>
          <DropdownMenuItem className="p-2" onClick={onClearColor}>
            <EraserIcon />
            <span>
              {t('plate.table.clearColor', { defaultValue: 'Clear' })}
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TableRowElement(props: PlateElementProps<TTableRowElement>) {
  const { element } = props;
  const readOnly = useReadOnly();
  const selected = useSelected();
  const editor = useEditorRef();
  const isSelectionAreaVisible = usePluginOption(
    BlockSelectionPlugin,
    'isSelectionAreaVisible',
  );
  const hasControls = !readOnly && !isSelectionAreaVisible;

  const rowRef = React.useRef<HTMLTableRowElement>(null);
  const { dragProps, dropProps, isDragging, dropLine } = useRowDragAndDrop(
    editor,
    element,
    rowRef,
  );
  const [resizing, reportResizing] = useRowResizing();

  return (
    <PlateElement
      {...props}
      ref={useComposedRef(props.ref, rowRef)}
      as="tr"
      className={cn(
        'group/row',
        isDragging && 'opacity-50',
        isFooterRow(element) && 'block-table__footer',
      )}
      attributes={{
        ...props.attributes,
        ...dropProps,
        'data-selected': selected ? 'true' : undefined,
      }}
    >
      {/* The cell of the row grip is a column of width 0, and the grip and the
          drop line sit left of it, in the scroll container's gutter: a column
          with a width would be stretched with the others by the fixed table
          layout, and the table's content would start right of the text. */}
      {hasControls && (
        <td
          className="block-table__gutter w-0 max-w-0 min-w-0 p-0 select-none"
          contentEditable={false}
        >
          {/* The header row stays on top and the footer row last. */}
          {!isHeaderRow(element) && !isFooterRow(element) && (
            <RowDragHandle dragProps={dragProps} resizing={resizing} />
          )}
          <RowDropLine position={dropLine} />
        </td>
      )}

      <RowResizingProvider report={reportResizing} resizing={resizing}>
        {props.children}
      </RowResizingProvider>
    </PlateElement>
  );
}

function RowDragHandle({
  dragProps,
  resizing,
}: {
  dragProps: Record<string, unknown>;
  /** A resize handle in the row is being dragged: hovering shows no grip. */
  resizing: boolean;
}) {
  const { t } = useTranslation();

  return (
    <Button
      {...dragProps}
      type="button"
      variant="outline"
      aria-label={t('plate.table.dragRow', {
        defaultValue: 'Drag to move the row',
      })}
      className={cn(
        `
          block-table__row-grip absolute top-1/2 -left-5 z-51 h-6 w-4 -translate-y-1/2 p-0
          focus-visible:ring-0 focus-visible:ring-offset-0
          has-[>svg]:px-0
        `,
        `
          cursor-grab
          active:cursor-grabbing
        `,
        `
          opacity-0 transition-opacity duration-100
          focus-visible:opacity-100
        `,
        !resizing && 'group-hover/row:opacity-100',
      )}
    >
      <GripVertical className="text-muted-foreground" />
    </Button>
  );
}

/** On the top edge of the first row's cells. */
function ColumnDragHandle({
  dragProps,
}: {
  dragProps: Record<string, unknown>;
}) {
  const { t } = useTranslation();

  return (
    <Button
      {...dragProps}
      type="button"
      variant="outline"
      aria-label={t('plate.table.dragColumn', {
        defaultValue: 'Drag to move the column',
      })}
      className={cn(
        `
          block-table__column-grip absolute -top-[12px] left-1/2 z-40 h-[12px] w-[29px]
          -translate-x-1/2 p-0
          focus-visible:ring-0 focus-visible:ring-offset-0
          has-[>svg]:px-0
        `,
        `
          cursor-grab
          active:cursor-grabbing
        `,
        `
          opacity-0 transition-opacity duration-100
          group-hover/cell:opacity-100
          focus-visible:opacity-100
        `,
      )}
    >
      <GripHorizontal className="size-[16px] text-muted-foreground" />
    </Button>
  );
}

/**
 * The drop position of a column: the left or right edge of the target cell. In
 * the last column it ends at the table's edge, not past it, which would add a
 * horizontal scrollbar.
 */
function ColumnDropLine({
  last,
  position,
}: {
  last: boolean;
  position: 'before' | 'after' | null;
}) {
  if (!position) return null;

  return (
    <div
      className={cn(
        'block-table__column-drop-line absolute top-0 z-40 h-full w-[2px] bg-brand/50',
        position === 'before' ? '-left-px' : last ? 'right-0' : '-right-px',
      )}
    />
  );
}

/** The drop position of a row, in the gutter. */
function RowDropLine({ position }: { position: 'before' | 'after' | null }) {
  if (!position) return null;

  return (
    <div
      className={cn(
        'block-table__row-drop-line absolute -left-4 z-50 h-0.5 w-4 bg-brand/50',
        position === 'before' ? '-top-px' : '-bottom-px',
      )}
    />
  );
}

// Before a column border of a nested table is dragged (top-level tables have
// the width handles of `table-width-drag.tsx`), every column gets its rendered
// width as its stored width, when the stored ones do not render as they are
// (see `seedColSizes`): otherwise the fixed layout stretches the dragged
// column and its border jumps away from the pointer. The widths are read from
// a row without merged cells. Returns whether anything was written.
const seedRenderedColSizes = (
  editor: SlateEditor,
  cell: HTMLElement | null,
  element: TElement,
) => {
  const table = cell?.closest('table');
  const path = editor.api.findPath(element);
  if (!table || !path) return false;
  const entry = editor.api.above<TTableElement>({
    at: path,
    match: { type: editor.getType(KEYS.table) },
  });
  if (!entry) return false;
  const [node, tablePath] = entry;
  const columns = getTableColumnCount(node);
  let rendered: number[] | null = null;
  for (const row of Array.from(table.rows)) {
    // The gutter cell of the row grip is not a column.
    const cells = Array.from(row.cells).filter(
      (item) => item.getAttribute('contenteditable') !== 'false',
    );
    if (cells.length === columns && cells.every((item) => item.colSpan === 1)) {
      rendered = cells.map((item) => item.getBoundingClientRect().width);
      break;
    }
  }
  if (!rendered) return false;
  const colSizes = seedColSizes(
    node.colSizes as number[] | undefined,
    rendered,
  );
  if (!colSizes) return false;
  editor.tf.setNodes({ colSizes }, { at: tablePath });
  return true;
};

// A stable empty value for the selector below.
const NO_COL_SIZES: number[] = [];

export function TableCellElement({
  isHeader,
  ...props
}: PlateElementProps<TTableCellElement> & {
  isHeader?: boolean;
}) {
  const { api } = useEditorPlugin(TablePlugin);
  const readOnly = useReadOnly();
  const element = props.element;

  const tableId = useElementSelector(([node]) => node.id as string, [], {
    key: KEYS.table,
  });
  const rowId = useElementSelector(([node]) => node.id as string, [], {
    key: KEYS.tr,
  });
  const isSelectingTable = useBlockSelected(tableId);
  const isSelectingRow = useBlockSelected(rowId) || isSelectingTable;
  const isSelectionAreaVisible = usePluginOption(
    BlockSelectionPlugin,
    'isSelectionAreaVisible',
  );

  const { borders, colIndex, colSpan, minHeight, rowIndex, selected, width } =
    useTableCellElement();

  // In a table with width handles (top-level, the content area not narrower
  // than the text column) the borders between columns are its column border
  // grips, and the right edge belongs to its double edge (the last column's
  // edge and the table's handle, on the frame): the last column has no grip
  // there. A table without them keeps Plate's column resize handles.
  const widthDrag = React.useContext(TableWidthDragContext);
  const tableColumns = useElementSelector(
    ([node]) => getTableColumnCount(node as TTableElement),
    [],
    { key: KEYS.table },
  );
  // The stored column widths of a top-level table on a step (no custom width)
  // when no width is being dragged: the cells take their share of the table's
  // width (see `scaledCellWidth`); null otherwise.
  const stepColSizes = useElementSelector(
    ([node, path]) =>
      path.length === 1 && customWidthOf(node) === null
        ? (((node as TTableElement).colSizes as number[] | undefined) ??
          NO_COL_SIZES)
        : null,
    [],
    { key: KEYS.table },
  );
  const scaledColSizes = widthDrag?.active ? null : stepColSizes;
  // `colIndex` is the cell's last column (Plate's `endingColIndex`).
  const inLastColumn = colIndex >= tableColumns - 1;

  // No handle on the left edge, which would set a table indent.
  const { bottomProps, rightProps } = useTableCellElementResizable({
    colIndex,
    colSpan,
    rowIndex,
  });

  const editor = useEditorRef();
  const cellRef = React.useRef<HTMLTableCellElement>(null);

  // Plate's column resize handles (nested tables) seed the stored column
  // widths from the rendered ones on the first move of a drag
  // (`seedRenderedColSizes`); that move only seeds, the next ones resize from
  // the seeded widths. Plate's write at the end of the drag joins the seed's
  // undo step, so a drag is still one undo step. A click on the border without
  // a move writes nothing (Plate stores the column's width on any mouseup).
  // The handle's options are stable (refs for what changes), so Plate's
  // handle does not re-add its window listeners on every render.
  const drag = React.useRef({ moved: false, seeded: false });
  const plateOnResize = React.useRef(rightProps.options?.onResize);
  plateOnResize.current = rightProps.options?.onResize;
  const elementRef = React.useRef(element);
  elementRef.current = element;
  type ResizeEvent = Parameters<
    NonNullable<NonNullable<typeof rightProps.options>['onResize']>
  >[0];
  const startColumnDrag = React.useCallback(() => {
    drag.current = { moved: false, seeded: false };
  }, []);
  const onColumnResize = React.useCallback(
    (event: ResizeEvent) => {
      const current = drag.current;
      const resize = (e: ResizeEvent) => plateOnResize.current?.(e);
      if (!event.finished) {
        if (!current.moved && event.delta !== 0) {
          current.moved = true;
          current.seeded = seedRenderedColSizes(
            editor,
            cellRef.current,
            elementRef.current,
          );
          // Plate reads the stored widths after the next render.
          if (current.seeded) return;
        }
        if (current.moved) resize(event);
        return;
      }
      drag.current = { moved: false, seeded: false };
      if (!current.moved) return;
      if (current.seeded) {
        editor.tf.withMerging(() => resize(event));
      } else {
        resize(event);
      }
    },
    [editor],
  );
  // Everything Plate passes is kept (`direction`, and `initialSize`, the
  // stored width of a merged cell's last column: without it the handle
  // started from the whole span's width); Plate memoizes its options.
  const plateRightOptions = rightProps.options;
  const rightHandleOptions = React.useMemo(
    () => ({
      ...plateRightOptions,
      onMouseDown: startColumnDrag,
      onTouchStart: startColumnDrag,
      onResize: onColumnResize,
    }),
    [plateRightOptions, startColumnDrag, onColumnResize],
  );
  const tableMerged = useElementSelector(
    ([node]) => hasMergedCells(node as TElement),
    [],
    { key: KEYS.table },
  );
  // Columns are dragged by the cells of the first row; not in a table with
  // merged cells.
  const columnDnd = useColumnDragAndDrop(
    editor,
    element,
    colIndex,
    rowIndex === 0 && !tableMerged && !readOnly,
    cellRef,
  );
  const hasColumnHandle = rowIndex === 0 && !tableMerged && !readOnly;

  // A calculated footer cell is computed, not typed into; mark it, and mark it
  // differently when the calculation has no result.
  const inFooter = useElementSelector(
    ([node]) => isFooterRow(node as TElement),
    [],
    { key: KEYS.tr },
  );
  const calcKind = inFooter && !readOnly ? calcOf(element) : null;
  const calcEmpty = !!calcKind && NodeApi.string(element).trim() === '';

  return (
    <PlateElement
      {...props}
      ref={useComposedRef(props.ref, cellRef)}
      as={isHeader ? 'th' : 'td'}
      className={cn(
        hasColumnHandle && 'group/cell',
        calcKind &&
          `
            block-table__calc
            [--block-table-state-background:var(--block-table-calc-background,color-mix(in_oklab,var(--brand)_12%,transparent))]
          `,
        calcEmpty &&
          `
            block-table__calc-empty
            [--block-table-state-background:var(--block-table-calc-empty-background,color-mix(in_oklab,var(--destructive)_12%,transparent))]
          `,
        // Header cells have always been bold in the editor, but not in the
        // rendered content.
        isHeader && 'font-bold',
        selected && 'before:z-10 before:bg-brand/5',
      )}
      style={
        {
          '--block-table-cell-background': element.background,
          // A top-level table on a step: the cell's share of the table's
          // width (the step), not px that would widen the table; px otherwise,
          // the column width for the fixed table layout. While a width is
          // dragged the preview is a custom width, and px follow the pointer.
          // The same style as in the view. The cell's first column is passed
          // (`colIndex` is its last).
          ...cellWidthStyle(
            scaledColSizes,
            tableColumns,
            colIndex - colSpan + 1,
            colSpan,
            width,
          ),
        } as React.CSSProperties
      }
      attributes={{
        ...props.attributes,
        ...(hasColumnHandle ? columnDnd.dropProps : {}),
        colSpan: api.table.getColSpan(element),
        rowSpan: api.table.getRowSpan(element),
        ...cellBorderAttributes(borders),
      }}
    >
      <div className="block-table__cell-content px-3" style={{ minHeight }}>
        {props.children}
      </div>

      {!isSelectionAreaVisible && (
        <div
          className="group absolute top-0 size-full select-none"
          contentEditable={false}
          suppressContentEditableWarning={true}
        >
          {!readOnly && (
            <>
              {hasColumnHandle && (
                <ColumnDragHandle dragProps={columnDnd.dragProps} />
              )}
              <ColumnDropLine
                last={inLastColumn}
                position={columnDnd.dropLine}
              />
              {widthDrag && !inLastColumn && (
                <ColumnBorderGrip api={widthDrag} index={colIndex} />
              )}
              {!widthDrag && (
                <ResizeHandle
                  {...rightProps}
                  options={rightHandleOptions}
                  // In the last column it ends at the table's edge, not past
                  // it, which would add a horizontal scrollbar.
                  className={cn(
                    '-top-2 h-[calc(100%_+_8px)] w-2',
                    inLastColumn ? 'right-0' : '-right-1',
                  )}
                  data-col={colIndex}
                />
              )}
              <ResizeHandle {...bottomProps} className="-bottom-1 h-2" />
            </>
          )}
        </div>
      )}

      {isSelectingRow && (
        <div className={blockSelectionVariants()} contentEditable={false} />
      )}
    </PlateElement>
  );
}

export function TableCellHeaderElement(
  props: React.ComponentProps<typeof TableCellElement>,
) {
  return <TableCellElement {...props} isHeader />;
}
