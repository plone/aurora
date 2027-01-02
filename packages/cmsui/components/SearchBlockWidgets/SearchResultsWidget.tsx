import { useTranslation } from 'react-i18next';
import config from '@plone/registry';
import { resolveBlockVariation } from '@plone/helpers';
import { Select, SelectItem, Switch, TextField } from '@plone/quanta';
import type { FormWidgetProps, QuerystringParameter } from '@plone/types';
import { getPageSize } from '@plone/blocks/Listing/pagination';
import { useWidgetForm } from '../ObjectWidget/useWidgetForm';
import { SettingsGroup } from './SettingsGroup';
import { useFormValue } from './useFormValue';

const KEY = 'cmsui.widgets.searchBlock.results';

/**
 * The results of a search block: how they look, which is the value of the
 * widget and one of the variations of the Listing block, how many, which the
 * block's `querystring` stores, and whether their number shows. Registered as
 * `widget: 'search_results'`.
 */
export function SearchResultsWidget({
  name,
  value,
  onChange,
  disabled,
  readOnly,
}: FormWidgetProps<string | null>) {
  const { t } = useTranslation();
  const form = useWidgetForm({ name, value: value ?? null, onChange });
  const [querystring, setQuerystring] = useFormValue<QuerystringParameter>(
    form,
    'querystring',
  );
  const [showsTotal, setShowsTotal] = useFormValue<boolean>(
    form,
    'showTotalResults',
  );
  const isDisabled = !!disabled || !!readOnly;
  const listing = config.blocks?.blocksConfig?.listing;
  const variations = listing?.variations ?? [];

  const changeCount = (key: 'b_size' | 'limit', text: string) => {
    const count = Number.parseInt(text, 10);
    const next = { ...querystring } as QuerystringParameter;
    delete next[key];
    setQuerystring(count > 0 ? { ...next, [key]: count } : next);
  };

  return (
    <SettingsGroup title={t(`${KEY}.title`)}>
      {variations.length > 1 && (
        <Select
          label={t(`${KEY}.showAs`)}
          selectedKey={
            resolveBlockVariation(listing, { variation: value })?.id ?? null
          }
          onSelectionChange={(key) => key && onChange(String(key))}
          isDisabled={isDisabled}
        >
          {variations.map(({ id, title }) => (
            <SelectItem key={id} id={id}>
              {title}
            </SelectItem>
          ))}
        </Select>
      )}
      <div
        className={`
          grid grid-cols-2 items-start gap-3
          *:min-w-0
        `}
      >
        <TextField
          label={t('cmsui.widgets.querystring.batchSize')}
          type="number"
          placeholder={String(getPageSize())}
          value={String(querystring?.b_size || '')}
          onChange={(text: string) => changeCount('b_size', text)}
          isDisabled={isDisabled}
        />
        <TextField
          label={t('cmsui.widgets.querystring.limit')}
          type="number"
          placeholder={t('cmsui.widgets.querystring.all')}
          value={String(querystring?.limit || '')}
          onChange={(text: string) => changeCount('limit', text)}
          isDisabled={isDisabled}
        />
      </div>
      <Switch
        isSelected={showsTotal !== false}
        onChange={setShowsTotal}
        isDisabled={isDisabled}
      >
        {t(`${KEY}.total`)}
      </Switch>
    </SettingsGroup>
  );
}

SearchResultsWidget.displayName = 'SearchResultsWidget';
