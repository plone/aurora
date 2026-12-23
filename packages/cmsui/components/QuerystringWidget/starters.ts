import type {
  FieldMetadata,
  QuerystringValue,
  SortField,
} from './QuerystringWidgetContext';

const OPERATION = 'plone.app.querystring.operation';

/** A query to start a listing from, for the common cases. */
export interface Starter {
  /** Its message is `cmsui.widgets.querystring.starters.<id>`. */
  id: 'here' | 'news' | 'events';
  value: QuerystringValue;
}

export const STARTERS: Starter[] = [
  {
    // The relative path "." is the edited page, in Plone and in Nick.
    id: 'here',
    value: {
      query: [{ i: 'path', o: `${OPERATION}.string.relativePath`, v: '.' }],
      depth: 1,
      sort_on: 'getObjPositionInParent',
      sort_order: 'ascending',
    },
  },
  {
    id: 'news',
    value: {
      query: [
        { i: 'portal_type', o: `${OPERATION}.selection.any`, v: ['News Item'] },
      ],
      sort_on: 'effective',
      sort_order: 'descending',
    },
  },
  {
    id: 'events',
    value: {
      query: [
        { i: 'portal_type', o: `${OPERATION}.selection.any`, v: ['Event'] },
        { i: 'start', o: `${OPERATION}.date.afterToday`, v: '' },
      ],
      sort_on: 'start',
      sort_order: 'ascending',
    },
  },
];

/**
 * The starters the site can run: each of their criteria has its index, its
 * operator and its values, and they sort on a sortable index. A site without
 * events has no "Upcoming events". A starter whose sort is missing still
 * applies, without the sort.
 */
export function availableStarters(
  fields: FieldMetadata[],
  sortFields: SortField[],
): Starter[] {
  return STARTERS.filter(({ value }) =>
    (value.query ?? []).every((criterion) => {
      const field = fields.find((f) => f.name === criterion.i);
      if (!field?.operators.some((op) => op.value === criterion.o))
        return false;
      if (!Array.isArray(criterion.v) || !field.valueOptions) return true;
      return criterion.v.every((v) =>
        field.valueOptions!.some((option) => option.value === v),
      );
    }),
  ).map((starter) =>
    sortFields.some((field) => field.value === starter.value.sort_on)
      ? starter
      : {
          ...starter,
          value: {
            ...starter.value,
            sort_on: undefined,
            sort_order: undefined,
          },
        },
  );
}
