import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ImageViewWidget } from './ImageViewWidget';

describe('ImageViewWidget', () => {
  it('renders the image', () => {
    const { container } = render(
      <ImageViewWidget
        value={{ download: '/en/photo/@@images/image', size: 1000 }}
      />,
    );

    const image = container.querySelector('img');
    expect(image).toHaveAttribute('src', '/en/photo/@@images/image');
    expect(image).toHaveAttribute('data-size-fmt', '1 kB');
  });

  it('describes the image with its alternative text, or its file name', () => {
    const value = { download: '/en/photo/@@images/image', filename: 'cat.png' };
    const { rerender } = render(<ImageViewWidget value={value} />);
    // Part of the content: not a decorative image.
    expect(screen.getByRole('img', { name: 'cat.png' })).toBeInTheDocument();

    rerender(<ImageViewWidget value={value} alt="A cat on a sofa" />);
    expect(
      screen.getByRole('img', { name: 'A cat on a sofa' }),
    ).toBeInTheDocument();
  });

  it('renders nothing without an image', () => {
    const { container } = render(<ImageViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
