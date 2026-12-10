import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StaticTextViewWidget } from './StaticTextViewWidget';

describe('StaticTextViewWidget', () => {
  it('renders the HTML of the text', () => {
    render(<StaticTextViewWidget value={{ data: '<em>Note</em>' }} />);

    expect(screen.getByText('Note').tagName).toBe('EM');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<StaticTextViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
