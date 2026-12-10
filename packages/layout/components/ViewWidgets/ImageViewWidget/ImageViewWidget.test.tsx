import { render } from '@testing-library/react';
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

  it('renders nothing without an image', () => {
    const { container } = render(<ImageViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
