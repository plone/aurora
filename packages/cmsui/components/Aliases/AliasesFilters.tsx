import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { parseDate, type CalendarDate } from '@internationalized/date';
import {
  Button,
  DatePicker,
  Radio,
  RadioGroup,
  TextField,
} from '@plone/quanta';
import type { AliasesFilterValues } from './types';

export type AliasesFiltersProps = {
  values: AliasesFilterValues;
  filterByDateRange: boolean;
  onFilter: (values: AliasesFilterValues) => void;
};

const toCalendarDate = (value: string) => {
  try {
    return value ? parseDate(value) : null;
  } catch {
    return null;
  }
};

export function AliasesFilters({
  values,
  filterByDateRange,
  onFilter,
}: AliasesFiltersProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(values.query);
  const [manual, setManual] = useState(values.manual);
  const [createdBefore, setCreatedBefore] = useState<CalendarDate | null>(
    toCalendarDate(values.createdBefore),
  );
  const [createdAfter, setCreatedAfter] = useState<CalendarDate | null>(
    toCalendarDate(values.createdAfter),
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onFilter({
      query: query.trim(),
      manual,
      createdBefore: createdBefore?.toString() ?? '',
      createdAfter: filterByDateRange ? (createdAfter?.toString() ?? '') : '',
    });
  };

  return (
    <form
      role="search"
      aria-label={t('cmsui.urlManagement.filters')}
      onSubmit={onSubmit}
      className="aliases-filters flex flex-col gap-5"
    >
      <TextField
        label={t('cmsui.urlManagement.filterByPath')}
        placeholder={t('cmsui.urlManagement.pathPlaceholder')}
        value={query}
        onChange={setQuery}
        className="max-w-[560px]"
      />
      <RadioGroup
        label={t('cmsui.urlManagement.manualOrAutomatic')}
        orientation="horizontal"
        value={manual}
        onChange={(value) => setManual(value as AliasesFilterValues['manual'])}
      >
        <Radio value="">{t('cmsui.urlManagement.both')}</Radio>
        <Radio value="no">{t('cmsui.urlManagement.automatically')}</Radio>
        <Radio value="yes">{t('cmsui.urlManagement.manually')}</Radio>
      </RadioGroup>
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        {filterByDateRange && (
          <DatePicker
            label={t('cmsui.urlManagement.createdAfter')}
            value={createdAfter}
            onChange={setCreatedAfter}
          />
        )}
        <DatePicker
          label={t('cmsui.urlManagement.createdBefore')}
          value={createdBefore}
          onChange={setCreatedBefore}
        />
      </div>
      <div>
        <Button type="submit" variant="primary" accent>
          {t('cmsui.urlManagement.filter')}
        </Button>
      </div>
    </form>
  );
}
