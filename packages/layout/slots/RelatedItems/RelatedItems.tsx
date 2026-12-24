import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import config from '@plone/registry';
import { getItemHref } from '@plone/helpers';
import type { SlotComponentProps } from '../SlotRenderer';
import SectionWrapper from '../../components/SectionWrapper/SectionWrapper';
import { useIsAnonymous } from '../../helpers/useIsAnonymous';
import styles from './RelatedItems.module.css';

/**
 * The related items of the content, as a list of links below it. It renders
 * nothing for a content without related items.
 *
 * `related-items`, `related-items-title` and `related-items-list` are class
 * names for themes.
 */
const RelatedItems = ({ content }: SlotComponentProps) => {
  const { t } = useTranslation();
  const titleId = useId();
  const isAnonymous = useIsAnonymous();
  const Link = config.getComponent('Link').component!;
  // The backend may give `null` for a relation whose target is gone. An
  // anonymous visitor can't open a private item, so it isn't listed for them.
  const items = (content.relatedItems ?? []).filter(
    (item) => item && !(isAnonymous && item.review_state === 'private'),
  );

  if (items.length === 0) {
    return null;
  }

  return (
    <SectionWrapper
      as="nav"
      width="default"
      className={clsx(styles['related-items'], 'related-items')}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className="related-items-title">
        {t('layout.slots.relatedItems.title')}
      </h2>
      <ul className="related-items-list">
        {items.map((item) => (
          <li key={item['@id']}>
            <Link href={getItemHref(item, isAnonymous)}>
              {item.title || item['@id']}
            </Link>
          </li>
        ))}
      </ul>
    </SectionWrapper>
  );
};

export default RelatedItems;
