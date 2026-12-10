import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ObjectViewWidget } from './ObjectViewWidget';

describe('ObjectViewWidget', () => {
  it('renders nothing', () => {
    const { container } = render(<ObjectViewWidget value={{ a: 1 }} />);

    expect(container).toBeEmptyDOMElement();
  });
});
