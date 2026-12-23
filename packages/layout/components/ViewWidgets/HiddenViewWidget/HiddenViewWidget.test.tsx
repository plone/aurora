import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HiddenViewWidget } from './HiddenViewWidget';

describe('HiddenViewWidget', () => {
  it('renders nothing', () => {
    const { container } = render(<HiddenViewWidget value="hidden" />);

    expect(container).toBeEmptyDOMElement();
  });
});
