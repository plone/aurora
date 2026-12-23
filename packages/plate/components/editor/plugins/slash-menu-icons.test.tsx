import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createPlateEditor } from 'platejs/react';
import config from '@plone/registry';

import { getDefaultSlashMenuGroups, renderBlockIcon } from './slash-menu';

const PlainIcon = () => <svg data-testid="plain" />;
const MemoIcon = React.memo(function MemoIcon() {
  return <svg data-testid="memo" />;
});
const ForwardRefIcon = React.forwardRef<SVGSVGElement>(
  function ForwardRefIcon(props, ref) {
    return <svg ref={ref} data-testid="forward-ref" {...props} />;
  },
);

const renderIcon = (icon: unknown) =>
  render(<>{renderBlockIcon(icon)}</>).container;

describe('slash menu block icons', () => {
  it('renders function, memo and forwardRef components', () => {
    expect(
      renderIcon(PlainIcon).querySelector('[data-testid="plain"]'),
    ).toBeTruthy();
    expect(
      renderIcon(MemoIcon).querySelector('[data-testid="memo"]'),
    ).toBeTruthy();
    expect(
      renderIcon(ForwardRefIcon).querySelector('[data-testid="forward-ref"]'),
    ).toBeTruthy();
  });

  it('renders the SVG objects of Volto block configs', () => {
    const svg = renderIcon({
      attributes: { viewBox: '0 0 36 36' },
      content: '<path data-testid="volto" d="M0 0h36v36H0z" />',
    }).querySelector('svg');

    expect(svg?.getAttribute('viewBox')).toBe('0 0 36 36');
    expect(svg?.querySelector('[data-testid="volto"]')).toBeTruthy();
  });

  it('falls back to a square without a usable icon', () => {
    for (const icon of [undefined, null, '', 'icon.svg', {}]) {
      expect(renderIcon(icon).querySelector('svg.lucide-square')).toBeTruthy();
    }
  });

  describe('registry blocks', () => {
    let blocksConfig: unknown;

    beforeEach(() => {
      blocksConfig = config.blocks?.blocksConfig;
      config.blocks = {
        ...config.blocks,
        blocksConfig: {
          withIcon: { id: 'withIcon', title: 'With icon', icon: PlainIcon },
          withoutIcon: { id: 'withoutIcon', title: 'Without icon' },
        },
      } as unknown as typeof config.blocks;
    });

    afterEach(() => {
      config.blocks = {
        ...config.blocks,
        blocksConfig,
      } as unknown as typeof config.blocks;
    });

    it('show the icon of each block', () => {
      const editor = createPlateEditor();
      const blocks = getDefaultSlashMenuGroups(editor, {
        hasTitleBlock: true,
      }).find(({ group }) => group === 'Blocks');

      const icon = (value: string) =>
        render(<>{blocks?.items.find((item) => item.value === value)?.icon}</>)
          .container;

      expect(
        icon('block_withIcon').querySelector('[data-testid="plain"]'),
      ).toBeTruthy();
      expect(
        icon('block_withoutIcon').querySelector('svg.lucide-square'),
      ).toBeTruthy();
    });
  });
});
