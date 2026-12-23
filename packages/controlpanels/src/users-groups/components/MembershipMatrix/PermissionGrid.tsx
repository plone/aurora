import {
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { Button, TooltipTrigger } from 'react-aria-components';
import {
  Cell,
  Column,
  Link,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Row,
  Spinner,
  Table,
  TableBody,
  TableHeader,
  Tooltip,
} from '@plone/quanta';
import { ChevrondownIcon, LockIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';
import { CellBox } from './CellBox';

export interface GridRow {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
}

export interface GridAction {
  id: string;
  label: string;
  /** Goes there. Always possible. */
  href?: string;
}

export interface GridColumn {
  id: string;
  title: string;
  /** What can be done with the whole column, in its header's menu. */
  actions?: GridAction[];
  /** The menu's name, e.g. "Actions for Editors". */
  actionsLabel?: string;
  /** What the actions are for, on top of them. */
  actionsTitle?: string;
}

export interface GridCell {
  isChecked: boolean;
  isLocked?: boolean;
  /** It comes from another group. */
  isInherited?: boolean;
  status?: 'saving' | 'failed';
  /** Why it's locked or failed, or that it's being saved. */
  note?: string;
  /** Where to change it instead. */
  link?: { href: string; label: string };
}

export interface PermissionGridProps {
  label: string;
  /** The heading of the first column. */
  rowsLabel: string;
  rows: GridRow[];
  columns: GridColumn[];
  /** By row, then by column, in the same order. */
  cells: GridCell[][];
  onToggle: (rowId: string, columnId: string, isChecked: boolean) => void;
  onAction?: (columnId: string, action: string) => void;
  isActionsDisabled?: boolean;
  /** Every cell is locked: no need for a padlock in each. */
  isReadOnly?: boolean;
  empty: ReactNode;
}

/**
 * Who has what: rows, columns, and a checkbox where they cross. One tab stop:
 * the arrows, Home, End, Page Up and Page Down move between the cells, and
 * Space changes one. A cell that can't be changed still takes the focus, and
 * says why.
 */
export function PermissionGrid({
  label,
  rowsLabel,
  rows,
  columns,
  cells,
  onToggle,
  onAction,
  isActionsDisabled,
  isReadOnly,
  empty,
}: PermissionGridProps) {
  const noteId = useId();
  const line = useRef<NoteLineHandle>(null);
  return (
    <div className="flex flex-col gap-2">
      {/* The padding keeps a focused cell out from under the first column. */}
      <Table aria-label={label} className="max-h-[70vh] scroll-ps-40">
        <TableHeader>
          <Column
            id="@rows"
            isRowHeader
            isSticky
            minWidth={150}
            defaultWidth="2fr"
            resizable={false}
          >
            {rowsLabel}
          </Column>
          {columns.map((column) => (
            <Column
              key={column.id}
              id={`column:${column.id}`}
              minWidth={140}
              defaultWidth="1fr"
              resizable={false}
              textValue={column.title}
            >
              {column.actions ? (
                <ColumnMenu
                  column={column}
                  actions={column.actions}
                  isDisabled={isActionsDisabled}
                  onAction={(action) => onAction?.(column.id, action)}
                />
              ) : (
                column.title
              )}
            </Column>
          ))}
        </TableHeader>
        <TableBody renderEmptyState={() => empty}>
          {rows.map((row, y) => (
            <Row key={row.id} id={row.id} textValue={row.title}>
              <Cell isSticky className="py-2 wrap-anywhere whitespace-normal">
                <Link href={row.href} className="font-medium">
                  {row.title}
                </Link>
                {row.subtitle && (
                  <span className="block font-mono text-xs opacity-70">
                    {row.subtitle}
                  </span>
                )}
              </Cell>
              {columns.map((column, x) => {
                const cell = cells[y][x];
                return (
                  <Cell key={column.id} className="px-0">
                    <GridCheckbox
                      cell={cell}
                      hasPadlock={
                        cell.isLocked && !cell.isInherited && !isReadOnly
                      }
                      label={`${row.title}, ${column.title}`}
                      noteId={`${noteId}-${y}-${x}`}
                      onFocus={() => line.current?.show(row.id, column.id)}
                      onToggle={() =>
                        onToggle(row.id, column.id, !cell.isChecked)
                      }
                    />
                  </Cell>
                );
              })}
            </Row>
          ))}
        </TableBody>
      </Table>
      <NoteLine
        handle={line}
        rows={rows}
        columns={columns}
        cells={cells}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}

function GridCheckbox({
  cell: { isChecked, isLocked, isInherited, status, note },
  hasPadlock,
  label,
  noteId,
  onFocus,
  onToggle,
}: {
  cell: GridCell;
  hasPadlock?: boolean;
  label: string;
  noteId: string;
  onFocus: () => void;
  onToggle: () => void;
}) {
  const isSaving = status === 'saving';
  return (
    <>
      {/* Not Quanta's Checkbox: disabled, it couldn't take the focus. */}
      <button
        type="button"
        role="checkbox"
        aria-checked={isChecked}
        aria-label={label}
        aria-disabled={isLocked || undefined}
        aria-busy={isSaving || undefined}
        aria-describedby={note ? noteId : undefined}
        onFocus={onFocus}
        onClick={() => {
          if (!isLocked && !isSaving) onToggle();
        }}
        className={`
          m-0 box-border inline-flex h-11 min-w-14 items-center gap-1.5 rounded-md border-0
          bg-transparent px-3 py-0 font-sans outline-offset-0 outline-quanta-cobalt
          focus-visible:outline-2
          ${isLocked ? 'cursor-default' : 'cursor-pointer'}
        `}
      >
        <CellBox
          state={
            status === 'failed'
              ? isChecked
                ? 'failedOn'
                : 'failedOff'
              : isInherited
                ? 'inherited'
                : isLocked
                  ? isChecked
                    ? 'lockedOn'
                    : 'lockedOff'
                  : isChecked
                    ? 'on'
                    : 'off'
          }
        />
        {isSaving ? (
          <Spinner size="xs" isDecorative />
        ) : status === 'failed' ? (
          <span aria-hidden className="text-sm font-bold text-quanta-candy">
            !
          </span>
        ) : hasPadlock ? (
          <LockIcon aria-hidden className="size-3.5 text-quanta-iron" />
        ) : null}
      </button>
      {note && (
        <span id={noteId} hidden>
          {note}
        </span>
      )}
    </>
  );
}

function ColumnMenu({
  column,
  actions,
  isDisabled,
  onAction,
}: {
  column: GridColumn;
  actions: GridAction[];
  isDisabled?: boolean;
  onAction: (action: string) => void;
}) {
  return (
    <MenuTrigger>
      <TooltipTrigger delay={300}>
        <Button
          aria-label={column.actionsLabel}
          className={`
            m-0 box-border inline-flex min-h-11 max-w-full cursor-default items-center gap-1
            rounded-md border-0 bg-transparent p-0 text-start font-sans text-xs font-medium
            text-quanta-sapphire outline-offset-0 outline-quanta-cobalt
            focus-visible:outline-2
          `}
        >
          <span className="line-clamp-2 wrap-break-word whitespace-normal">
            {column.title}
          </span>
          <ChevrondownIcon size="xs" aria-hidden className="shrink-0" />
        </Button>
        <Tooltip>{column.title}</Tooltip>
      </TooltipTrigger>
      <Menu
        aria-label={column.actionsLabel}
        onAction={(key) => onAction(String(key))}
      >
        <MenuSection title={column.actionsTitle}>
          {actions
            .filter(({ href }) => !href)
            .map((action) => (
              <MenuItem key={action.id} id={action.id} isDisabled={isDisabled}>
                {action.label}
              </MenuItem>
            ))}
        </MenuSection>
        {actions
          .filter(({ href }) => href)
          .map((action) => (
            <MenuItem key={action.id} id={action.id} href={action.href}>
              {action.label}
            </MenuItem>
          ))}
      </Menu>
    </MenuTrigger>
  );
}

interface NoteLineHandle {
  show: (rowId: string, columnId: string) => void;
}

/**
 * The note of the focused cell, for those who see it: a screen reader already
 * reads it with the cell. It keeps which one by itself, so moving around
 * doesn't draw the whole grid again.
 */
function NoteLine({
  handle,
  rows,
  columns,
  cells,
  isReadOnly,
}: Pick<PermissionGridProps, 'rows' | 'columns' | 'cells' | 'isReadOnly'> & {
  /** Not `ref`: React 18 doesn't pass it as a prop. */
  handle: Ref<NoteLineHandle>;
}) {
  const [focused, setFocused] = useState<[string, string]>();
  useImperativeHandle(
    handle,
    () => ({ show: (rowId, columnId) => setFocused([rowId, columnId]) }),
    [],
  );
  const y = rows.findIndex(({ id }) => id === focused?.[0]);
  const x = columns.findIndex(({ id }) => id === focused?.[1]);
  const t = useTranslate();
  const cell = cells[y]?.[x];
  if (!cell?.note) return <p className="m-0 min-h-10" />;
  const names = { row: rows[y].title, column: columns[x].title };
  return (
    <p className="m-0 min-h-10 rounded-md bg-quanta-snow px-3 py-2.5 text-xs text-quanta-iron">
      <strong className="font-semibold">
        {t(
          isReadOnly || !cell.isLocked
            ? messages.matrixCell
            : cell.isChecked
              ? messages.matrixCellLockedMember
              : messages.matrixCellLocked,
          names,
        )}
      </strong>{' '}
      {cell.note}{' '}
      {cell.link && <Link href={cell.link.href}>{cell.link.label}</Link>}
    </p>
  );
}
