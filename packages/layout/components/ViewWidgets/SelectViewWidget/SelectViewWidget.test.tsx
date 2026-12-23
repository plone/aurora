import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SelectViewWidget } from './SelectViewWidget';

describe('SelectViewWidget', () => {
  it('renders the title of the term, or its token', () => {
    const { rerender } = render(
      <SelectViewWidget value={{ token: 'red', title: 'Red' }} />,
    );
    expect(screen.getByText('Red')).toHaveClass('select', 'widget');

    rerender(<SelectViewWidget value={{ token: 'blue' }} />);
    expect(screen.getByText('blue')).toBeInTheDocument();
  });

  it('renders nothing without a value', () => {
    const { container } = render(<SelectViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
