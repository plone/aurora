import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SearchFacetTemplateProps } from '@plone/types';

/** A list with up to this many values shows them all. */
const MAX_VISIBLE = 8;
/** A longer list starts with these, and the chosen ones. */
const VISIBLE = 6;

/**
 * The values of a filter as a list: checkboxes, or radio buttons if the
 * visitor can choose only one. A long list shows its first values, the chosen
 * ones, and a button for the rest.
 */
const ValuesFacet = ({
  facet,
  value,
  onChange,
  formId,
}: SearchFacetTemplateProps) => {
  const { t } = useTranslation();
  const listId = useId();
  const chosen = value as string[];
  const { options, multiple, name } = facet;
  const [isOpen, setIsOpen] = useState(false);
  // A value that was chosen stays in the list, so unchecking it doesn't
  // remove the field that has the focus.
  const [kept, setKept] = useState(chosen);
  if (chosen.some((item) => !kept.includes(item))) {
    setKept([...kept, ...chosen]);
  }

  const isLong = options.length > MAX_VISIBLE;
  const isExtra = (item: string, index: number) =>
    isLong && index >= VISIBLE && !kept.includes(item);
  const extra = options.filter((option, index) => isExtra(option.value, index));
  return (
    <>
      <div
        id={listId}
        className="block-search__options"
        data-open={isOpen || undefined}
      >
        {!multiple && (
          <label className="block-search__option">
            <input
              type="radio"
              form={formId}
              name={name}
              value=""
              checked={!chosen.length}
              onChange={() => onChange([])}
            />
            {t('blocks.search.any')}
          </label>
        )}
        {options.map((option, index) => (
          <label
            key={option.value}
            className="block-search__option"
            data-extra={isExtra(option.value, index) || undefined}
          >
            <input
              type={multiple ? 'checkbox' : 'radio'}
              form={formId}
              name={name}
              value={option.value}
              checked={chosen.includes(option.value)}
              onChange={(event) => {
                if (!multiple) return onChange([option.value]);
                // In the order of the list, so a choice has one address.
                onChange(
                  options
                    .map((item) => item.value)
                    .filter((item) =>
                      item === option.value
                        ? event.target.checked
                        : chosen.includes(item),
                    ),
                );
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
      {extra.length > 0 && (
        <button
          type="button"
          className="block-search__link block-search__show-more"
          aria-expanded={isOpen}
          aria-controls={listId}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen
            ? t('blocks.search.show-fewer')
            : t('blocks.search.show-more', { count: extra.length })}
        </button>
      )}
    </>
  );
};

export default ValuesFacet;
