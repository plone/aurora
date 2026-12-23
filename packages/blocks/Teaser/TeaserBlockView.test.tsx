import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { ColumnWidthContext } from '@plone/helpers';
import type { BlockViewProps } from '@plone/types';
import TeaserBlockView from './TeaserBlockView';
import { getTeaserBlockSizes } from './utils';

// The visitor's anonymity, which the item links read from the root loader.
// These tests render without the app's router, so the hook is mocked.
const visitor = vi.hoisted(() => ({ anonymous: false }));

vi.mock('@plone/layout/helpers/useIsAnonymous', () => ({
  useIsAnonymous: () => visitor.anonymous,
}));

// The Image component reads the site's image scales from the router; only the
// attributes the teaser gives it matter here.
vi.mock('@plone/layout/components/Image/Image', () => ({
  default: ({ alt, sizes }: { alt: string; sizes?: string }) => (
    <img alt={alt} sizes={sizes} />
  ),
}));

const makeProps = (data: Record<string, unknown>) =>
  ({ data, isEditMode: true }) as unknown as BlockViewProps;

const teaserData = {
  '@type': 'teaser',
  blockWidth: 'default',
  href: [
    {
      '@id': '/news/item',
      title: 'A news item',
      image_field: 'image',
      image_scales: {
        image: [{ download: '@@images/image.jpeg', width: 1200, height: 800 }],
      },
    },
  ],
};

describe('TeaserBlockView', () => {
  beforeAll(() => {
    config.registerComponent({
      name: 'Link',
      component: ({ children }: { children: React.ReactNode }) => (
        <a href="/">{children}</a>
      ),
    });
    config.blocks.blocksConfig = {
      teaser: { getSizes: getTeaserBlockSizes },
    } as unknown as typeof config.blocks.blocksConfig;
  });

  it('reads a target given as one item or as a list', () => {
    const [target] = teaserData.href;
    const { rerender } = render(
      <TeaserBlockView {...makeProps({ ...teaserData, href: target })} />,
    );
    expect(screen.getByAltText('A news item')).toBeInTheDocument();

    rerender(<TeaserBlockView {...makeProps({ ...teaserData, href: [] })} />);
    expect(screen.queryByAltText('A news item')).toBeNull();
  });

  it('sizes the image to its block width', () => {
    render(<TeaserBlockView {...makeProps(teaserData)} />);

    expect(screen.getByAltText('A news item')).toHaveAttribute(
      'sizes',
      'auto, (max-width: 940px) 100vw, 940px',
    );
  });

  it('sizes the image to the column it renders in', () => {
    render(
      <ColumnWidthContext.Provider value={0.5}>
        <TeaserBlockView {...makeProps(teaserData)} />
      </ColumnWidthContext.Provider>,
    );

    expect(screen.getByAltText('A news item')).toHaveAttribute(
      'sizes',
      'auto, (max-width: 768px) 100vw, 470px',
    );
  });
});
