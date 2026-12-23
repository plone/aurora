import type { ListingTemplateProps } from '@plone/types';
import ListingItemLink from './ListingItemLink';

/** The default variation of the Listing block: titles and descriptions. */
const DefaultTemplate = ({
  items,
  titleTag: TitleTag,
  anchorId,
  isEditMode,
}: ListingTemplateProps) =>
  items.map((item, index) => (
    <div
      key={item['@id']}
      id={index === 0 ? anchorId : undefined}
      className="block-listing__item"
    >
      <TitleTag className="block-listing__title">
        <ListingItemLink item={item} isEditMode={isEditMode} />
      </TitleTag>
      {item.description && (
        <p className="block-listing__description">{item.description}</p>
      )}
    </div>
  ));

export default DefaultTemplate;
