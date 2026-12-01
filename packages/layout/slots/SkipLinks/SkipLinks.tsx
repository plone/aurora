import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import styles from './SkipLinks.module.css';

const SkipLinks = () => {
  const { t } = useTranslation();

  return (
    <div
      className={clsx(styles.skiplinks, 'skiplinks-wrapper')}
      role="complementary"
      aria-label={t('layout.slots.skiplinks.label', {
        defaultValue: 'Skiplinks',
      })}
    >
      <a className={styles.skiplink} href="#main">
        {t('layout.slots.skiplinks.mainContent', {
          defaultValue: 'Skip to main content',
        })}
      </a>
      <a className={styles.skiplink} href="#navigation">
        {t('layout.slots.skiplinks.navigation', {
          defaultValue: 'Skip to navigation',
        })}
      </a>
      <a className={styles.skiplink} href="#footer">
        {t('layout.slots.skiplinks.footer', {
          defaultValue: 'Skip to footer',
        })}
      </a>
    </div>
  );
};

export default SkipLinks;
