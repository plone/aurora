import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CriterionValue, valueKind } from './QuerystringWidget';
import {
  transformBackendIndexes,
  type FieldMetadata,
  type QueryCriterion,
} from './QuerystringWidgetContext';

const ANY = 'plone.app.querystring.operation.selection.any';
const IS = 'plone.app.querystring.operation.selection.is';

const portalType: FieldMetadata = {
  name: 'portal_type',
  title: 'Type',
  operators: [
    { value: ANY, label: 'Matches any of', widget: 'MultipleSelectionWidget' },
    { value: IS, label: 'Is', widget: 'SelectionWidget' },
  ],
  valueType: 'select',
  valueOptions: [
    { value: 'Document', label: 'Page' },
    { value: 'News Item', label: 'News Item' },
    { value: 'Image', label: 'Image' },
  ],
};

function Controlled({
  initial,
  field = portalType,
}: {
  initial: QueryCriterion;
  field?: FieldMetadata;
}) {
  const [criterion, setCriterion] = useState(initial);
  return (
    <>
      <CriterionValue
        criterion={criterion}
        field={field}
        label="Value"
        disabled={false}
        onChange={(v) => setCriterion({ ...criterion, v })}
      />
      <output>{JSON.stringify(criterion.v)}</output>
    </>
  );
}

const stored = () => JSON.parse(document.querySelector('output')!.textContent!);

describe('CriterionValue', () => {
  it('shows every value of a "Matches any of" criterion stored by Volto', () => {
    render(
      <Controlled
        initial={{ i: 'portal_type', o: ANY, v: ['Document', 'Image'] }}
      />,
    );

    const tags = screen.getByRole('grid', { name: 'Value' });
    expect(tags).toHaveTextContent('Page');
    expect(tags).toHaveTextContent('Image');
  });

  it('adds a value to the list', () => {
    render(
      <Controlled initial={{ i: 'portal_type', o: ANY, v: ['Document'] }} />,
    );

    const input = screen.getByRole('combobox', { name: 'Value' });
    fireEvent.change(input, { target: { value: 'News' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(stored()).toEqual(['Document', 'News Item']);
  });

  it('removes a value from the list', () => {
    render(
      <Controlled
        initial={{ i: 'portal_type', o: ANY, v: ['Document', 'Image'] }}
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: /remove/i })[0]);
    expect(stored()).toEqual(['Image']);
  });

  it('reads a single value saved as a string as a list of one', () => {
    render(
      <Controlled initial={{ i: 'portal_type', o: ANY, v: 'Document' }} />,
    );

    expect(screen.getByRole('grid', { name: 'Value' })).toHaveTextContent(
      'Page',
    );
  });

  it('uses a single select for a "SelectionWidget" operator', () => {
    render(<Controlled initial={{ i: 'portal_type', o: IS, v: 'Image' }} />);

    expect(screen.queryByRole('grid', { name: 'Value' })).toBeNull();
    expect(screen.getByRole('button', { name: /Image/ })).toBeInTheDocument();
  });
});

describe('transformBackendIndexes', () => {
  it("keeps each operator's widget", () => {
    const [field] = transformBackendIndexes({
      portal_type: {
        title: 'Type',
        enabled: true,
        sortable: false,
        group: 'Metadata',
        operators: {
          [ANY]: { title: 'Matches any of', widget: 'MultipleSelectionWidget' },
        },
        values: { Document: { title: 'Page' } },
      } as any,
    });

    expect(field.operators).toEqual([
      {
        value: ANY,
        label: 'Matches any of',
        widget: 'MultipleSelectionWidget',
      },
    ]);
  });
});

const DATE = 'plone.app.querystring.operation.date';
const created: FieldMetadata = {
  name: 'created',
  title: 'Creation date',
  operators: [
    { value: `${DATE}.lessThan`, label: 'Before date', widget: 'DateWidget' },
    {
      value: `${DATE}.between`,
      label: 'Between dates',
      widget: 'DateRangeWidget',
    },
    {
      value: `${DATE}.largerThanRelativeDate`,
      label: 'Within last',
      widget: 'RelativeDateWidget',
    },
    { value: `${DATE}.today`, label: 'Today', widget: null },
  ],
  valueType: 'date',
};
const tags: FieldMetadata = {
  name: 'Subject',
  title: 'Tag',
  operators: [
    { value: ANY, label: 'Matches any of', widget: 'MultipleSelectionWidget' },
  ],
  valueType: 'select',
};

describe('valueKind', () => {
  it.each([
    [created, `${DATE}.lessThan`, 'date'],
    [created, `${DATE}.between`, 'dateRange'],
    [created, `${DATE}.largerThanRelativeDate`, 'days'],
    [created, `${DATE}.today`, 'none'],
    [portalType, ANY, 'list'],
    [portalType, IS, 'choice'],
    [tags, ANY, 'list'],
    [created, 'an.unknown.operator', 'date'],
  ] as const)('reads %#: %s', (field, operator, kind) => {
    expect(valueKind(field, operator)).toBe(kind);
  });
});

describe('CriterionValue by operator', () => {
  it('takes two dates for "Between dates", stored as a list', () => {
    render(
      <Controlled
        field={created}
        initial={{ i: 'created', o: `${DATE}.between`, v: '' }}
      />,
    );
    fireEvent.change(screen.getByLabelText('cmsui.widgets.querystring.from'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText('cmsui.widgets.querystring.to'), {
      target: { value: '2026-03-31' },
    });
    expect(stored()).toEqual(['2026-01-01', '2026-03-31']);
    expect(screen.getByRole('group', { name: 'Value' })).toBeTruthy();
  });

  it('takes a number of days for a relative date', () => {
    render(
      <Controlled
        field={created}
        initial={{ i: 'created', o: `${DATE}.largerThanRelativeDate`, v: '' }}
      />,
    );
    const days = screen.getByLabelText('Value');
    expect(days.getAttribute('type')).toBe('number');
    fireEvent.change(days, { target: { value: '7' } });
    expect(stored()).toBe('7');
  });

  it('takes no value for an operator without a widget', () => {
    render(
      <Controlled
        field={created}
        initial={{ i: 'created', o: `${DATE}.today`, v: '' }}
      />,
    );
    expect(screen.queryByLabelText('Value')).toBeNull();
  });

  it('takes typed values for a list without a vocabulary', () => {
    render(
      <Controlled field={tags} initial={{ i: 'Subject', o: ANY, v: [] }} />,
    );
    const input = screen.getByRole('combobox', { name: 'Value' });
    fireEvent.change(input, { target: { value: 'garden' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(stored()).toEqual(['garden']);
  });
});
