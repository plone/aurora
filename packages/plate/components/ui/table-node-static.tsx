import * as React from 'react';

import type {
  TElement,
  TRange,
  TTableCellElement,
  TTableElement,
  TTableRowElement,
} from 'platejs';
import type { SlateElementProps } from 'platejs/static';

import { BaseTablePlugin, getTableColumnCount } from '@platejs/table';
import { NodeApi, RangeApi } from 'platejs';
import { ElementStatic, SlateElement } from 'platejs/static';

import {
  useStaticContentLanguage,
  useStaticHostContentLanguage,
  useStaticTranslation,
  warnOfMissingContentLanguage,
} from '../editor/plugins/i18n';
import {
  calcOf,
  footerRowOver,
  isFooterRow,
} from '../editor/plugins/table/table-calc';
import {
  cellWidthStyle,
  customWidthOf,
  scaledTableMinWidth,
  TOP_LEVEL_CLASS,
} from '../editor/plugins/table/table-custom-width';
import {
  cellsOf,
  hasMergedCells,
  isHeaderRow,
} from '../editor/plugins/table/table-moves';
import {
  filterRowIndices,
  sortRowIndices,
  type SortDirection,
} from '../editor/plugins/table/table-sort';
import { TableViewContext } from '../editor/plugins/table/table-view-context';
import {
  SortButton,
  TableFilterField,
} from '../editor/plugins/table/table-view-controls';
import { cn } from '../../lib/utils';
import { BlockInnerContainer } from './block-inner-container';

type CellBorders = Partial<
  Record<'top' | 'right' | 'bottom' | 'left', { size?: number } | undefined>
>;

/** Marks the sides of a cell that have a border, for the content styles. */
export function cellBorderAttributes(borders?: CellBorders) {
  return {
    'data-border-top': borders?.top?.size ? '' : undefined,
    'data-border-right': borders?.right?.size ? '' : undefined,
    'data-border-bottom': borders?.bottom?.size ? '' : undefined,
    'data-border-left': borders?.left?.size ? '' : undefined,
  };
}

/*
 * The geometry of a table's cells, computed once per table. Asking the
 * editor for each cell's size and borders (`api.table.getCellSize`) searches
 * the whole table for every cell, which takes seconds for a large table.
 */
type CellIndices = { row: number; col: number };
type TableGeometry = {
  // Keyed by the cell node, not its id: content stored through the REST API
  // can have no ids.
  indices: Map<TTableCellElement, CellIndices>;
  colSizes: number[];
  // A top-level table on a width step (no custom width): its cells take
  // their share of the table's width, see `scaledCellWidth`.
  scaled: boolean;
  columns: number;
  rowSizes: (number | undefined)[];
  rowCount: number;
};
const TableGeometryContext = React.createContext<TableGeometry | null>(null);

/** The sorting state of a table, for its header cells. */
type TableSort = {
  sort: { col: number; dir: SortDirection } | null;
  toggle: (col: number) => void;
  columns: string[];
};
const TableSortContext = React.createContext<TableSort | null>(null);

/** Tables with more body rows than this get a filter field. */
const FILTER_MIN_ROWS = 5;

function computeTableGeometry(
  table: TTableElement,
  getColSpan: (cell: TTableCellElement) => number,
  getRowSpan: (cell: TTableCellElement) => number,
): TableGeometry {
  // Same walk as Plate's `computeCellIndices`, for the whole table at once.
  const indices = new Map<TTableCellElement, CellIndices>();
  const skip: boolean[][] = [];
  const rows = table.children as TTableRowElement[];
  rows.forEach((row, rowIndex) => {
    let col = 0;
    for (const cell of cellsOf(row) as TTableCellElement[]) {
      while (skip[rowIndex]?.[col]) col++;
      indices.set(cell, { row: rowIndex, col });
      const colSpan = getColSpan(cell);
      const rowSpan = getRowSpan(cell);
      for (let r = 0; r < rowSpan; r++) {
        skip[rowIndex + r] = skip[rowIndex + r] || [];
        for (let c = 0; c < colSpan; c++) skip[rowIndex + r][col + c] = true;
      }
      col += colSpan;
    }
  });
  return {
    indices,
    colSizes: (table.colSizes as number[] | undefined) ?? [],
    scaled: false,
    columns: getTableColumnCount(table),
    rowSizes: rows.map((row) => row.size as number | undefined),
    rowCount: rows.length,
  };
}

