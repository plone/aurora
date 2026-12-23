import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseDate, type CalendarDate } from '@internationalized/date';
import {
  Button,
  DatePicker,
  Dialog,
  DialogTrigger,
  Popover,
  SearchField,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import type { AliasesFilterValues } from './types';

/** How long to wait after the last key before searching. */
const SEARCH_DELAY = 300;

export type AliasesFiltersProps = {
  values: AliasesFilterValues;
  /** The backend filters by a date range, not only by "created before". */
  filterByDateRange: boolean;
  /** `replace` is set while typing, to not fill the browser history. */
  onFilter: (
    values: AliasesFilterValues,
    options?: { replace?: boolean },
  ) => void;
};

const toCalendarDate = (value: string) => {
  try {
    return value ? parseDate(value) : null;
  } catch {
    return null;
  }
};

/** The filters of the list. They apply as soon as they change. */
export function AliasesFilters({
  values,
  filterByDateRange,
  onFilter,
}: AliasesFiltersProps) {
  const { t } = useTranslation();

  return (
    <div
      role="search"
      aria-label={t('cmsui.urlManagement.filters')}
      className="aliases-filters flex flex-wrap items-end gap-x-4 gap-y-3"
    >
      <PathFilter
        value={values.query}
        onChange={(query) => onFilter({ ...values, query }, { replace: true })}
      />
      <div className="flex flex-col gap-1">
        <span
          id="aliases-origin"
          className="text-xs leading-[18px] font-medium text-quanta-pigeon"
        >
          {t('cmsui.urlManagement.origin')}
        </span>
        <ToggleButtonGroup
          aria-labelledby="aliases-origin"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[values.manual || 'all']}
          onSelectionChange={(keys) => {
            const [key] = [...keys];
            onFilter({
              ...values,
              manual: key === 'yes' || key === 'no' ? key : '',
            });
          }}
          className="h-12"
        >
          <ToggleButton id="all">{t('cmsui.urlManagement.all')}</ToggleButton>
          <ToggleButton id="yes">
            {t('cmsui.urlManagement.manual')}
          </ToggleButton>
          <ToggleButton id="no">
            {t('cmsui.urlManagement.automatic')}
          </ToggleButton>
        </ToggleButtonGroup>
      </div>
      <DateFilter
        values={values}
        filterByDateRange={filterByDateRange}
        onChange={(dates) => onFilter({ ...values, ...dates })}
      />
    </div>
  );
}

function PathFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (query: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  /** The last search that was asked for. */
  const asked = useRef(value);
  const latestOnChange = useRef(onChange);

  useEffect(() => {
    latestOnChange.current = onChange;
  });

  const search = (query: string) => {
    if (query === asked.current) return;
    asked.current = query;
    latestOnChange.current(query);
  };

  // It changed from outside, for example with the browser's back button.
  useEffect(() => {
    if (value === asked.current) return;
    asked.current = value;
    setText(value);
  }, [value]);

  useEffect(() => {
    const timeout = setTimeout(() => search(text.trim()), SEARCH_DELAY);
    return () => clearTimeout(timeout);
  }, [text]);

  return (
    <SearchField
      label={t('cmsui.urlManagement.filterByPath')}
      placeholder={t('cmsui.urlManagement.pathPlaceholder')}
      value={text}
      onChange={setText}
      onSubmit={(submitted) => search(submitted.trim())}
      className={`
        w-full
        sm:max-w-xs
      `}
    />
  );
}

function DateFilter({
  values,
  filterByDateRange,
  onChange,
}: {
  values: AliasesFilterValues;
  filterByDateRange: boolean;
  onChange: (
    dates: Pick<AliasesFilterValues, 'createdAfter' | 'createdBefore'>,
  ) => void;
}) {
  const { t, i18n } = useTranslation();
  const after = filterByDateRange ? toCalendarDate(values.createdAfter) : null;
  const before = toCalendarDate(values.createdBefore);
  // Days have no time zone: UTC shows the same one everywhere.
  const format = (date: CalendarDate) =>
    new Intl.DateTimeFormat(i18n.language, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(date.toDate('UTC'));

  const label =
    [
      after && `${t('cmsui.urlManagement.createdAfter')} ${format(after)}`,
      before && `${t('cmsui.urlManagement.createdBefore')} ${format(before)}`,
    ]
      .filter(Boolean)
      .join(' · ') || t('cmsui.urlManagement.anyDate');

  return (
    <div className="flex flex-col gap-1">
      <span
        id="aliases-date"
        className="text-xs leading-[18px] font-medium text-quanta-pigeon"
      >
        {t('cmsui.urlManagement.creationDate')}
      </span>
      <DialogTrigger>
        <Button
          id="aliases-date-button"
          aria-labelledby="aliases-date aliases-date-button"
          accent
          className={`
            min-h-12 text-sm
            ${after || before ? 'bg-quanta-arctic text-quanta-royal' : ''}
          `}
        >
          {label}
        </Button>
        <Popover placement="bottom start">
          <Dialog aria-labelledby="aliases-date">
            {({ close }) => (
              <DateForm
                after={after}
                before={before}
                filterByDateRange={filterByDateRange}
                onApply={(dates) => {
                  onChange(dates);
                  close();
                }}
              />
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>
    </div>
  );
}

function DateForm({
  after,
  before,
  filterByDateRange,
  onApply,
}: {
  after: CalendarDate | null;
  before: CalendarDate | null;
  filterByDateRange: boolean;
  onApply: (
    dates: Pick<AliasesFilterValues, 'createdAfter' | 'createdBefore'>,
  ) => void;
}) {
  const { t } = useTranslation();
  const [createdAfter, setCreatedAfter] = useState(after);
  const [createdBefore, setCreatedBefore] = useState(before);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onApply({
          createdAfter: createdAfter?.toString() ?? '',
          createdBefore: createdBefore?.toString() ?? '',
        });
      }}
    >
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
      <div className="flex justify-end gap-2">
        <Button
          variant="neutral"
          isDisabled={!after && !before}
          onPress={() => onApply({ createdAfter: '', createdBefore: '' })}
        >
          {t('cmsui.urlManagement.clear')}
        </Button>
        <Button type="submit" variant="primary" accent>
          {t('cmsui.urlManagement.apply')}
        </Button>
      </div>
    </form>
  );
}
