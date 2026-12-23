import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ArrayViewWidget } from './ArrayViewWidget';

describe('ArrayViewWidget', () => {
  it('renders the titles of the terms, separated by commas', () => {
    const { container } = render(
      <ArrayViewWidget
        value={[{ token: 'a', title: 'Apple' }, { token: 'b' }, 'cherry']}
      />,
    );

    expect(container).toHaveTextContent('Apple, b, cherry');
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<ArrayViewWidget value={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
