import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RelationsViewWidget } from './RelationsViewWidget';

describe('RelationsViewWidget', () => {
  it('renders the related items as a list of links', () => {
    render(
      <RelationsViewWidget
        value={[
          { '@id': '/en/a', '@type': 'Document', title: 'Page A' },
          { '@id': '/en/b', '@type': 'Document', title: 'Page B' },
        ]}
      />,
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Page B' })).toHaveAttribute(
      'href',
      '/en/b',
    );
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<RelationsViewWidget value={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
