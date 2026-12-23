import type { Brain, ListingTemplateProps } from '@plone/types';
import ListingItemLink from './ListingItemLink';

const getPreviewImageUrl = (item: Brain) => {
  const imageField = item.image_field;
  // Items without an image have an empty `image_field`, and may have
  // `image_scales` all the same.
  const imageScales = imageField
    ? item.image_scales?.[imageField]?.[0]
    : undefined;
  const thumb = imageScales?.scales?.thumb?.download;
  if (!imageScales || !thumb) {
    return;
  }
  return `${imageScales.base_path || item['@id'] || ''}/${thumb}`;
};

/** The summary variation of the Listing block: the default, with images. */
const SummaryTemplate = ({
  items,
  titleTag: TitleTag,
  anchorId,
  isEditMode,
}: ListingTemplateProps) =>
  items.map((item, index) => {
    const url = getPreviewImageUrl(item);

    return (
      <div
        key={item['@id']}
        id={index === 0 ? anchorId : undefined}
        className="block-listing__item"
        data-variation="summary"
      >
        {url && <img className="block-listing__image" src={url} alt=""></img>}
        <div className="block-listing__body">
          <TitleTag className="block-listing__title">
            <ListingItemLink item={item} isEditMode={isEditMode} />
          </TitleTag>
          {item.description && (
            <p className="block-listing__description">{item.description}</p>
          )}
        </div>
      </div>
    );
  });

export default SummaryTemplate;
