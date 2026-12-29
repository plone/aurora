/**
 * Sorting and filtering controls of tables in the view. Rendered by
 * `table-node-static.tsx`, styled in `styles/content.css`.
 */
import { Button, Input, SearchField } from 'react-aria-components';
import { ArrowDown, ArrowUp, ArrowUpDown, XIcon } from 'lucide-react';

import type { TranslateFunction } from '../i18n';
import type { SortDirection } from './table-sort';

/** Sort button in a header cell: none → ascending → descending → none. */
export function SortButton({
  column,
  direction,
  onPress,
  t,
}: {
  column: string;
  direction: SortDirection | null;
  onPress: () => void;
  t: TranslateFunction;
}) {
  const Icon =
    direction === 'ascending'
      ? ArrowUp
      : direction === 'descending'
        ? ArrowDown
        : ArrowUpDown;
  return (
    <Button
      className="block-table__sort"
      data-active={direction ? 'true' : undefined}
      aria-label={t('plate.table.sortBy', {
        defaultValue: 'Sort by {{column}}',
        column,
        // React escapes the label; i18next would too.
        interpolation: { escapeValue: false },
      })}
      onPress={onPress}
    >
      <Icon aria-hidden />
    </Button>
  );
}

/** Filter field above a table, with the number of matching rows. */
export function TableFilterField({
  value,
  onChange,
  shown,
  total,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  shown: number;
  total: number;
  t: TranslateFunction;
}) {
  return (
    <div className="block-table__filter">
      <SearchField
        className="block-table__filter-field"
        aria-label={t('plate.table.filterTable', {
          defaultValue: 'Filter table',
        })}
        value={value}
        onChange={onChange}
      >
        <Input
          className="block-table__filter-input"
          placeholder={t('plate.table.filterRows', {
            defaultValue: 'Filter rows…',
          })}
        />
        <Button
          className="block-table__filter-clear"
          aria-label={t('plate.table.clearFilter', {
            defaultValue: 'Clear filter',
          })}
        >
          <XIcon aria-hidden />
        </Button>
      </SearchField>
      {value && (
        <span className="block-table__filter-count" aria-live="polite">
          {t('plate.table.rowCount', {
            defaultValue: '{{shown}} of {{total}} rows',
            shown,
            total,
          })}
        </span>
      )}
    </div>
  );
}
