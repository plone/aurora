import type { BlockViewProps } from '@plone/types';
import config from '@plone/registry';
import Image from '@plone/layout/components/Image/Image';
import { getItemHref, useColumnWidth, type LinkableItem } from '@plone/helpers';
import { useIsAnonymous } from '@plone/layout/helpers/useIsAnonymous';
import { getTeaserBlockSizes, getTeaserImageField } from './utils';

type TeaserViewProps = BlockViewProps & {
  isEditMode?: boolean;
};

const asFirstItem = <T,>(value: T | T[] | undefined): T | undefined =>
  Array.isArray(value) ? value[0] : value;

const TeaserBlockView = (props: TeaserViewProps) => {
  const { data } = props;
  const Link = config.getComponent('Link').component!;
  const isAnonymous = useIsAnonymous();
  const columnWidth = useColumnWidth();
  const getSizes =
    config.blocks.blocksConfig.teaser?.getSizes ?? getTeaserBlockSizes;
  const sizes = getSizes({ data, columnWidth });
  const href = asFirstItem(data.href as any);
  const image = asFirstItem(data.preview_image as any);
  const link =
    typeof href === 'string'
      ? href
      : (href as any)?.['@id']
        ? getItemHref(href as LinkableItem, isAnonymous)
        : undefined;
  const title =
    data.title || (href as any)?.title || (href as any)?.Title || '';
  const description =
    data.description ||
    (href as any)?.description ||
    (href as any)?.Description ||
    '';
  const teaserBody = (
    <div className="block-teaser__item">
      <div className="block-teaser__image">
        <Image
          item={image || href}
          alt={title}
          imageField={
            image ? (image as any).image_field : getTeaserImageField(href)
          }
          loading="lazy"
          responsive={true}
          sizes={sizes}
        />
      </div>
      <div className="block-teaser__content">
        <h2 className="block-teaser__title">{title}</h2>
        <p className="block-teaser__description">{description}</p>
      </div>
    </div>
  );

  return (
    <div>
      {props.isEditMode || !link ? (
        teaserBody
      ) : (
        <Link href={link}>{teaserBody}</Link>
      )}
    </div>
  );
};

export default TeaserBlockView;
