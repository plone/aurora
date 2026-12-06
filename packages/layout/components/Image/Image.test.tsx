import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Image, { flattenScales } from './Image';

vi.mock('react-router', () => ({ useRouteLoaderData: () => undefined }));

describe('flattenScales', () => {
  it('makes the image and scale downloads relative to the object', () => {
    expect(
      flattenScales('/photo', {
        download: '/photo/@@images/image-800.png',
        scales: { thumb: { download: '/photo/@@images/image-128.png' } },
      }),
    ).toEqual({
      download: '@@images/image-800.png',
      scales: { thumb: { download: '@@images/image-128.png' } },
    });
  });

  it('keeps an image without scales as it is', () => {
    const image = {
      'content-type': 'image/png',
      download: '@@images/image.png',
    };

    expect(flattenScales('/photo', image)).toEqual(image);
    expect(flattenScales('/photo', { ...image, scales: null })).toEqual({
      ...image,
      scales: null,
    });
  });

  it('gives nothing for an image that has no download URL yet', () => {
    expect(
      flattenScales('/photo', {
        'content-type': 'image/png',
        data: 'ZmFrZQ==',
        encoding: 'base64',
        filename: 'photo.png',
      }),
    ).toBeUndefined();
  });
});

describe('Image sizes', () => {
  const sizes = 'auto, (max-width: 940px) 100vw, 940px';

  it('keeps `auto` for an image with a width and a height', () => {
    render(
      <Image
        alt="Photo"
        item={
          {
            '@id': '/photo',
            image_field: 'image',
            image_scales: {
              image: [
                {
                  download: '@@images/image.jpeg',
                  width: 1200,
                  height: 800,
                  scales: {
                    preview: {
                      download: '@@images/image-400.jpeg',
                      width: 400,
                      height: 266,
                    },
                  },
                },
              ],
            },
          } as any
        }
        sizes={sizes}
      />,
    );

    expect(screen.getByAltText('Photo')).toHaveAttribute('sizes', sizes);
  });

  it('drops `auto` for an image without a width and a height', () => {
    // The browser would lay it out 150 pixels high.
    render(<Image alt="Photo" src="/photo/@@images/image" sizes={sizes} />);

    expect(screen.getByAltText('Photo')).toHaveAttribute(
      'sizes',
      '(max-width: 940px) 100vw, 940px',
    );
  });

  it('keeps `auto` when the width and the height are given', () => {
    render(
      <Image
        alt="Photo"
        src="/photo/@@images/image"
        width={1200}
        height={800}
        sizes={sizes}
      />,
    );

    expect(screen.getByAltText('Photo')).toHaveAttribute('sizes', sizes);
  });

  it('leaves out a `sizes` that is only `auto`', () => {
    render(<Image alt="Photo" src="/photo/@@images/image" sizes="auto" />);

    expect(screen.getByAltText('Photo')).not.toHaveAttribute('sizes');
  });
});
