import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SearchDateRange, SearchFacetTemplateProps } from '@plone/types';
import { getRangeNames } from '../address';

/** How long to wait for the rest of a date, in milliseconds. */
const TYPING_TIME = 800;

/** A date that is complete: while typing its year, it's `0002-01-01`. */
const isComplete = (day: string) => !day || day >= '1000';

/**
 * The first and the last day of a filter by date. One of them is enough. It
 * searches when the visitor leaves the field or stops typing, and not for
 * each part of a date.
 */
const DateRangeFacet = ({
  facet,
  value,
  onChange,
  formId,
}: SearchFacetTemplateProps) => {
  const { t } = useTranslation();
  const chosen = value as SearchDateRange;
  const [typed, setTyped] = useState(chosen);
  const [shown, setShown] = useState(chosen);
  if (shown.from !== chosen.from || shown.to !== chosen.to) {
    setShown(chosen);
    setTyped(chosen);
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (next: SearchDateRange) => {
    clearTimeout(timer.current);
    const isNew = next.from !== chosen.from || next.to !== chosen.to;
    if (isNew && isComplete(next.from) && isComplete(next.to)) onChange(next);
  };
  const names = getRangeNames(facet.name, facet.field);

  return (
    <div className="block-search__range">
      {(['from', 'to'] as const).map((end) => (
        <label key={end} className="block-search__range-end">
          {t(`blocks.search.${end}`)}
          <input
            type="date"
            className="block-search__control"
            form={formId}
            name={names[end]}
            value={typed[end]}
            onChange={(event) => {
              const next = { ...typed, [end]: event.target.value };
              setTyped(next);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => search(next), TYPING_TIME);
            }}
            onBlur={() => search(typed)}
          />
        </label>
      ))}
    </div>
  );
};

export default DateRangeFacet;
