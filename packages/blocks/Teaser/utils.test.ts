import { describe, expect, it } from 'vitest';
import type { BlocksFormData } from '@plone/types';
import {
  getTeaserBlockSizes,
  getTeaserContentTarget,
  getTeaserImageField,
  getTeaserTextsForTarget,
  pickTeaserTarget,
} from './utils';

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

describe('getTeaserTextsForTarget', () => {
  const target = {
    '@id': '/news/new',
    title: 'New target',
    description: 'Its description',
    head_title: 'Kicker',
  };

  it('takes the texts of the new target', () => {
    expect(
      getTeaserTextsForTarget(
        { title: 'Old target', description: 'Old description' },
        target,
      ),
    ).toEqual({
      title: 'New target',
      description: 'Its description',
      head_title: 'Kicker',
    });
  });

  it('reads the catalog spelling of the texts', () => {
    expect(
      getTeaserTextsForTarget({}, { Title: 'A title', Description: 'A text' }),
    ).toEqual({ title: 'A title', description: 'A text', head_title: '' });
  });

  it('empties the texts without a target', () => {
    expect(getTeaserTextsForTarget({ title: 'Old target' }, undefined)).toEqual(
      { title: '', description: '', head_title: '' },
    );
  });

  it('keeps the texts of a customized teaser, and fills in the empty ones', () => {
    expect(
      getTeaserTextsForTarget(
        { overwrite: true, title: 'My title', description: '' },
        target,
      ),
    ).toEqual({
      title: 'My title',
      description: 'Its description',
      head_title: 'Kicker',
    });
  });
});

describe('getTeaserContentTarget', () => {
  it('is the target item of the site', () => {
    const target = { '@id': '/news/item', '@type': 'Document' };
    expect(getTeaserContentTarget([target])).toBe(target);
  });

  it('is nothing for an external link or a path with no item', () => {
    expect(
      getTeaserContentTarget([
        { '@id': 'https://plone.org/', title: 'plone.org' },
      ]),
    ).toBeUndefined();
    expect(
      getTeaserContentTarget([{ '@id': '/news/@@search', title: '/news' }]),
    ).toBeUndefined();
    expect(getTeaserContentTarget(undefined)).toBeUndefined();
  });
});

describe('pickTeaserTarget', () => {
  it('keeps the attributes a teaser uses of its target', () => {
    expect(
      pickTeaserTarget({
        '@id': '/news/item',
        '@type': 'Document',
        title: 'An item',
        review_state: 'published',
        image_field: 'image',
      }),
    ).toEqual({
      '@id': '/news/item',
      '@type': 'Document',
      title: 'An item',
      image_field: 'image',
    });
  });
});
