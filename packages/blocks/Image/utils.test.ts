import { describe, expect, it } from 'vitest';
import type { BlocksFormData } from '@plone/types';
import { getImageBlockSizes } from './utils';

const data = (values: Record<string, unknown>) =>
  ({ '@type': 'image', ...values }) as BlocksFormData;

describe('getImageBlockSizes', () => {
  it('fills the block width for a large, centered image', () => {
    expect(getImageBlockSizes({ data: data({}) })).toBe(
      'auto, (max-width: 940px) 100vw, 940px',
    );
    expect(
      getImageBlockSizes({
        data: data({ blockWidth: 'layout', align: 'center', size: 'l' }),
      }),
    ).toBe('auto, (max-width: 1440px) 100vw, 1440px');
  });

  it('takes the share of its size', () => {
    expect(getImageBlockSizes({ data: data({ size: 'm' }) })).toBe(
      'auto, (max-width: 768px) 100vw, 470px',
    );
    expect(getImageBlockSizes({ data: data({ size: 's' }) })).toBe(
      'auto, (max-width: 768px) 100vw, 235px',
    );
  });

  it('caps a large floated image', () => {
    expect(
      getImageBlockSizes({ data: data({ align: 'left', size: 'l' }) }),
    ).toBe('auto, (max-width: 768px) 100vw, 621px');
  });

  it('reads the style fields from `styles` too', () => {
    expect(
      getImageBlockSizes({
        data: data({ styles: { blockWidth: 'narrow', size: 'm' } }),
      }),
    ).toBe('auto, (max-width: 768px) 100vw, 310px');
  });

  it('takes the share of the column it renders in', () => {
    expect(getImageBlockSizes({ data: data({}), columnWidth: 0.5 })).toBe(
      'auto, (max-width: 768px) 100vw, 470px',
    );
  });
});
