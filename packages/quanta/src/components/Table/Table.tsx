import React from 'react';
import {
  Cell as AriaCell,
  Column as AriaColumn,
  Row as AriaRow,
  Table as AriaTable,
  TableHeader as AriaTableHeader,
  TableBody as AriaTableBody,
  Button,
  type CellProps,
  Collection,
  type ColumnProps,
  ColumnResizer,
  ResizableTableContainer,
  type RowProps,
  type TableHeaderProps as AriaTableHeaderProps,
  type TableProps as AriaTableProps,
  useTableOptions,
  type TableBodyProps,
} from 'react-aria-components/Table';
import { Group } from 'react-aria-components/Group';
import { composeRenderProps } from 'react-aria-components/composeRenderProps';
import { twMerge } from 'tailwind-merge';
import { tv } from 'tailwind-variants';
import { Checkbox } from '../Checkbox/Checkbox';
import { ArrowupIcon, ChevronrightIcon, DraggableIcon } from '@plone/icons';
import { composeTailwindRenderProps, focusRing } from '../../utils';

interface TableProps extends Omit<AriaTableProps, 'className'> {
  className?: string;
}

export function Table(props: TableProps) {
  return (
    <ResizableTableContainer
      onScroll={props.onScroll}
      className={twMerge(
        `
          relative box-border w-full scroll-pt-15 overflow-auto bg-quanta-air font-sans
          dark:bg-neutral-900
        `,
        props.className,
      )}
    >
      <AriaTable
        {...props}
        // Not `overflow-hidden`: the sticky header and column would stick to
        // the table, and scroll away with it.
        className={`
          box-border border-separate border-spacing-0 overflow-clip
          has-[>[data-empty]]:h-full
        `}
      />
    </ResizableTableContainer>
  );
}

const columnHeaderStyles = tv({
  // When the header has no label or control to focus, it takes the focus,
  // and shows the ring inside its cell.
  extend: focusRing,
  base: `
    box-border h-15 cursor-default border-b border-b-quanta-silver text-start text-xs leading-[18px]
    font-medium text-quanta-sapphire -outline-offset-3
    focus-within:z-20
    dark:border-b-neutral-700 dark:text-neutral-300
    [&:hover]:z-20
  `,
  variants: {
    isSticky: {
      // Above the other headers, which scroll below it.
      true: `
        sticky start-0 z-30 border-e border-e-quanta-silver bg-quanta-air
        focus-within:z-30
        dark:border-e-neutral-700 dark:bg-neutral-900
        forced-colors:bg-[Canvas]
        [&:hover]:z-30
      `,
    },
  },
});

const columnStyles = tv({
  extend: focusRing,
  base: 'box-border flex h-full flex-1 items-center gap-1 overflow-hidden px-3',
});

const resizerStyles = tv({
  extend: focusRing,
  base: `
    box-content h-5 w-px translate-x-2 cursor-col-resize rounded-xs bg-quanta-dolphin
    bg-clip-content px-2 py-1 -outline-offset-2
    dark:bg-neutral-500
    forced-colors:bg-[ButtonBorder]
    resizing:w-0.5 resizing:bg-quanta-sapphire resizing:pl-1.75
    forced-colors:resizing:bg-[Highlight]
  `,
});

export function Column({
  isSticky,
  ...props
}: ColumnProps & {
  resizable?: boolean;
  /** Stays in sight when the table scrolls sideways. Its cells need it too. */
  isSticky?: boolean;
}) {
  return (
    <AriaColumn
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        columnHeaderStyles({ ...renderProps, isSticky, className }),
      )}
    >
      {composeRenderProps(
        props.children,
        (children, { allowsSorting, sortDirection }) =>
          typeof children === 'string' || typeof children === 'number' ? (
            <div className="flex h-full items-center">
              <Group role="presentation" tabIndex={-1} className={columnStyles}>
                <span className="truncate">{children}</span>
                {allowsSorting && (
                  <span
                    className={`
                      flex h-4 w-4 items-center justify-center transition
                      ${sortDirection === 'descending' ? 'rotate-180' : ''}
                    `}
                  >
                    {sortDirection && (
                      <ArrowupIcon
                        aria-hidden
                        className={`
                          h-4 w-4 text-quanta-pigeon
                          dark:text-neutral-400
                          forced-colors:text-[ButtonText]
                        `}
                      />
                    )}
                  </span>
                )}
              </Group>
              {!props.width && props.resizable !== false && (
                <ColumnResizer className={resizerStyles} />
              )}
            </div>
          ) : (
            // A header that holds a control, like a menu button, is not a
            // label: it isn't truncated, so the control keeps its size, hover
            // background and focus ring, and the keyboard focus goes to the
            // control itself.
            <div className="flex h-full items-center px-3">{children}</div>
          ),
      )}
    </AriaColumn>
  );
}

interface TableHeaderProps<T> extends AriaTableHeaderProps<T> {
  dragColumnHeader?: React.ReactNode;
  dragColumnWidth?: number;
}

