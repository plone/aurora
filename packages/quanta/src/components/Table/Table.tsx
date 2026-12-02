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
          relative box-border max-h-80 w-full scroll-pt-[2.281rem] overflow-auto rounded-lg border
          border-quanta-silver bg-quanta-air font-sans
          dark:border-neutral-700 dark:bg-neutral-900
        `,
        props.className,
      )}
    >
      <AriaTable
        {...props}
        className={`
          box-border border-separate border-spacing-0 overflow-hidden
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
    box-border h-1 cursor-default text-start text-sm font-semibold text-quanta-iron
    -outline-offset-3
    focus-within:z-20
    dark:text-neutral-300
    [&:hover]:z-20
  `,
});

const columnStyles = tv({
  extend: focusRing,
  base: 'box-border flex h-full flex-1 items-center gap-1 overflow-hidden px-2',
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

export function Column(props: ColumnProps) {
  return (
    <AriaColumn
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        columnHeaderStyles({ ...renderProps, className }),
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
              {!props.width && <ColumnResizer className={resizerStyles} />}
            </div>
          ) : (
            // A header that holds a control, like a menu button, is not a
            // label: it isn't truncated, so the control keeps its size, hover
            // background and focus ring, and the keyboard focus goes to the
            // control itself.
            <div className="flex h-full items-center px-2">{children}</div>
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
          sticky top-0 z-10 rounded-t-lg border-b border-b-quanta-smoke bg-quanta-snow/60
          backdrop-blur-md
          supports-[-moz-appearance:none]:bg-quanta-snow
          dark:border-b-neutral-700 dark:bg-neutral-700/60
          dark:supports-[-moz-appearance:none]:bg-quanta-iron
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
          className="box-border cursor-default p-0 text-sm font-semibold"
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
          className="box-border cursor-default p-2 text-start text-sm font-semibold"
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
    last:rounded-b-lg
    hover:bg-quanta-snow
    disabled:text-quanta-silver
    dark:text-quanta-air dark:hover:bg-neutral-800 dark:disabled:text-neutral-600
    pressed:bg-quanta-snow
    dark:pressed:bg-neutral-800
    selected:bg-quanta-sapphire selected:text-quanta-air selected:hover:bg-quanta-royal
    dark:selected:bg-quanta-sapphire dark:selected:hover:bg-quanta-royal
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
      {allowsDragging && (
        <Cell>
          {/* Reset the basic button styles explicitly instead of relying on a
              global reset, which sits below component styles. */}
          <Button
            slot="drag"
            className={`
              rounded-none border-0 bg-transparent p-0 text-inherit
              [font:inherit]
            `}
          >
            <DraggableIcon />
          </Button>
        </Cell>
      )}
      {selectionBehavior === 'toggle' && (
        <Cell>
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
    box-border truncate border-b border-b-quanta-smoke p-2 -outline-offset-2
    [--selected-border:var(--color-blue-200)]
    [-webkit-tap-highlight-color:transparent]
    group-last/row:border-b-0
    group-selected/row:border-(--selected-border)
    group-last/row:first:rounded-bl-lg group-last/row:last:rounded-br-lg
    dark:border-b-neutral-700 dark:[--selected-border:var(--color-blue-900)]
    [:is(:has(+[data-selected])_*)]:border-(--selected-border)
  `,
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

export function Cell(props: CellProps) {
  return (
    <AriaCell
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        cellStyles({ ...renderProps, className }),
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
