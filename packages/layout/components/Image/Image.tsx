import type { ImgHTMLAttributes } from 'react';
import clsx from 'clsx';
import type {
  ImageScale,
  ContainedItem,
  Content,
  RelatedItem,
  Brain,
  RootLoaderData,
} from '@plone/types';
import { useRouteLoaderData } from 'react-router';
import { getRelationImage, getRelationTarget } from '@plone/helpers';

function removeObjectIdFromURL(basePath: string, scale: string) {
  return scale.replace(`${basePath}/`, '');
}

export function flattenScales(path: string, image: any) {
  // A stored image has a `download` URL to show it from. A new one, such as
  // a file picked in a form that is not saved yet, does not.
  if (typeof image?.download !== 'string') return;

  const basePath = image.base_path || path;
  const imageInfo = {
    ...image,
    download: removeObjectIdFromURL(basePath, image.download),
  };

  // A blob image may have no scales (`typeof null` is 'object' too).
  if (!imageInfo.scales || typeof imageInfo.scales !== 'object') {
    return imageInfo;
  }

  Object.keys(imageInfo.scales).forEach((key) => {
    const scale = image.scales[key];
    if (typeof scale?.download !== 'string') return;
    imageInfo.scales[key].download = removeObjectIdFromURL(
      basePath,
      scale.download,
    );
  });

  return imageInfo;
}

type ImageItem = Content | Brain | ContainedItem | RelatedItem;

export interface ImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  /**
   * The item to show the image of. It may be the value of a `Relation
   * Choice` field such as `preview_image_link`, in either serialization: one
   * summary (plone.restapi) or a list with one summary (Nick).
   */
  item?: ImageItem | ImageItem[] | null;
  /**
   * The image field of the item. On a full content object it may be a
   * relation field such as `preview_image_link`, in either serialization.
   */
  imageField?: string;
  src?: string;
  alt: string;
  loading?: 'eager' | 'lazy';
  responsive?: boolean;
}

export default function Image(props: ImageProps) {
  const {
    item: itemOrList,
    imageField,
    src,
    alt,
    loading = 'eager',
    responsive = false,
    className,
    sizes,
    ...imageProps
  } = props;

  const siteData = useRouteLoaderData<RootLoaderData>('root')?.site;
  const siteImageScales = siteData?.['plone.allowed_sizes'] || [];

  const item = getRelationTarget(itemOrList);
  if (!item && !src) return null;
  const attrs: ImgHTMLAttributes<HTMLImageElement> = {};
  attrs.className = clsx(className, { responsive }) || undefined;

  if (!item && src) {
    attrs.src = src;
  } else if (item) {
    const itemId = item['@id'];
    if (!itemId && !src) return null;

    const isFromRealObject = !('image_scales' in item);
    let imageFieldWithDefault = 'image';
    if (imageField) {
      imageFieldWithDefault = imageField;
    } else if (!isFromRealObject && item.image_field) {
      imageFieldWithDefault = item.image_field;
    }

    const fieldValue = isFromRealObject
      ? (item as any)[imageFieldWithDefault]
      : undefined;
    // A relation field (`preview_image_link`) holds a summary of the linked
    // Image, or a list with one, instead of the image itself.
    const relationImage = isFromRealObject
      ? getRelationImage(fieldValue)
      : undefined;

    const image = relationImage
      ? flattenScales(relationImage.base_path, relationImage)
      : isFromRealObject
        ? flattenScales(itemId ?? '', fieldValue)
        : flattenScales(
            itemId ?? '',
            (item as any)?.image_scales?.[imageFieldWithDefault]?.[0],
          );

    if (!image && !src) return null;

    if (!image && src) {
      attrs.src = src;
    } else if (image) {
      const isSvg = image['content-type'] === 'image/svg+xml';
      // In case `base_path` is present (`preview_image_link`) use it as base path
      const basePath = image.base_path || itemId;

      attrs.src = `${basePath}/${image.download}`;
      attrs.width = image.width;
      attrs.height = image.height;

      if (!isSvg && image.scales && Object.keys(image.scales).length > 0) {
        const sortedScales = Object.values({
          ...image.scales,
          ...(Object.keys(siteImageScales).length >
          Object.keys(image.scales).length
            ? {
                original: {
                  download: `${image.download}`,
                  width: image.width,
                  height: image.height,
                },
              }
            : {}),
        }).sort((a, b) => {
          const scaleA = a as ImageScale;
          const scaleB = b as ImageScale;
          if (scaleA.width > scaleB.width) return 1;
          else if (scaleA.width < scaleB.width) return -1;
          else return 0;
        });
        attrs.srcSet = sortedScales
          .map(
            (scale: unknown) =>
              `${basePath}/${(scale as ImageScale).download} ${(scale as ImageScale).width}w`,
          )
          .join(', ');
      }
    }
  }

  // With `auto` in `sizes`, the browser lays the image out as if it were 300
  // by 150 pixels until it knows its width and height, so an image without
  // them is squashed to 150 pixels high. Such an image gets `sizes` without
  // `auto`: an image picked by URL or uploaded in the editor, for example.
  if (sizes) {
    const hasDimensions =
      (imageProps.width ?? attrs.width) && (imageProps.height ?? attrs.height);
    attrs.sizes = hasDimensions
      ? sizes
      : sizes.replace(/^\s*auto\s*(,\s*|$)/i, '') || undefined;
  }

  if (loading === 'lazy') {
    attrs.loading = 'lazy';
    attrs.decoding = 'async';
  } else {
    attrs.fetchPriority = 'high';
  }

  return <img {...attrs} alt={alt} {...imageProps} />;
}
