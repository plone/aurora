import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmailViewWidget } from './EmailViewWidget';

describe('EmailViewWidget', () => {
  it('renders a link to write to the address', () => {
    render(<EmailViewWidget value="info@example.com" />);

    expect(
      screen.getByRole('link', { name: 'info@example.com' }),
    ).toHaveAttribute('href', 'mailto:info@example.com');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<EmailViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