export function TableElementStatic({
  children,
  ...props
}: SlateElementProps<TTableElement>) {
  const { disableMarginLeft } = props.editor.getOptions(BaseTablePlugin);
  const marginLeft = disableMarginLeft ? 0 : props.element.marginLeft;
  const { t } = useStaticTranslation(props.editor);
  const contentLanguage = useStaticContentLanguage(props.editor);
  const { api } = props.editor.getPlugin(BaseTablePlugin);
  const topLevel = props.path?.length === 1;
  const geometry = React.useMemo(
    () => ({
      ...computeTableGeometry(
        props.element,
        api.table.getColSpan,
        api.table.getRowSpan,
      ),
      scaled: topLevel && customWidthOf(props.element) === null,
    }),
    [props.element, api, topLevel],
  );

  // Sorting and filtering happen in the browser and are never stored. The
  // server renders the stored order, so hydration matches.
  const { interactive } = React.useContext(TableViewContext);
  const rows = props.element.children as TTableRowElement[];
  const header = isHeaderRow(rows[0]);
  const bodyStart = header ? 1 : 0;
  // The footer row is not part of the body.
  const bodyEnd =
    rows.length > 1 && isFooterRow(rows[rows.length - 1])
      ? rows.length - 1
      : rows.length;
  const texts = React.useMemo(
    () =>
      rows
        .slice(bodyStart, bodyEnd)
        .map((row) => cellsOf(row).map((cell) => NodeApi.string(cell))),
    [rows, bodyStart, bodyEnd],
  );
  // The rows arrive as Plate's <Children> element holding the row nodes
  // (next to what plugins render below the content); `TableRows` renders
  // them in its place, in display order.
  const childList: React.ReactNode[] = Array.isArray(children)
    ? children
    : [children];
  const rowsAt = childList.findIndex((child) => {
    if (!React.isValidElement(child)) return false;
    const nodes = (child.props as { children?: unknown }).children;
    return (
      Array.isArray(nodes) &&
      nodes.length === rows.length &&
      nodes[0] === rows[0]
    );
  });
  const rowNodes =
    rowsAt >= 0 ? (childList[rowsAt] as React.ReactElement) : null;
  const canReorder =
    interactive && !!rowNodes && !hasMergedCells(props.element);
  const sortable = canReorder && header && texts.length >= 2;
  const filterable = canReorder && texts.length > FILTER_MIN_ROWS;
  const [sort, setSort] = React.useState<TableSort['sort']>(null);
  const [query, setQuery] = React.useState('');
  const order = React.useMemo(() => {
    let indices = sort
      ? sortRowIndices(texts, sort.col, sort.dir, contentLanguage)
      : texts.map((_row, index) => index);
    if (query) {
      const keep = new Set(filterRowIndices(texts, query));
      indices = indices.filter((index) => keep.has(index));
    }
    return indices;
  }, [texts, sort, query, contentLanguage]);
  const sortValue = React.useMemo<TableSort | null>(
    () =>
      sortable
        ? {
            sort,
            toggle: (col) =>
              setSort((current) =>
                current?.col !== col
                  ? { col, dir: 'ascending' }
                  : current.dir === 'ascending'
                    ? { col, dir: 'descending' }
                    : null,
              ),
            columns: cellsOf(rows[0]).map((cell) => NodeApi.string(cell)),
          }
        : null,
    [sortable, sort, rows],
  );
  // While a filter hides rows, the footer row's calculated cells cover the
  // visible rows only.
  const footerRows = React.useMemo(() => {
    const footer = rows.slice(bodyEnd);
    if (!query) return footer;
    const visible = order.map((row) => rows[bodyStart + row]);
    return footer.map((row) => footerRowOver(row, visible, contentLanguage, t));
  }, [rows, bodyStart, bodyEnd, order, query, contentLanguage, t]);
  // Sorting and the calculations of the footer row read numbers in the
  // notation of the content language.
  const hostLanguage = useStaticHostContentLanguage(props.editor);
  const calculates = React.useMemo(
    () => rows.slice(bodyEnd).some((row) => cellsOf(row).some(calcOf)),
    [rows, bodyEnd],
  );
  const { editor } = props;
  React.useEffect(() => {
    if (sort || calculates) warnOfMissingContentLanguage(editor, hostLanguage);
  }, [editor, hostLanguage, sort, calculates]);

  // The rows to show, each with its index in the document.
  const displayedRows = React.useMemo<DisplayedRow[]>(
    () => [
      ...rows.slice(0, bodyStart).map((element, index) => ({ element, index })),
      ...order.map((row) => ({
        element: rows[bodyStart + row],
        index: bodyStart + row,
      })),
      // The footer row stays last.
      ...footerRows.map((element, index) => ({
        element,
        index: bodyEnd + index,
      })),
    ],
    [rows, bodyStart, bodyEnd, order, footerRows],
  );
  // `React.Children.map` keeps the children keyed like the original list. The
  // unsorted rows go through `TableRows` too: otherwise the first click would
  // mount every row again and the sort button would lose the focus.
  const displayed =
    rowNodes && canReorder
      ? React.Children.map(children, (child, index) =>
          index === rowsAt ? (
            <TableRows
              {...(rowNodes.props as Omit<TableRowsProps, 'rows'>)}
              rows={displayedRows}
            />
          ) : (
            child
          ),
        )
      : children;

  return (
    <TableGeometryContext.Provider value={geometry}>
      <TableSortContext.Provider value={sortValue}>
        <SlateElement {...props} className={cn(topLevel && TOP_LEVEL_CLASS)}>
          <BlockInnerContainer>
            {filterable && (
              <TableFilterField
                value={query}
                onChange={setQuery}
                shown={order.length}
                total={texts.length}
                t={t}
              />
            )}
            <div
              className="block-table__scroll"
              // No inline padding without an indent: the container's padding
              // is the area left of the text column (`styles/content.css`).
              style={marginLeft ? { paddingLeft: marginLeft } : undefined}
            >
              <div className="block-table__wrapper">
                <table
                  className="block-table__table"
                  // A table on a step keeps each column at the minimum width
                  // (its cells are shares of its width).
                  style={
                    geometry.scaled
                      ? {
                          minWidth: scaledTableMinWidth(
                            geometry.colSizes,
                            geometry.columns,
                          ),
                        }
                      : undefined
                  }
                >
                  <tbody>{displayed}</tbody>
                </table>
              </div>
            </div>
          </BlockInnerContainer>
        </SlateElement>
      </TableSortContext.Provider>
    </TableGeometryContext.Provider>
  );
}

