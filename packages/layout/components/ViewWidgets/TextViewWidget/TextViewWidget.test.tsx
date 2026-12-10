import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TextViewWidget } from './TextViewWidget';

describe('TextViewWidget', () => {
  it('renders the text, with its line breaks', () => {
    render(<TextViewWidget value={'One\nTwo'} />);

    const text = screen.getByText(/One/);
    expect(text).toHaveClass('text', 'widget');
    expect(text).toHaveStyle({ whiteSpace: 'pre-wrap' });
  });

  it('renders the text through the children function', () => {
    render(
      <TextViewWidget value="hello">
        {(text) => <strong>{text.toUpperCase()}</strong>}
      </TextViewWidget>,
    );

    expect(screen.getByText('HELLO').tagName).toBe('STRONG');
  });

  it('renders a number, zero included', () => {
    render(<TextViewWidget value={0} />);

    expect(screen.getByText('0')).toHaveClass('text', 'widget');
  });

  it('renders nothing without a value', () => {
    const { container, rerender } = render(<TextViewWidget value="" />);
    expect(container).toBeEmptyDOMElement();

    rerender(<TextViewWidget value={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
