import { describe, expect, it } from 'vitest';
import { dateFormatter, summarizeCriterion } from './summarizeCriterion';
import {
  transformSortableIndexes,
  type FieldMetadata,
} from './QuerystringWidgetContext';

const OPERATION = 'plone.app.querystring.operation';
const ANY = `${OPERATION}.selection.any`;
const CURRENT_USER = `${OPERATION}.string.currentUser`;
const BEFORE = `${OPERATION}.date.lessThan`;

const portalType: FieldMetadata = {
  name: 'portal_type',
  title: 'Type',
  operators: [
    { value: ANY, label: 'Matches any of', widget: 'MultipleSelectionWidget' },
  ],
  valueType: 'select',
  valueOptions: [
    { value: 'Document', label: 'Page' },
    { value: 'News Item', label: 'News Item' },
  ],
};

describe('summarizeCriterion', () => {
  it('reads the titles of the index, the operator and the values', () => {
    expect(
      summarizeCriterion(
        { i: 'portal_type', o: ANY, v: ['Document', 'News Item'] },
        portalType,
      ),
    ).toEqual({
      field: 'Type',
      operator: 'Matches any of',
      values: ['Page', 'News Item'],
      takesValue: true,
    });
  });

  it('reads a single value saved as a string', () => {
    expect(
      summarizeCriterion(
        { i: 'portal_type', o: ANY, v: 'Document' },
        portalType,
      ).values,
    ).toEqual(['Page']);
  });

  it('has no values for an operator without a widget', () => {
    const creator: FieldMetadata = {
      name: 'Creator',
      title: 'Creator',
      operators: [
        { value: CURRENT_USER, label: 'Current logged in user', widget: null },
      ],
    };
    const summary = summarizeCriterion(
      { i: 'Creator', o: CURRENT_USER, v: 'stale' },
      creator,
    );
    expect(summary.takesValue).toBe(false);
    expect(summary.values).toEqual([]);
  });

  it('leaves out empty values, so a missing value shows', () => {
    const summary = summarizeCriterion(
      { i: 'portal_type', o: ANY, v: '' },
      portalType,
    );
    expect(summary.takesValue).toBe(true);
    expect(summary.values).toEqual([]);
  });

  it('formats dates', () => {
    const created: FieldMetadata = {
      name: 'created',
      title: 'Creation date',
      operators: [
        { value: BEFORE, label: 'Before date', widget: 'DateWidget' },
      ],
      valueType: 'date',
    };
    expect(
      summarizeCriterion(
        { i: 'created', o: BEFORE, v: '2026-12-04' },
        created,
        dateFormatter('en'),
      ).values,
    ).toEqual(['Dec 4, 2026']);
  });

  it('falls back to the stored ids of an unknown index', () => {
    expect(
      summarizeCriterion({ i: 'gone', o: 'some.operation', v: 'x' }, undefined),
    ).toEqual({
      field: 'gone',
      operator: 'some.operation',
      values: ['x'],
      takesValue: true,
    });
  });
});

describe('transformSortableIndexes', () => {
  it('marks the date indexes, for "Newest first"', () => {
    const fields = transformSortableIndexes({
      sortable_title: {
        title: 'Sortable Title',
        enabled: false,
        sortable: true,
        operators: {},
      },
      effective: {
        title: 'Effective date',
        enabled: true,
        sortable: true,
        operators: {
          [BEFORE]: { title: 'Before date', widget: 'DateWidget' },
        },
      },
    } as any);
    expect(fields).toEqual([
      { value: 'effective', label: 'Effective date', isDate: true },
      { value: 'sortable_title', label: 'Sortable Title', isDate: false },
    ]);
  });
});

describe('summarizeCriterion with a relative path', () => {
  it('names the edited page for "."', () => {
    const path: FieldMetadata = {
      name: 'path',
      title: 'Location',
      operators: [
        {
          value: `${OPERATION}.string.relativePath`,
          label: 'Relative path',
          widget: 'RelativePathWidget',
        },
      ],
    };
    expect(
      summarizeCriterion(
        { i: 'path', o: `${OPERATION}.string.relativePath`, v: '.' },
        path,
        undefined,
        'this page',
      ).values,
    ).toEqual(['this page']);
  });
});

describe('summarizeCriterion of dates', () => {
  const created: FieldMetadata = {
    name: 'created',
    title: 'Creation date',
    operators: [
      {
        value: `${OPERATION}.date.between`,
        label: 'Between dates',
        widget: 'DateRangeWidget',
      },
      {
        value: `${OPERATION}.date.largerThanRelativeDate`,
        label: 'Within last',
        widget: 'RelativeDateWidget',
      },
    ],
    valueType: 'date',
  };
  const formatDate = dateFormatter('en');
  const formatDays = (count: number) => `${count} days`;

  it('reads a range of dates as one value', () => {
    expect(
      summarizeCriterion(
        {
          i: 'created',
          o: `${OPERATION}.date.between`,
          v: ['2026-01-01', '2026-03-31'],
        },
        created,
        formatDate,
      ).values,
    ).toEqual(['Jan 1, 2026 – Mar 31, 2026']);
  });

  it('has no value for a range without both of its dates', () => {
    expect(
      summarizeCriterion(
        { i: 'created', o: `${OPERATION}.date.between`, v: ['2026-01-01', ''] },
        created,
        formatDate,
      ).values,
    ).toEqual([]);
  });

  it('reads a relative date as a number of days', () => {
    expect(
      summarizeCriterion(
        { i: 'created', o: `${OPERATION}.date.largerThanRelativeDate`, v: '7' },
        created,
        formatDate,
        '.',
        formatDays,
      ).values,
    ).toEqual(['7 days']);
  });
});
