import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CloseIcon, FilterIcon } from '@plone/icons';

/**
 * The button that opens the filters where there's no room for them next to
 * the results, and the panel with them. The filters apply at once, also here,
 * so its main button only closes it.
 */
const FiltersPanel = ({
  count,
  showLabel,
  onClear,
  children,
}: {
  /** How many values are chosen. */
  count: number;
  /** The label of the button that shows the results. */
  showLabel: string;
  onClear: () => void;
  /** The filters, for the form of the panel. */
  children: (formId: string) => ReactNode;
}) => {
  const { t } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const title = t('blocks.search.filters');

  useEffect(() => {
    if (isOpen && !dialog.current?.open) dialog.current?.showModal();
  }, [isOpen]);
  const close = () => dialog.current?.close();

  return (
    <div className="block-search__panel-opener">
      <button
        type="button"
        className="block-search__panel-button"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <FilterIcon aria-hidden />
        {count ? t('blocks.search.title-count', { title, count }) : title}
      </button>
      {isOpen && (
        // With the keyboard, Escape closes it.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
        <dialog
          ref={dialog}
          className="block-search__panel"
          aria-labelledby={`${id}-title`}
          onClose={() => setIsOpen(false)}
          onClick={(event) => {
            // The backdrop is part of the dialog, outside its content.
            if (event.target === event.currentTarget) close();
          }}
        >
          <form
            id={`${id}-form`}
            className="block-search__panel-content"
            onSubmit={(event) => {
              event.preventDefault();
              close();
            }}
          >
            <div className="block-search__panel-header">
              <h2 id={`${id}-title`} className="block-search__panel-title">
                {title}
              </h2>
              <button
                type="button"
                className="block-search__panel-close"
                aria-label={t('blocks.search.close')}
                onClick={close}
              >
                <CloseIcon aria-hidden />
              </button>
            </div>
            <div className="block-search__panel-body">
              {children(`${id}-form`)}
            </div>
            <div className="block-search__panel-footer">
              <button
                type="button"
                className="block-search__secondary"
                aria-label={t('blocks.search.clear-filters')}
                onClick={onClear}
              >
                {t('blocks.search.clear')}
              </button>
              <button type="submit" className="block-search__submit">
                {showLabel}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
};

export default FiltersPanel;
