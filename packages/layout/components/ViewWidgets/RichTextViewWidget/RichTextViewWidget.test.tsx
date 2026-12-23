import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichTextViewWidget } from './RichTextViewWidget';

describe('RichTextViewWidget', () => {
  it('renders the HTML of the rich text', () => {
    render(
      <RichTextViewWidget value={{ data: '<p>Some <b>bold</b> text</p>' }} />,
    );

    expect(screen.getByText('bold').tagName).toBe('B');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<RichTextViewWidget value={{}} />);

    expect(container).toBeEmptyDOMElement();
  });
});
