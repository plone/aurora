import config from '@plone/registry';
import { afterEach, describe, expect, it } from 'vitest';
import { getContainerImageSizes, getLayoutSettings } from './imageSizes';

describe('getContainerImageSizes', () => {
  afterEach(() => {
    delete config.settings.layout;
  });

  it('caps the image at the pixel width of its block width', () => {
    expect(getContainerImageSizes({ blockWidth: 'default' })).toBe(
      'auto, (max-width: 940px) 100vw, 940px',
    );
    expect(getContainerImageSizes({ blockWidth: 'narrow' })).toBe(
      'auto, (max-width: 620px) 100vw, 620px',
    );
    expect(getContainerImageSizes({ blockWidth: 'layout' })).toBe(
      'auto, (max-width: 1440px) 100vw, 1440px',
    );
  });

  it('uses the default block width when none is given', () => {
    expect(getContainerImageSizes()).toBe(
      'auto, (max-width: 940px) 100vw, 940px',
    );
  });

  it('takes the share of the block width above the tablet breakpoint', () => {
    expect(getContainerImageSizes({ blockWidth: 'default', share: 0.5 })).toBe(
      'auto, (max-width: 768px) 100vw, 470px',
    );
  });

  it('uses the viewport for a block width without a pixel width', () => {
    expect(getContainerImageSizes({ blockWidth: 'full' })).toBe('auto, 100vw');
    expect(getContainerImageSizes({ blockWidth: 'full', share: 0.5 })).toBe(
      'auto, (max-width: 768px) 100vw, 50vw',
    );
  });

  it('ignores a share outside (0, 1]', () => {
    expect(getContainerImageSizes({ share: 0 })).toBe(
      'auto, (max-width: 940px) 100vw, 940px',
    );
    expect(getContainerImageSizes({ share: 2 })).toBe(
      'auto, (max-width: 940px) 100vw, 940px',
    );
  });

  it('follows the layout settings of the configuration', () => {
    config.settings.layout = {
      tabletBreakpoint: 600,
      containerWidths: { default: 1000 },
    };

    expect(getLayoutSettings().tabletBreakpoint).toBe(600);
    expect(getContainerImageSizes({ share: 0.5 })).toBe(
      'auto, (max-width: 600px) 100vw, 500px',
    );
    // `narrow` is not in the configured widths, so it takes the viewport.
    expect(getContainerImageSizes({ blockWidth: 'narrow' })).toBe(
      'auto, 100vw',
    );
  });
});
