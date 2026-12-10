import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TitleViewWidget } from './TitleViewWidget';

describe('TitleViewWidget', () => {
  it('renders the title as the page heading', () => {
    render(<TitleViewWidget value="My page" />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'My page' }),
    ).toHaveClass('documentFirstHeading');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<TitleViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
