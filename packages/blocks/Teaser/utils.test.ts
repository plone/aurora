import { describe, expect, it } from 'vitest';
import type { BlocksFormData } from '@plone/types';
import { getTeaserBlockSizes } from './utils';

const data = (values: Record<string, unknown> = {}) =>
  ({ '@type': 'teaser', ...values }) as BlocksFormData;

describe('getTeaserBlockSizes', () => {
  it('fills its block width', () => {
    expect(getTeaserBlockSizes({ data: data() })).toBe(
      'auto, (max-width: 940px) 100vw, 940px',
    );
    expect(getTeaserBlockSizes({ data: data({ blockWidth: 'narrow' }) })).toBe(
      'auto, (max-width: 620px) 100vw, 620px',
    );
  });

  it('takes the share of the column it renders in', () => {
    expect(getTeaserBlockSizes({ data: data(), columnWidth: 1 / 3 })).toBe(
      'auto, (max-width: 768px) 100vw, 314px',
    );
  });
});
