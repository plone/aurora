import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RelationViewWidget } from './RelationViewWidget';

describe('RelationViewWidget', () => {
  it('renders a link to the related item', () => {
    render(
      <RelationViewWidget
        value={{
          '@id': '/en/a',
          '@type': 'Document',
          title: 'Page A',
          description: 'The first page.',
          review_state: 'published',
        }}
      />,
    );

    const link = screen.getByRole('link', { name: 'Page A' });
    expect(link).toHaveAttribute('href', '/en/a');
    // The description is the tooltip of the link's text.
    expect(screen.getByTitle('The first page.')).toHaveTextContent('Page A');
    expect(link).toHaveClass('relation', 'Document', 'published');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<RelationViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
