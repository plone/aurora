import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DescriptionViewWidget } from './DescriptionViewWidget';

describe('DescriptionViewWidget', () => {
  it('renders the summary as the document description', () => {
    render(<DescriptionViewWidget value="A summary." />);

    const description = screen.getByText('A summary.');
    expect(description.tagName).toBe('P');
    expect(description).toHaveClass('documentDescription');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<DescriptionViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
