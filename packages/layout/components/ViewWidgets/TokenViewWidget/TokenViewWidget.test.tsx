import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TokenViewWidget } from './TokenViewWidget';

describe('TokenViewWidget', () => {
  it('renders each tag as a label', () => {
    render(<TokenViewWidget value={['data', 'open']} />);

    expect(screen.getByText('data')).toHaveClass('label');
    expect(screen.getByText('open')).toHaveClass('label');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<TokenViewWidget value={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
