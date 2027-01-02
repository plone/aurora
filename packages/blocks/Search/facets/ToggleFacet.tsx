import { useTranslation } from 'react-i18next';
import type { SearchFacetTemplateProps } from '@plone/types';

/** A filter that is on or off. */
const ToggleFacet = ({
  facet,
  value,
  onChange,
  formId,
}: SearchFacetTemplateProps) => {
  const { t } = useTranslation();

  return (
    <label className="block-search__option">
      <input
        type="checkbox"
        form={formId}
        name={facet.name}
        value="true"
        checked={value as boolean}
        onChange={(event) => onChange(event.target.checked)}
      />
      {t('blocks.search.yes')}
    </label>
  );
};

export default ToggleFacet;
