import type { BlockViewProps, Brain, ListingBlockFormData } from '@plone/types';
import { useTranslation } from 'react-i18next';

/**
 * View listing block component.
 * @class View
 * @extends Component
 */
const ListingBlockView = (props: BlockViewProps) => {
  const data = props.data as ListingBlockFormData;
  const HeadlineTag = data.headlineTag || 'h2';
  const ItemTitleTag = data.headlineTag === 'h2' ? 'h3' : 'h4';
  const { t } = useTranslation();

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

  const renderDefault = (item: Brain) => {
    return (
      <div key={item['@id']} className="block-listing__item">
        <ItemTitleTag className="block-listing__title">
          <a href={item['@id']}>{item.title || item.id}</a>
        </ItemTitleTag>
        {item.description && (
          <p className="block-listing__description">{item.description}</p>
        )}
      </div>
    );
  };

  const renderSummary = (item: Brain) => {
    const url = getPreviewImageUrl(item);

    return (
      <div
        key={item['@id']}
        className="block-listing__item"
        data-variation="summary"
      >
        {url && <img className="block-listing__image" src={url} alt=""></img>}
        <div className="block-listing__body">
          <ItemTitleTag className="block-listing__title">
            <a href={item['@id']}>{item.title || item.id}</a>
          </ItemTitleTag>
          {item.description && (
            <p className="block-listing__description">{item.description}</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {data.headline ? (
        <HeadlineTag className="block-listing__headline">
          {data.headline}
        </HeadlineTag>
      ) : (
        ''
      )}
      {!data.items || data.items?.length === 0 ? (
        <div className="block-listing__empty">
          {t('blocks.listing.no-results')}
        </div>
      ) : (
        data.items.map((item) =>
          data.variation === 'summary'
            ? renderSummary(item)
            : renderDefault(item),
        )
      )}
    </>
  );
};

export default ListingBlockView;
