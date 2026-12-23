import * as React from 'react';

import type { Path } from 'platejs';

import {
  ArrowleftIcon,
  ArrowrightIcon,
  BinIcon,
  ColumnafterIcon,
  ColumnbeforeIcon,
  CopyIcon,
} from '@plone/icons';
import {
  NumberField,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import { EraserIcon } from 'lucide-react';
import { PathApi } from 'platejs';
import {
  ToggleButton as AriaToggleButton,
  ToggleButtonGroup as AriaToggleButtonGroup,
} from 'react-aria-components';
import { useEditorRef } from 'platejs/react';

import { announce } from '../../lib/announce';
import { showUndoToast } from '../../lib/undo-toast';
import { cn } from '../../lib/utils';
import {
  setSettingsTarget,
  type NodeSettingsProps,
} from '../editor/plugins/block-settings';
import { useCanClearColumn } from '../../hooks/use-can-clear-column';
import {
  addColumnAt,
  clearColumn,
  deleteColumn,
  duplicateColumn,
  moveColumnBy,
} from '../editor/plugins/grid/column-actions';
import { findGridNodePath } from '../editor/plugins/grid/editor-transforms';
import {
  findMatchingLayout,
  getGridLayouts,
  getGridOptions,
  GRID_GAPS,
} from '../editor/plugins/grid/options';
import {
  applyGridLayout,
  getGridSizes,
  setGridColumnCount,
} from '../editor/plugins/grid/transforms';
import {
  GRID_COLUMN_KEY,
  type GridGap,
  type TGridColumnElement,
  type TGridElement,
} from '../editor/plugins/grid/types';
import { useTranslation } from '../editor/plugins/i18n';
import { SettingsBreadcrumb } from './block-settings';
import { LayoutAndAppearance } from './layout-and-appearance';
import {
  SettingsAction,
  SettingsActions,
  SettingsHeader,
  SettingsSection,
} from './settings-controls';

/*
 * The settings of a grid and of its columns, built with Quanta. They render
 * in the host's settings container, such as a sidebar, or in a popover.
 */

const hintClass = 'text-xs text-quanta-pigeon';
/** A field label, as Quanta draws them. */
const labelClass = 'text-xs font-medium text-quanta-pigeon';

/** A layout drawn as bars in proportion to the column weights. */
function LayoutBars({
  layout,
  current,
  className,
}: {
  layout: number[];
  /** The index of a column to highlight. */
  current?: number;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={cn('flex h-4 w-12 gap-0.5', className)}>
      {layout.map((size, index) => (
        <span
          key={index}
          className={cn(
            'block rounded-sm bg-current',
            current === undefined || index === current
              ? 'opacity-70'
              : 'opacity-25',
          )}
          style={{ flex: size }}
        />
      ))}
    </span>
  );
}

/** Runs a change, merging consecutive ones into one undo step. */
const withMerging = (editor: any, change: () => void) => {
  if (typeof editor.tf.withMerging === 'function')
    editor.tf.withMerging(change);
  else change();
};

/** The key of the single selected item of a `ToggleButtonGroup`. */
const singleKey = (keys: Set<React.Key>) =>
  keys.size > 0 ? String([...keys][0]) : undefined;

export function GridSettings({
  grid,
  path,
}: {
  grid: TGridElement;
  path: Path;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const options = getGridOptions(editor);
  const count = grid.children.length;
  const layouts = getGridLayouts(options, count);
  const active = findMatchingLayout(getGridSizes(grid), layouts);
  const fieldId = React.useId();
  const gridPath = () => findGridNodePath(editor as any, grid) ?? path;

  const columnsLabel = (value: number) =>
    value === 1
      ? t('plate.grid.oneColumn', { defaultValue: '1 column' })
      : t('plate.grid.columnCount', {
          defaultValue: '{{count}} columns',
          count: value,
        });

  const setCount = (next: number) => {
    if (!Number.isFinite(next) || next === count) return;
    const at = gridPath();
    // The columns after the new count merge into the last one left.
    const hadContent =
      next < count &&
      (grid.children as TGridColumnElement[])
        .slice(next)
        .some((column) =>
          column.children.some(
            (block: any) =>
              block.type !== 'p' ||
              block.children.some((child: any) => child.text),
          ),
        );
    if (!setGridColumnCount(editor as any, at, next)) return;
    if (hadContent) {
      showUndoToast(
        editor as any,
        count - next === 1
          ? t('plate.grid.columnMerged', {
              defaultValue:
                'The content of column {{from}} moved to column {{to}}',
              from: count,
              to: next,
            })
          : t('plate.grid.columnsMerged', {
              defaultValue:
                'The content of columns {{from}} to {{last}} moved to column {{to}}',
              from: next + 1,
              last: count,
              to: next,
            }),
      );
    }
    announce(columnsLabel(next));
  };

  const deleteGrid = () => {
    const at = gridPath();
    editor.tf.removeNodes({ at });
    const next = editor.api.node(at) ? at : PathApi.previous(at);
    if (next && editor.api.node(next)) {
      editor.tf.select(editor.api.start(next)!);
    }
    editor.tf.focus();
    showUndoToast(
      editor as any,
      t('plate.grid.gridDeleted', { defaultValue: 'Grid deleted' }),
    );
  };

  const set = (patch: Record<string, unknown>) =>
    editor.tf.setNodes(patch, { at: gridPath() });

  const gapNames: Record<GridGap, string> = {
    s: t('plate.grid.gapSmall', { defaultValue: 'Small' }),
    m: t('plate.grid.gapMedium', { defaultValue: 'Medium' }),
    l: t('plate.grid.gapLarge', { defaultValue: 'Large' }),
  };

  return (
    <div className="flex flex-col gap-6" data-grid-settings="">
      <SettingsHeader
        title={t('plate.grid.label', { defaultValue: 'Grid' })}
        breadcrumb={<SettingsBreadcrumb path={path} />}
        hint={columnsLabel(count)}
      />

      {/* The grid's own content, then its columns. */}
      <TextField
        label={t('plate.grid.headline', { defaultValue: 'Headline' })}
        value={grid.headline ?? ''}
        placeholder={t('plate.grid.optional', { defaultValue: 'Optional' })}
        onChange={(headline) =>
          withMerging(editor, () =>
            headline
              ? set({ headline })
              : editor.tf.unsetNodes('headline', { at: gridPath() }),
          )
        }
      />

      <SettingsSection
        title={t('plate.grid.columns', { defaultValue: 'Columns' })}
      >
        <div className="flex flex-col gap-1">
          <span id={`${fieldId}-count`} className={labelClass}>
            {t('plate.grid.columnNumber', {
              defaultValue: 'Number of columns',
            })}
          </span>
          {options.maxColumns <= 6 ? (
            // Few enough to show them all: one click sets the count.
            <ToggleButtonGroup
              aria-labelledby={`${fieldId}-count`}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={[String(count)]}
              onSelectionChange={(keys) => {
                const key = singleKey(keys as Set<React.Key>);
                if (key !== undefined) setCount(+key);
              }}
              className="w-full"
            >
              {Array.from({ length: options.maxColumns }, (_, index) => (
                <ToggleButton
                  key={index}
                  id={String(index + 1)}
                  aria-label={columnsLabel(index + 1)}
                  className="flex-1"
                >
                  {index + 1}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          ) : (
            <NumberField
              aria-labelledby={`${fieldId}-count`}
              minValue={1}
              maxValue={options.maxColumns}
              step={1}
              value={count}
              onChange={setCount}
              className="w-32"
            />
          )}
        </div>
        {layouts.length > 1 && (
          <div className="flex flex-col gap-1">
            <span id={`${fieldId}-layout`} className={labelClass}>
              {t('plate.grid.columnWidths', { defaultValue: 'Column widths' })}
            </span>
            {/* Cards in a grid, so they wrap cleanly in a narrow sidebar. */}
            <AriaToggleButtonGroup
              aria-labelledby={`${fieldId}-layout`}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={active >= 0 ? [String(active)] : []}
              onSelectionChange={(keys) => {
                const key = singleKey(keys as Set<React.Key>);
                if (key !== undefined) {
                  applyGridLayout(editor as any, gridPath(), layouts[+key]);
                }
              }}
              className="grid grid-cols-2 gap-1.5"
            >
              {layouts.map((layout, index) => (
                <AriaToggleButton
                  key={index}
                  id={String(index)}
                  aria-label={t('plate.grid.layoutName', {
                    defaultValue: 'Widths {{ratio}}',
                    ratio: layout.join(':'),
                  })}
                  className={({ isSelected, isFocusVisible }) =>
                    cn(
                      `
                        flex cursor-default flex-col items-center gap-1 rounded-md border
                        border-quanta-silver bg-quanta-air px-2 py-2 text-quanta-iron transition
                        outline-none
                        hover:bg-quanta-snow
                      `,
                      isSelected &&
                        `
                          border-quanta-sapphire bg-quanta-arctic text-quanta-royal
                          hover:bg-quanta-arctic
                        `,
                      isFocusVisible &&
                        'ring-2 ring-quanta-sapphire ring-offset-1',
                    )
                  }
                >
                  <LayoutBars layout={layout} className="h-5 w-full" />
                  <span aria-hidden="true" className="font-mono text-xs">
                    {layout.join(':')}
                  </span>
                </AriaToggleButton>
              ))}
            </AriaToggleButtonGroup>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <span id={`grid-${grid.id}-gap`} className={labelClass}>
            {t('plate.grid.gap', { defaultValue: 'Gap' })}
          </span>
          <ToggleButtonGroup
            aria-labelledby={`grid-${grid.id}-gap`}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={grid.gap ? [grid.gap] : []}
            onSelectionChange={(keys) => {
              const gap = singleKey(keys as Set<React.Key>);
              if (gap) set({ gap });
            }}
            className="self-start"
          >
            {GRID_GAPS.map((gap) => (
              <ToggleButton key={gap} id={gap} aria-label={gapNames[gap]}>
                <span aria-hidden="true">{gap.toUpperCase()}</span>
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </div>
        <Switch
          isSelected={grid.stack !== false}
          description={t('plate.grid.stackHint', {
            defaultValue:
              "Stacking follows the grid's own width, not the screen's.",
          })}
          onChange={(stack) => set({ stack })}
        >
          {t('plate.grid.stackOnNarrow', {
            defaultValue: 'Stack the columns on narrow widths',
          })}
        </Switch>
      </SettingsSection>

      <LayoutAndAppearance node={grid} path={gridPath()} />

      <SettingsSection
        title={t('plate.grid.gridActions', { defaultValue: 'Grid actions' })}
      >
        <div>
          <SettingsAction icon={<BinIcon />} destructive onPress={deleteGrid}>
            {t('plate.grid.deleteGrid', { defaultValue: 'Delete grid' })}
          </SettingsAction>
        </div>
      </SettingsSection>
    </div>
  );
}

export function GridColumnSettings({
  column,
  path,
}: {
  column: TGridColumnElement;
  path: Path;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const canClear = useCanClearColumn(column);
  const gridNode = editor.api.node(PathApi.parent(path))?.[0] as
    TGridElement | undefined;
  if (!gridNode) return null;

  const index = path.at(-1) ?? 0;
  const total = gridNode.children.length;
  const sizes = getGridSizes(gridNode);
  const parts = sizes.reduce((sum, size) => sum + size, 0);
  const { maxColumns } = getGridOptions(editor);
  const full = total >= maxColumns;
  const columnPath = () => findGridNodePath(editor as any, column) ?? path;
  const gridPath = () => PathApi.parent(columnPath());
  const columnLabel = (position: number) =>
    t('plate.grid.columnN', {
      defaultValue: 'Column {{position}}',
      position,
    });

  return (
    <div className="flex flex-col gap-6" data-grid-column-settings="">
      <SettingsHeader
        title={t('plate.grid.columnOf', {
          defaultValue: 'Column {{position}} of {{total}}',
          position: index + 1,
          total,
        })}
        breadcrumb={<SettingsBreadcrumb path={path} />}
        hint={t('plate.grid.columnWidth', {
          defaultValue:
            'Width: {{size}} of {{parts}} parts, set by the grid layout.',
          size: column.size ?? 1,
          parts,
        })}
      />

      {/* A map of the grid: the columns in proportion, this one
          highlighted. Choosing another one shows its settings. */}
      <ToggleButtonGroup
        aria-label={t('plate.grid.columns', { defaultValue: 'Columns' })}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[String(index)]}
        onSelectionChange={(keys) => {
          const key = singleKey(keys as Set<React.Key>);
          const target =
            key === undefined ? undefined : gridNode.children[+key];
          if (target && target.id !== column.id) {
            setSettingsTarget(editor as any, {
              type: GRID_COLUMN_KEY,
              id: String(target.id),
            });
          }
        }}
        className="w-full"
        data-grid-column-map=""
      >
        {sizes.map((size, position) => (
          <ToggleButton
            key={position}
            id={String(position)}
            aria-label={columnLabel(position + 1)}
            className="min-w-0 px-1"
            style={{ flex: size }}
          >
            <span aria-hidden="true" className="font-mono text-xs">
              {position + 1}
            </span>
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <SettingsSection
        title={t('plate.grid.position', { defaultValue: 'Position' })}
      >
        <SettingsActions
          label={t('plate.grid.position', { defaultValue: 'Position' })}
        >
          <SettingsAction
            icon={<ArrowleftIcon />}
            isDisabled={index === 0}
            onPress={() => moveColumnBy(editor as any, columnPath(), -1)}
          >
            {t('plate.grid.moveLeft', { defaultValue: 'Move left' })}
          </SettingsAction>
          <SettingsAction
            icon={<ArrowrightIcon />}
            isDisabled={index >= total - 1}
            onPress={() => moveColumnBy(editor as any, columnPath(), 1)}
          >
            {t('plate.grid.moveRight', { defaultValue: 'Move right' })}
          </SettingsAction>
        </SettingsActions>
      </SettingsSection>

      <SettingsSection
        title={t('plate.grid.addColumn', { defaultValue: 'Add a column' })}
      >
        <SettingsActions
          label={t('plate.grid.addColumn', { defaultValue: 'Add a column' })}
        >
          <SettingsAction
            icon={<ColumnbeforeIcon />}
            isDisabled={full}
            aria-label={t('plate.grid.addBefore', {
              defaultValue: 'Add column before',
            })}
            onPress={() =>
              addColumnAt(editor as any, gridPath(), columnPath().at(-1) ?? 0)
            }
          >
            {t('plate.grid.before', { defaultValue: 'Before' })}
          </SettingsAction>
          <SettingsAction
            icon={<ColumnafterIcon />}
            isDisabled={full}
            aria-label={t('plate.grid.addAfter', {
              defaultValue: 'Add column after',
            })}
            onPress={() =>
              addColumnAt(
                editor as any,
                gridPath(),
                (columnPath().at(-1) ?? 0) + 1,
              )
            }
          >
            {t('plate.grid.after', { defaultValue: 'After' })}
          </SettingsAction>
        </SettingsActions>
        {full && (
          <p className={hintClass}>
            {t('plate.grid.fullHint', {
              defaultValue: 'A grid has at most {{max}} columns.',
              max: maxColumns,
            })}
          </p>
        )}
      </SettingsSection>

      <SettingsSection
        title={t('plate.grid.column', { defaultValue: 'Column' })}
      >
        <SettingsActions
          label={t('plate.grid.columnActions', {
            defaultValue: 'Column actions',
          })}
        >
          <SettingsAction
            icon={<CopyIcon />}
            isDisabled={full}
            onPress={() => duplicateColumn(editor as any, columnPath())}
          >
            {t('plate.grid.duplicateColumn', {
              defaultValue: 'Duplicate column',
            })}
          </SettingsAction>
          {canClear && (
            <SettingsAction
              icon={<EraserIcon />}
              onPress={() => clearColumn(editor as any, columnPath())}
            >
              {t('plate.grid.clearColumn', { defaultValue: 'Clear column' })}
            </SettingsAction>
          )}
          <SettingsAction
            icon={<BinIcon />}
            destructive
            isDisabled={total <= 1}
            onPress={() => deleteColumn(editor as any, columnPath())}
          >
            {t('plate.grid.deleteColumn', { defaultValue: 'Delete column' })}
          </SettingsAction>
        </SettingsActions>
        {total <= 1 && (
          <p className={hintClass}>
            {t('plate.grid.deleteOnly', {
              defaultValue: 'A grid needs at least one column',
            })}
          </p>
        )}
      </SettingsSection>
    </div>
  );
}

/** The grid's settings form, as its selection level declares it. */
export function GridSettingsLevelForm({ node, path }: NodeSettingsProps) {
  return <GridSettings grid={node as TGridElement} path={path} />;
}

/** A column's settings form, as its selection level declares it. */
export function GridColumnSettingsLevelForm({ node, path }: NodeSettingsProps) {
  return <GridColumnSettings column={node as TGridColumnElement} path={path} />;
}