export function TableHeader<T>(props: TableHeaderProps<T>) {
  const { dragColumnHeader, dragColumnWidth, ...ariaProps } = props;
  const { selectionBehavior, selectionMode, allowsDragging } =
    useTableOptions();

  return (
    <AriaTableHeader
      {...ariaProps}
      className={composeTailwindRenderProps(
        ariaProps.className,
        `
          sticky top-0 z-10 bg-quanta-air
          dark:bg-neutral-900
          forced-colors:bg-[Canvas]
        `,
      )}
    >
      {/* Add extra columns for drag and drop and selection. */}
      {allowsDragging && (
        // Like the selection column, it holds a control, not a label.
        <AriaColumn
          width={dragColumnWidth}
          minWidth={dragColumnWidth}
          className={`
            box-border h-15 cursor-default border-b border-b-quanta-silver p-0
            dark:border-b-neutral-700
          `}
        >
          <div className="flex items-center justify-center">
            {dragColumnHeader}
          </div>
        </AriaColumn>
      )}
      {selectionBehavior === 'toggle' && (
        <AriaColumn
          width={36}
          minWidth={36}
          className={`
            box-border h-15 cursor-default border-b border-b-quanta-silver p-2 text-start
            dark:border-b-neutral-700
          `}
        >
          {selectionMode === 'multiple' && <Checkbox slot="selection" />}
        </AriaColumn>
      )}
      <Collection items={ariaProps.columns}>{ariaProps.children}</Collection>
    </AriaTableHeader>
  );
}

export function TableBody<T>(props: TableBodyProps<T>) {
  return (
    <AriaTableBody
      {...props}
      className="empty:text-center empty:text-sm empty:italic"
    />
  );
}

const rowStyles = tv({
  extend: focusRing,
  base: `
    group/row relative cursor-default text-sm text-quanta-space -outline-offset-2 select-none
    hover:bg-quanta-snow
    disabled:text-quanta-silver
    dark:text-quanta-air dark:hover:bg-neutral-800 dark:disabled:text-neutral-600
    pressed:bg-quanta-snow
    dark:pressed:bg-neutral-800
    selected:bg-quanta-arctic selected:hover:bg-quanta-arctic
    dragging:opacity-50
  `,
});

export function Row<T>({
  id,
  columns,
  children,
  className,
  ...otherProps
}: RowProps<T>) {
  const { selectionBehavior, allowsDragging } = useTableOptions();

  return (
    <AriaRow
      id={id}
      {...otherProps}
      className={composeRenderProps(className, (className, renderProps) =>
        rowStyles({ ...renderProps, className }),
      )}
    >
      {/* The drag and selection columns are narrow. */}
      {allowsDragging && (
        <Cell className="px-2">
          {/* Reset the basic button styles explicitly instead of relying on a
              global reset, which sits below component styles. */}
          <Button
            slot="drag"
            className={`
              rounded-none border-0 bg-transparent p-0 text-quanta-dolphin
              [font:inherit]
              disabled:text-quanta-silver
            `}
          >
            <DraggableIcon className="size-4.5" />
          </Button>
        </Cell>
      )}
      {selectionBehavior === 'toggle' && (
        <Cell className="px-2">
          <Checkbox slot="selection" />
        </Cell>
      )}
      <Collection items={columns}>{children}</Collection>
    </AriaRow>
  );
}

const cellStyles = tv({
  extend: focusRing,
  base: `
    box-border h-15 truncate border-b border-b-quanta-smoke px-3 py-0 -outline-offset-2
    [-webkit-tap-highlight-color:transparent]
    group-last/row:border-b-quanta-silver
    dark:border-b-neutral-700
  `,
  variants: {
    isSticky: {
      // Opaque, with the row's colors: the other cells scroll below it.
      true: `
        sticky start-0 z-1 border-e border-e-quanta-silver bg-quanta-air
        group-hover/row:bg-quanta-snow
        group-selected/row:bg-quanta-arctic
        dark:border-e-neutral-700 dark:bg-neutral-900 dark:group-hover/row:bg-neutral-800
        forced-colors:bg-[Canvas]
      `,
    },
  },
});

const expandButton = tv({
  extend: focusRing,
  base: `
    shrink-0 cursor-default border-0 bg-transparent p-0 pr-1 align-middle
    [-webkit-tap-highlight-color:transparent]
  `,
  variants: {
    isDisabled: {
      true: `
        text-quanta-silver
        dark:text-neutral-600
        forced-colors:text-[GrayText]
      `,
    },
  },
});

const chevron = tv({
  base: `
    h-4.5 w-4.5 text-quanta-pigeon transition-transform duration-200 ease-in-out
    dark:text-neutral-400
  `,
  variants: {
    isExpanded: {
      true: 'rotate-90 transform',
    },
    isDisabled: {
      true: `
        text-quanta-silver
        dark:text-neutral-600
        forced-colors:text-[GrayText]
      `,
    },
  },
});

export function Cell({
  isSticky,
  ...props
}: CellProps & {
  /** Stays in sight when the table scrolls sideways, like its column. */
  isSticky?: boolean;
}) {
  return (
    <AriaCell
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        cellStyles({ ...renderProps, isSticky, className }),
      )}
      style={({ hasChildItems, isTreeColumn, level }) => ({
        paddingInlineStart: isTreeColumn
          ? 4 + (hasChildItems ? 0 : 20) + (level - 1) * 16
          : undefined,
      })}
    >
      {composeRenderProps(
        props.children,
        (children, { hasChildItems, isTreeColumn, isExpanded, isDisabled }) => (
          <>
            {hasChildItems && isTreeColumn && (
              <Button slot="chevron" className={expandButton({ isDisabled })}>
                <ChevronrightIcon
                  aria-hidden
                  className={chevron({ isExpanded, isDisabled })}
                />
              </Button>
            )}
            {children}
          </>
        ),
      )}
    </AriaCell>
  );
}
