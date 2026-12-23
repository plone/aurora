import type { BlockViewProps } from '@plone/types';
import Image from '@plone/layout/components/Image/Image';
import config from '@plone/registry';
import { useColumnWidth } from '@plone/helpers';
import {
  getImageBlockHref,
  getImageBlockItem,
  getImageBlockSizes,
  getImageBlockSrc,
} from './utils';
import ImageCaption from './ImageCaption';

const ImageBlockView = (props: BlockViewProps) => {
  const { data } = props;
  const Link = config.getComponent('Link').component!;
  const columnWidth = useColumnWidth();
  if (!data.url) return null;

  const getSizes =
    config.blocks.blocksConfig.image?.getSizes ?? getImageBlockSizes;

  const href = getImageBlockHref(data);
  const openInNewTab = Boolean(data.openLinkInNewTab);

  const image = (
    <Image
      item={getImageBlockItem(data)}
      src={getImageBlockSrc(data)}
      alt={(data.alt as string) || ''}
      loading="lazy"
      responsive={true}
      sizes={getSizes({ data, columnWidth })}
    />
  );

  return (
    <figure className="block-image__frame">
      {href ? (
        <Link
          className="block-image__link"
          href={href}
          target={openInNewTab ? '_blank' : undefined}
          rel={openInNewTab ? 'noopener noreferrer' : undefined}
        >
          {image}
        </Link>
      ) : (
        image
      )}
      <ImageCaption title={data.title} description={data.description} />
    </figure>
  );
};

export default ImageBlockView;
