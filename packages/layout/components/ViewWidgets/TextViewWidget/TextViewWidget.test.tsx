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

  it('renders nothing without a value', () => {
    const { container } = render(<TextViewWidget value="" />);

    expect(container).toBeEmptyDOMElement();
  });
});
