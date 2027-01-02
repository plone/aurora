import { useRef, type MouseEvent, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { CloseIcon } from '@plone/icons';
import type { SearchDateRange } from '@plone/types';
import type { Chosen, SearchChoices } from './address';

/** A day in the language of the page, such as "20 Nov 2026". */
function formatDay(day: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
}

/**
 * The chosen filters, each a link to the same search without it. A filter
 * that only a link can use shows here too, so nothing narrows the results
 * without the visitor knowing.
 */
const SearchChips = ({
  chosen,
  cleared,
  getHref,
  onNavigate,
  fallback,
}: {
  chosen: Chosen[];
  /** The choices without any filter. */
  cleared: SearchChoices;
  getHref: (choices: SearchChoices) => string;
  onNavigate: (choices: SearchChoices) => void;
  /** What gets the focus when the last filter is gone. */
  fallback: RefObject<HTMLElement | null>;
}) => {
  const { t, i18n } = useTranslation();
  const list = useRef<HTMLUListElement>(null);
  if (!chosen.length) return null;

  const describeRange = ({ from, to }: SearchDateRange) => {
    const dates = {
      from: from && formatDay(from, i18n.language),
      to: to && formatDay(to, i18n.language),
    };
    if (from && to) return t('blocks.search.range-between', dates);
    return from
      ? t('blocks.search.range-from', dates)
      : t('blocks.search.range-to', dates);
  };

  const follow = (
    event: MouseEvent,
    choices: SearchChoices,
    position?: number,
  ) => {
    // A new tab or window gets the address of the link.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    // The link goes away: the focus goes to the next one, or the one before.
    const links = [...(list.current?.querySelectorAll('a') ?? [])];
    const next =
      position === undefined
        ? undefined
        : (links[position + 1] ?? links[position - 1]);
    (next ?? fallback.current)?.focus();
    onNavigate(choices);
  };

  return (
    <div className="block-search__chosen">
      <ul
        ref={list}
        className="block-search__chips"
        aria-label={t('blocks.search.chosen-filters')}
      >
        {chosen.map((item, position) => {
          const label = item.range ? describeRange(item.range) : item.label;
          const isPlain = item.kind === 'boolean';
          return (
            <li key={item.key}>
              <a
                className="block-search__chip"
                href={getHref(item.without)}
                aria-label={t('blocks.search.remove-filter', {
                  filter: isPlain ? item.title : `${item.title}: ${label}`,
                })}
                onClick={(event) => follow(event, item.without, position)}
              >
                <span>
                  {!isPlain && (
                    <span className="block-search__chip-title">
                      {item.title}:{' '}
                    </span>
                  )}
                  {label}
                </span>
                <CloseIcon aria-hidden />
              </a>
            </li>
          );
        })}
      </ul>
      <a
        className="block-search__link"
        href={getHref(cleared)}
        onClick={(event) => follow(event, cleared)}
      >
        {t('blocks.search.clear-filters')}
      </a>
    </div>
  );
};

export default SearchChips;