type DisplayedRow = { element: TElement; index: number };

type TableRowsProps = {
  decorate?: (entry: [TElement, number[]]) => TRange[];
  decorations?: TRange[];
  editor: SlateElementProps['editor'];
  parentPath?: number[];
  rows: DisplayedRow[];
};

const noDecorations = () => [];

/**
 * The rows of a table in display order, in place of Plate's <Children>
 * element, which takes the path of a node from its place in the list: a
 * sorted or filtered row, and everything in it, would get the path of
 * another row. Here a row keeps the path it has in the document, whatever
 * its place.
 *
 * Otherwise it renders like <Children>: the rows are keyed by their place,
 * so sorting changes the row an element shows and moves no DOM node.
 */
function TableRows({
  decorate = noDecorations,
  decorations = [],
  editor,
  parentPath = [],
  rows,
}: TableRowsProps) {
  return (
    <>
      {rows.map(({ element, index }, place) => {
        const path = [...parentPath, index];
        let rowDecorations: TRange[] = [];
        const range = editor.api.range(path);
        if (range) {
          rowDecorations = decorate([element, path]);
          for (const decoration of decorations) {
            const intersection = RangeApi.intersection(decoration, range);
            if (intersection) rowDecorations.push(intersection);
          }
        }
        return (
          <ElementStatic
            key={place}
            decorate={decorate as any}
            decorations={rowDecorations as any}
            editor={editor}
            element={element}
            path={path}
          />
        );
      })}
    </>
  );
}

