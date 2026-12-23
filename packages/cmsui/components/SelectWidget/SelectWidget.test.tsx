import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SelectWidget, type SelectWidgetProps } from './SelectWidget';

const renderSelect = (props: Partial<SelectWidgetProps> = {}) =>
  render(
    <SelectWidget
      name="variation"
      label="Variation"
      onChange={vi.fn()}
      choices={[
        ['default', 'Default'],
        ['summary', 'Summary'],
      ]}
      {...props}
    />,
  );

const options = () => {
  fireEvent.click(screen.getByRole('button'));
  return screen.getAllByRole('option').map((option) => option.textContent);
};

describe('SelectWidget', () => {
  it('shows the default of a field that has no value yet', () => {
    renderSelect({ defaultValue: 'default' });
    expect(screen.getByRole('button')).toHaveTextContent('Default');
  });

  it('shows no default once the field was emptied', () => {
    renderSelect({ defaultValue: 'default', value: null });
    expect(screen.getByRole('button')).not.toHaveTextContent('Default');
  });

  it('offers no value, unless the schema says there always is one', () => {
    const { unmount } = renderSelect();
    expect(options()).toHaveLength(3);
    unmount();

    renderSelect({ schema: { noValueOption: false } });
    expect(options()).toEqual(['Default', 'Summary']);
  });

  it('shows a stored value that is no longer an option', () => {
    renderSelect({ defaultValue: 'default', value: 'imageGallery' });
    expect(screen.getByRole('button')).toHaveTextContent('imageGallery');
  });
});
