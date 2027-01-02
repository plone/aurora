import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { MultiSelect, Select, SelectItem } from '@plone/quanta';
import type { FormWidgetProps, QuerystringParameter } from '@plone/types';
import {
  getSortLabel,
  getSortOptions,
  getSortTitle,
  type PartialIndexes,
} from '@plone/blocks/Search/indexes';
import { useWidgetForm } from '../ObjectWidget/useWidgetForm';
import { useQuerystringIndexes } from '../QuerystringWidget/useQuerystringIndexes';
import { SettingsGroup } from './SettingsGroup';
import { useFormValue } from './useFormValue';

const KEY = 'cmsui.widgets.searchBlock.order';
const NO_ORDER = '--NO-ORDER--';

/**
 * The order of a search block: the one it starts with, which its
 * `querystring` stores, and the fields that visitors can sort by, which are
 * the value of the widget. Registered as `widget: 'search_order'`.
 */
export function SearchOrderWidget({
  name,
  value,
  onChange,
  disabled,
  readOnly,
}: FormWidgetProps<string[] | null>) {
  const { t } = useTranslation();
  const indexes = useQuerystringIndexes().indexes as PartialIndexes;
  const form = useWidgetForm({ name, value: value ?? null, onChange });
  const [querystring, setQuerystring] = useFormValue<QuerystringParameter>(
    form,
    'querystring',
  );
  const isDisabled = !!disabled || !!readOnly;
  const { sort_on: sortOn, sort_order: sortOrder } = querystring ?? {};

  const names = useMemo(
    () =>
      Object.entries(indexes)
        .filter(([, index]) => index?.sortable)
        .map(([id]) => id)
        .sort((a, b) =>
          getSortTitle(a, indexes).localeCompare(getSortTitle(b, indexes)),
        ),
    [indexes],
  );
  // An order that the site doesn't offer any more stays until it's changed.
  const orders = getSortOptions(
    sortOn && !names.includes(sortOn) ? [sortOn, ...names] : names,
    indexes,
  );
  const toItem = (id: string) => ({ id, name: getSortTitle(id, indexes) });

  const changeOrder = (key: string) => {
    const next = { ...querystring } as QuerystringParameter;
    delete next.sort_on;
    delete next.sort_order;
    if (key !== NO_ORDER) {
      next.sort_on = key.replace(/^-/, '');
      next.sort_order = key.startsWith('-') ? 'descending' : 'ascending';
    }
    setQuerystring(next);
  };

  return (
    <SettingsGroup title={t(`${KEY}.title`)}>
      <Select
        label={t(`${KEY}.start`)}
        description={t(`${KEY}.startDescription`)}
        selectedKey={
          sortOn
            ? `${sortOrder === 'descending' ? '-' : ''}${sortOn}`
            : NO_ORDER
        }
        onSelectionChange={(key) => key && changeOrder(String(key))}
        isDisabled={isDisabled}
      >
        <SelectItem id={NO_ORDER}>{t(`${KEY}.none`)}</SelectItem>
        {orders.map((option) => (
          <SelectItem key={option.value} id={option.value}>
            {getSortLabel(option, t as any, true)}
          </SelectItem>
        ))}
      </Select>
      <MultiSelect
        label={t(`${KEY}.choices`)}
        description={t(`${KEY}.choicesDescription`)}
        items={names.map(toItem)}
        value={(Array.isArray(value) ? value : []).map(toItem)}
        onChange={(items) => onChange(items.map(({ id }) => id))}
        isDisabled={isDisabled}
      />
    </SettingsGroup>
  );
}

SearchOrderWidget.displayName = 'SearchOrderWidget';
