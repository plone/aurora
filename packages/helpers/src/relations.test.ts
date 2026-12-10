import { describe, expect, it } from 'vitest';
import { getRelationImage, getRelationTarget } from './relations';

const image = {
  download: '@@images/image-1200.jpeg',
  width: 1200,
  height: 800,
  scales: {
    preview: { download: '@@images/image-400.jpeg', width: 400, height: 266 },
  },
};

// The summary of the linked Image, as plone.restapi serializes it.
const summary = {
  '@id': '/images/a.jpg',
  '@type': 'Image',
  title: 'A',
  image_field: 'image',
  image_scales: { image: [image] },
};

describe('getRelationTarget', () => {
  it('gives the summary of plone.restapi', () => {
    expect(getRelationTarget(summary)).toBe(summary);
  });

  it('gives the first item of the list of Nick', () => {
    expect(getRelationTarget([summary])).toBe(summary);
  });

  it('gives nothing for an empty list, null or undefined', () => {
    expect(getRelationTarget([])).toBeUndefined();
    expect(getRelationTarget(null)).toBeUndefined();
    expect(getRelationTarget(undefined)).toBeUndefined();
  });
});

describe('getRelationImage', () => {
  it('gives the image of the summary of plone.restapi', () => {
    expect(getRelationImage(summary)).toEqual({
      ...image,
      base_path: '/images/a.jpg',
    });
  });

  it('gives the image of the list of Nick', () => {
    expect(getRelationImage([summary])).toEqual({
      ...image,
      base_path: '/images/a.jpg',
    });
  });

  it('gives nothing for an empty list, null or undefined', () => {
    expect(getRelationImage([])).toBeUndefined();
    expect(getRelationImage(null)).toBeUndefined();
    expect(getRelationImage(undefined)).toBeUndefined();
  });

  it('keeps the base_path of the image', () => {
    expect(
      getRelationImage([
        {
          ...summary,
          image_scales: {
            image: [{ ...image, base_path: '/de/bilder/a.jpg/' }],
          },
        },
      ])?.base_path,
    ).toBe('/de/bilder/a.jpg');
  });

  it('uses the image_field of the target, or image', () => {
    const custom = {
      ...summary,
      image_field: 'preview_image',
      image_scales: { preview_image: [image] },
    };
    expect(getRelationImage(custom)?.download).toBe(image.download);
    expect(getRelationImage({ ...summary, image_field: '' })?.download).toBe(
      image.download,
    );
  });

  it('gives nothing for a target without an image', () => {
    expect(
      getRelationImage({ '@id': '/images/gone', title: 'Gone' }),
    ).toBeUndefined();
    expect(
      getRelationImage({ ...summary, image_scales: { image: [] } }),
    ).toBeUndefined();
    expect(getRelationImage({ image_scales: { image: [image] } })).toBe(
      undefined,
    );
  });
});
