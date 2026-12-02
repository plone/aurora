import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CriterionValue } from './QuerystringWidget';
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

function Controlled({ initial }: { initial: QueryCriterion }) {
  const [criterion, setCriterion] = useState(initial);
  return (
    <>
      <CriterionValue
        criterion={criterion}
        field={portalType}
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
