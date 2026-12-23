import { useId } from 'react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Form, useSearchParams } from 'react-router';
import config from '@plone/registry';
import SearchIcon from '@plone/icons/svg/search.svg?react';
import styles from './SearchResults.module.css';

/**
 * The search field on the search page. Submitting starts a new search on the
 * current route, keeping the scope (`path`) and the sort order.
 */
export function SearchForm() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const Button = config.getComponent('Button').component!;
  const inputId = useId();

  const query = searchParams.get('SearchableText') ?? '';
  const path = searchParams.get('path');
  const sort = searchParams.get('sort');

  return (
    <Form method="get" role="search" className={styles.searchForm}>
      <div className={clsx(styles.searchField, 'search-field')}>
        <SearchIcon className={styles.searchIcon} aria-hidden="true" />
        <label htmlFor={inputId} className="sr-only">
          {t('publicui.search.inputLabel')}
        </label>
        <input
          // Reset the field when the term changes through navigation.
          key={query}
          id={inputId}
          className={styles.searchInput}
          type="search"
          name="SearchableText"
          defaultValue={query}
          placeholder={t('publicui.search.placeholder')}
        />
      </div>
      {path && <input type="hidden" name="path" value={path} />}
      {sort && <input type="hidden" name="sort" value={sort} />}
      <Button
        type="submit"
        className={clsx(styles.searchSubmit, 'search-submit')}
      >
        {t('publicui.search.submit')}
      </Button>
    </Form>
  );
}
