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

describe('Image of a relation field', () => {
  // The summary of the linked Image of a `preview_image_link` relation.
  const linkedImage = {
    '@id': '/images/a.jpg',
    '@type': 'Image',
    title: 'A',
    image_field: 'image',
    image_scales: {
      image: [
        {
          base_path: '/images/a.jpg',
          download: '@@images/image-1200.jpeg',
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
  };

  const post = (preview_image_link: unknown) =>
    ({ '@id': '/blog/post', title: 'Post', preview_image_link }) as any;

  it.each([
    ['one summary (plone.restapi)', linkedImage],
    ['a list with one summary (Nick)', [linkedImage]],
  ])('shows the linked image of %s', (_, value) => {
    render(
      <Image alt="Post" item={post(value)} imageField="preview_image_link" />,
    );

    const img = screen.getByAltText('Post');
    expect(img).toHaveAttribute(
      'src',
      '/images/a.jpg/@@images/image-1200.jpeg',
    );
    expect(img).toHaveAttribute(
      'srcset',
      '/images/a.jpg/@@images/image-400.jpeg 400w',
    );
    expect(img).toHaveAttribute('width', '1200');
  });

  it('shows nothing for an empty list', () => {
    const { container } = render(
      <Image alt="Post" item={post([])} imageField="preview_image_link" />,
    );

    expect(container.querySelector('img')).toBeNull();
  });

  it.each([
    ['one summary (plone.restapi)', linkedImage],
    ['a list with one summary (Nick)', [linkedImage]],
  ])('takes the relation value itself as the item: %s', (_, value) => {
    render(<Image alt="A" item={value as any} />);

    expect(screen.getByAltText('A')).toHaveAttribute(
      'src',
      '/images/a.jpg/@@images/image-1200.jpeg',
    );
  });

  it('shows nothing for an empty list as the item', () => {
    const { container } = render(<Image alt="A" item={[]} />);

    expect(container.querySelector('img')).toBeNull();
  });
});
