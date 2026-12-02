import type { BlockViewProps, Brain, ListingBlockFormData } from '@plone/types';
import config from '@plone/registry';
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
  const Link = config.getComponent('Link').component!;

  // In the editor, the items aren't links, so a click doesn't leave the page.
  const renderTitle = (item: Brain) =>
    props.isEditMode ? (
      item.title || item.id
    ) : (
      <Link href={item['@id']}>{item.title || item.id}</Link>
    );

  const getPreviewImageUrl = (item: Brain) => {
    const imageField = item.image_field;
    const imageScales = item.image_scales?.[imageField][0];
    if (!imageField || !imageScales) {
      return;
    }
    return `${imageScales.base_path || item['@id'] || ''}/${imageScales.scales.thumb?.download}`;
  };

  const renderDefault = (item: Brain) => {
    return (
      <div key={item['@id']} className="block-listing__item">
        <ItemTitleTag className="block-listing__title">
          {renderTitle(item)}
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
            {renderTitle(item)}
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
