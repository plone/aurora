import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UrlViewWidget } from './UrlViewWidget';

describe('UrlViewWidget', () => {
  it('renders a link to the URL', () => {
    render(<UrlViewWidget value="https://plone.org" />);

    expect(
      screen.getByRole('link', { name: 'https://plone.org' }),
    ).toHaveAttribute('href', 'https://plone.org');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<UrlViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
