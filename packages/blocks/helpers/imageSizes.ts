import config from '@plone/registry';
import type { LayoutSettings } from '@plone/types';

/**
 * The defaults match the container width tokens of `@plone/theming`
 * (`--narrow-container-width`, `--default-container-width` and
 * `--layout-container-width`). A theme that changes those tokens sets
 * `config.settings.layout` to match.
 */
export const defaultLayoutSettings: LayoutSettings = {
  tabletBreakpoint: 768,
  containerWidths: {
    narrow: 620,
    default: 940,
    layout: 1440,
  },
};

export function getLayoutSettings(): LayoutSettings {
  const layout = config.settings?.layout as Partial<LayoutSettings> | undefined;

  return {
    tabletBreakpoint:
      layout?.tabletBreakpoint ?? defaultLayoutSettings.tabletBreakpoint,
    containerWidths:
      layout?.containerWidths ?? defaultLayoutSettings.containerWidths,
  };
}

type ContainerImageSizesArgs = {
  /** The block width the image renders in, such as `default` or `full`. */
  blockWidth?: string;
  /**
   * The share of that block width the image takes, between 0 and 1: the
   * column it renders in, multiplied by its own size.
   */
  share?: number;
};

/**
 * Builds a `sizes` attribute for an image that takes `share` of the block
 * width `blockWidth`.
 *
 * It starts with `auto`, so browsers that support it use the width the lazy
 * loaded image actually renders at. The rest is the fallback for the other
 * browsers: the full viewport below the tablet breakpoint, where blocks and
 * columns stack, and the block width's pixel width, times the share, above it.
 * A block width without a pixel width, such as `full`, uses the viewport.
 */
export function getContainerImageSizes({
  blockWidth = 'default',
  share = 1,
}: ContainerImageSizesArgs = {}): string {
  const { tabletBreakpoint, containerWidths } = getLayoutSettings();
  const containerWidth = containerWidths[blockWidth];
  const validShare = share > 0 && share <= 1 ? share : 1;

  if (containerWidth === undefined) {
    if (validShare === 1) return 'auto, 100vw';
    const viewportShare = Math.ceil(validShare * 100);
    return `auto, (max-width: ${tabletBreakpoint}px) 100vw, ${viewportShare}vw`;
  }

  const imageWidth = Math.ceil(containerWidth * validShare);

  if (validShare === 1) {
    return `auto, (max-width: ${containerWidth}px) 100vw, ${containerWidth}px`;
  }

  return `auto, (max-width: ${tabletBreakpoint}px) 100vw, ${imageWidth}px`;
}
