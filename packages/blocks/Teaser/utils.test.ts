import { describe, expect, it } from 'vitest';
import type { BlocksFormData } from '@plone/types';
import { getTeaserBlockSizes, getTeaserImageField } from './utils';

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

describe('getTeaserImageField', () => {
  const scales = [{ download: '@@images/image.jpeg' }];

  it('takes the image field of the target', () => {
    expect(
      getTeaserImageField({
        image_field: 'image',
        image_scales: { image: scales, preview_image_link: scales },
      }),
    ).toBe('image');
  });

  it('finds a preview image set after the target was picked', () => {
    expect(
      getTeaserImageField({
        image_field: '',
        image_scales: { preview_image_link: scales },
      }),
    ).toBe('preview_image_link');
    expect(
      getTeaserImageField({
        image_field: 'image',
        image_scales: { preview_image_link: scales },
      }),
    ).toBe('preview_image_link');
  });

  it('keeps the field of a target without scales', () => {
    expect(getTeaserImageField({ image_field: 'image' })).toBe('image');
    expect(getTeaserImageField({ image_field: '', image_scales: {} })).toBe(
      undefined,
    );
    expect(getTeaserImageField(undefined)).toBe(undefined);
  });
});
