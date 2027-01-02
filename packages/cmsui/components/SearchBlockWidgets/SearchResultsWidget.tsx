import { useTranslation } from 'react-i18next';
import config from '@plone/registry';
import {
  MultiSelect,
  Select,
  SelectItem,
  Switch,
  TextField,
} from '@plone/quanta';
import type {
  BlockExtension,
  FormWidgetProps,
  QuerystringParameter,
} from '@plone/types';
import { getPageSize } from '@plone/blocks/Listing/pagination';
import { getListingVariation, getViewTitle } from '@plone/blocks/Search/views';
import { useWidgetForm } from '../ObjectWidget/useWidgetForm';
import { SettingsGroup } from './SettingsGroup';
import { useFormValue } from './useFormValue';

const KEY = 'cmsui.widgets.searchBlock.results';

/**
 * The results of a search block: how they look, which is the value of the
 * widget and one of the variations of the Listing block, the other ones that
 * visitors can switch to, how many, which the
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
  const variations = config.blocks?.blocksConfig?.listing?.variations ?? [];
  const own = getListingVariation(value ?? undefined);
  const [storedViews, setViews] = useFormValue<string[]>(
    form,
    'availableViews',
  );
  const views = Array.isArray(storedViews) ? storedViews : [];
  const toItem = (variation: BlockExtension) => ({
    id: variation.id,
    name: getViewTitle(variation, t as any),
  });
  const others = variations.filter(({ id }) => id !== own?.id);

  const changeView = (id: string) => {
    // The view that visitors could switch to and the one of the block change
    // places.
    if (own && views.includes(id) && !views.includes(own.id)) {
      setViews(views.map((view) => (view === id ? own.id : view)));
    }
    onChange(id);
  };
  const changeViews = (ids: string[]) =>
    setViews([
      ...ids,
      // The ones that the site doesn't have stay, for when it has them again.
      ...views.filter((view) => !variations.some(({ id }) => id === view)),
    ]);

  const changeCount = (key: 'b_size' | 'limit', text: string) => {
    const count = Number.parseInt(text, 10);
    const next = { ...querystring } as QuerystringParameter;
    delete next[key];
    setQuerystring(count > 0 ? { ...next, [key]: count } : next);
  };

  return (
    <SettingsGroup title={t(`${KEY}.title`)}>
      {variations.length > 1 && (
        <>
          <Select
            label={t(`${KEY}.showAs`)}
            selectedKey={own?.id ?? null}
            onSelectionChange={(key) => key && changeView(String(key))}
            isDisabled={isDisabled}
          >
            {variations.map(toItem).map((item) => (
              <SelectItem key={item.id} id={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </Select>
          <MultiSelect
            label={t(`${KEY}.views`)}
            items={others.map(toItem)}
            value={views.flatMap((view) =>
              others.filter(({ id }) => id === view).map(toItem),
            )}
            onChange={(items) => changeViews(items.map(({ id }) => id))}
            isDisabled={isDisabled}
          />
        </>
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
