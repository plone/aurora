import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { BlockViewProps } from '@plone/types';
import ImageBlockView from './ImageBlockView';
import { getImageBlockSizes } from './utils';

// The Image component reads the site's image scales from the router; only the
// alt text matters here.
vi.mock('@plone/layout/components/Image/Image', () => ({
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const makeProps = (data: Record<string, unknown>) =>
  ({ data }) as unknown as BlockViewProps;

const imageData = {
  '@type': 'image',
  url: '/images/team-photo',
  image_field: 'image',
  alt: 'The team',
};

describe('ImageBlockView', () => {
  beforeAll(() => {
    config.registerComponent({
      name: 'Link',
      component: ({ children }: { children: React.ReactNode }) => (
        <a href="/">{children}</a>
      ),
    });
    config.blocks.blocksConfig = {
      image: { getSizes: getImageBlockSizes },
    } as unknown as typeof config.blocks.blocksConfig;
  });

  it('renders no caption without a title or description', () => {
    const { container } = render(<ImageBlockView {...makeProps(imageData)} />);

    expect(container.querySelector('figcaption')).toBeNull();
  });

  it('renders the title and description as the figure caption', () => {
    const { container } = render(
      <ImageBlockView
        {...makeProps({
          ...imageData,
          title: 'Conference 2025',
          description: 'Taken in Bonn.',
        })}
      />,
    );

    const caption = container.querySelector('figure > figcaption');
    expect(caption).toHaveClass('block-image__caption');
    expect(screen.getByText('Conference 2025')).toHaveClass(
      'block-image__caption-title',
    );
    expect(screen.getByText('Taken in Bonn.')).toHaveClass(
      'block-image__caption-description',
    );
  });

  it('renders the description alone, without an empty title', () => {
    const { container } = render(
      <ImageBlockView
        {...makeProps({ ...imageData, title: '  ', description: 'Only this' })}
      />,
    );

    expect(container.querySelector('.block-image__caption-title')).toBeNull();
    expect(screen.getByText('Only this')).toBeInTheDocument();
  });
});
