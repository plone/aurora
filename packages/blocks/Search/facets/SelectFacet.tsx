import { useTranslation } from 'react-i18next';
import type { SearchFacetTemplateProps } from '@plone/types';
import SearchSelect from '../SearchSelect';
import ValuesFacet from './ValuesFacet';

/**
 * The values of a filter as a menu. With several values to choose, it's the
 * list: a menu with several choices is hard to use without a mouse.
 */
const SelectFacet = (props: SearchFacetTemplateProps) => {
  const { t } = useTranslation();
  const { facet, value, onChange, formId } = props;
  if (facet.multiple) return <ValuesFacet {...props} />;

  return (
    <SearchSelect
      form={formId}
      name={facet.name}
      aria-label={facet.title}
      value={(value as string[])[0] ?? ''}
      onChange={(event) =>
        onChange(event.target.value ? [event.target.value] : [])
      }
    >
      <option value="">{t('blocks.search.any')}</option>
      {facet.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SearchSelect>
  );
};

export default SelectFacet;
