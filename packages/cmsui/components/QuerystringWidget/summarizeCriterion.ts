import type { FieldMetadata, QueryCriterion } from './QuerystringWidgetContext';

/** A criterion as the editor reads it: "Type · Matches any of · Page, Event". */
export interface CriterionSummary {
  /** The title of the criterion's index, or its name if it is unknown. */
  field: string;
  /** The title of the operator, or its id if it is unknown. */
  operator: string;
  /** The values, with the titles of their vocabulary and dates formatted. */
  values: string[];
  /** Whether the operator takes a value, unlike "Today" or "Current user". */
  takesValue: boolean;
}

export const asList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map(String)
    : value === undefined || value === null || value === ''
      ? []
      : [String(value)];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

/**
 * Summarizes a criterion for its row. Plone gives the operators that take
 * no value the widget `null`; an operator without a known widget is read as
 * taking one.
 */
export function summarizeCriterion(
  criterion: QueryCriterion,
  field: FieldMetadata | undefined,
  formatDate: (value: string) => string = (value) => value,
  /** The name of the edited page, for a relative path of ".". */
  thisPage = '.',
): CriterionSummary {
  const operator = field?.operators.find((op) => op.value === criterion.o);
  const takesValue = operator?.widget !== null;
  const titles = new Map(
    (field?.valueOptions ?? []).map((option) => [option.value, option.label]),
  );

  const values = takesValue
    ? asList(criterion.v)
        .filter((value) => value.trim() !== '')
        .map((value) =>
          criterion.o.endsWith('.string.relativePath') && value === '.'
            ? thisPage
            : titles.has(value)
              ? titles.get(value)!
              : field?.valueType === 'date' && ISO_DATE.test(value)
                ? formatDate(value)
                : value,
        )
    : [];

  return {
    field: field?.title ?? criterion.i,
    operator: operator?.label ?? criterion.o,
    values,
    takesValue,
  };
}

/** Formats a stored date (`2026-12-04`) in the editor's language. */
export function dateFormatter(language: string) {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat(language, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });
  } catch {
    format = new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });
  }
  return (value: string) => {
    const date = new Date(value.slice(0, 10));
    return Number.isNaN(date.getTime()) ? value : format.format(date);
  };
}