export function TableRowElementStatic(props: SlateElementProps) {
  return (
    <SlateElement
      {...props}
      as="tr"
      className={cn(isFooterRow(props.element) && 'block-table__footer')}
    >
      {props.children}
    </SlateElement>
  );
}

export function TableCellElementStatic({
  isHeader,
  ...props
}: SlateElementProps<TTableCellElement> & {
  isHeader?: boolean;
}) {
  const { editor, element } = props;
  const { api } = editor.getPlugin(BaseTablePlugin);

  const { t } = useStaticTranslation(editor);

  // From the table's precomputed geometry, by the rules of Plate's
  // `getCellSize` and `getCellBorders`, which remain the fallback outside a
  // `TableElementStatic`.
  const geometry = React.useContext(TableGeometryContext);
  const colSpan = api.table.getColSpan(element);
  const cellIndices = geometry?.indices.get(element);
  // The header row has the sort buttons.
  const tableSort = React.useContext(TableSortContext);
  const sortColumn =
    tableSort && isHeader && cellIndices?.row === 0 ? cellIndices.col : null;
  const sortDirection =
    sortColumn !== null && tableSort?.sort?.col === sortColumn
      ? tableSort.sort.dir
      : null;
  let width: number;
  let minHeight: number | undefined;
  let borders: ReturnType<typeof api.table.getCellBorders>;
  if (geometry && cellIndices) {
    const { row, col } = cellIndices;
    width = geometry.colSizes
      .slice(col, col + colSpan)
      .reduce((total, size) => total + (size || 0), 0);
    minHeight = geometry.rowSizes[row];
    const border = (dir: 'bottom' | 'left' | 'right' | 'top') => ({
      color: element.borders?.[dir]?.color,
      size: element.borders?.[dir]?.size ?? 1,
      style: element.borders?.[dir]?.style,
    });
    borders = {
      bottom: border('bottom'),
      left: col === 0 ? border('left') : undefined,
      right: border('right'),
      top: row === 0 ? border('top') : undefined,
    };
  } else {
    ({ minHeight, width } = api.table.getCellSize({ element }));
    borders = api.table.getCellBorders({ element });
  }

  return (
    <SlateElement
      {...props}
      as={isHeader ? 'th' : 'td'}
      className={cn(sortColumn !== null && 'block-table__sortable')}
      style={
        {
          '--block-table-cell-background': element.background,
          // A table on a step: the cell's share of the table's width (the
          // step), not px that would widen the table; px otherwise, the
          // column width for the fixed table layout. The same style as in
          // the editor.
          ...cellWidthStyle(
            geometry?.scaled && cellIndices ? geometry.colSizes : null,
            geometry?.columns ?? 0,
            cellIndices?.col ?? 0,
            colSpan,
            width,
          ),
        } as unknown as React.CSSProperties
      }
      attributes={{
        ...props.attributes,
        colSpan,
        rowSpan: api.table.getRowSpan(element),
        ...cellBorderAttributes(borders),
        ...(sortColumn !== null
          ? { 'aria-sort': sortDirection ?? 'none' }
          : {}),
      }}
    >
      <div className="block-table__cell-content" style={{ minHeight }}>
        {props.children}
      </div>
      {sortColumn !== null && tableSort && (
        <SortButton
          column={tableSort.columns[sortColumn] ?? ''}
          direction={sortDirection}
          onPress={() => tableSort.toggle(sortColumn)}
          t={t}
        />
      )}
    </SlateElement>
  );
}

export function TableCellHeaderElementStatic(
  props: SlateElementProps<TTableCellElement>,
) {
  return <TableCellElementStatic {...props} isHeader />;
}
