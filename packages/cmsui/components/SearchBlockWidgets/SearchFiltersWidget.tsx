import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from 'react-aria-components';
import { FormProvider } from '@plone/helpers';
import {
  Button as QuantaButton,
  ComboBox,
  ComboBoxItem,
  Select,
  SelectItem,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import type {
  FormWidgetProps,
  QuerystringParameter,
  SearchFacetSettings,
  SearchFacetType,
  SearchFacetVisibility,
} from '@plone/types';
import { getFacetType } from '@plone/blocks/Search/facetTypes';
import type { PartialIndexes } from '@plone/blocks/Search/indexes';
import { Label } from '../Field/Field';
import type { ItemAction } from '../ObjectListWidget/ItemActions';
import { ObjectListRows } from '../ObjectListWidget/ObjectListRows';
import { RemoveItemDialog } from '../ObjectListWidget/RemoveItemDialog';
import {
  EMPTY_ITEM_SCHEMA,
  itemKeys,
  moveItem,
  withItemIds,
  type ItemSchema,
} from '../ObjectListWidget/objectList';
import { useItemReorder } from '../ObjectListWidget/useItemReorder';
import { ObjectFields } from '../ObjectWidget/ObjectFields';
import { useWidgetForm } from '../ObjectWidget/useWidgetForm';
import { AddButton } from '../QuerystringWidget/AddButton';
import { useQuerystringIndexes } from '../QuerystringWidget/useQuerystringIndexes';
import {
  getFieldOptions,
  getFilterProblem,
  getStarters,
  getSuitedTypes,
  newFilter,
  offersMultiple,
  withField,
  withType,
  type FilterStarter,
} from './filters';
import { SettingsGroup } from './SettingsGroup';
import { useFormValue } from './useFormValue';

type T = ReturnType<typeof useTranslation>['t'];

const KEY = 'cmsui.widgets.searchBlock.filters';
const VISIBILITIES: SearchFacetVisibility[] = ['always', 'advanced', 'hidden'];
/** More types than this don't fit next to each other in the sidebar. */
const MAX_BUTTONS = 2;

/** The name of a type, which is translated for the ones of the block. */
const getTypeTitle = (type: SearchFacetType, t: T) =>
  t(`${KEY}.types.${type.id}`, { defaultValue: type.title });

/** What a closed filter says: "Checkboxes, several · More filters". */
function summarize(facet: SearchFacetSettings, t: T) {
  const type = getFacetType(facet.type);
  if (!facet.field || !type) return '';
  const title = getTypeTitle(type, t);
  const { visibility = 'always' } = facet;
  return [
    type.kind === 'values'
      ? t(`${KEY}.${facet.multiple ? 'several' : 'one'}`, { type: title })
      : title,
    visibility !== 'always' && t(`${KEY}.summary.${visibility}`),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The fields of an open filter. */
function FilterEditor({
  facet,
  path,
  indexes,
  takesFocus,
  disabled,
  onChange,
  onClose,
}: {
  facet: SearchFacetSettings;
  /** Its path in the form, for the settings that its type adds. */
  path: string;
  indexes: PartialIndexes;
  takesFocus: boolean;
  disabled: boolean;
  onChange: (facet: SearchFacetSettings) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const showAsId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const fields = useMemo(
    () => getFieldOptions(indexes, facet.field),
    [indexes, facet.field],
  );
  const types = getSuitedTypes(facet.field, indexes);
  const type = getFacetType(facet.type);
  const extra = type?.schemaEnhancer?.({
    schema: structuredClone(EMPTY_ITEM_SCHEMA) as any,
    formData: facet,
    t: t as any,
  }) as ItemSchema | undefined;

  // A new filter takes the focus. Not its first field: the combo box would
  // open its list.
  useEffect(() => {
    if (takesFocus) ref.current?.focus();
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeType = (id: unknown) => {
    const next = types.find((item) => item.id === id);
    if (next && next.id !== facet.type) onChange(withType(facet, next));
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t(`${KEY}.settings`)}
      tabIndex={-1}
      className={`
        flex flex-col gap-3 outline-none
        *:min-w-0
      `}
    >
      <ComboBox
        label={t(`${KEY}.field`)}
        placeholder={t(`${KEY}.fieldPlaceholder`)}
        selectedKey={facet.field || null}
        onSelectionChange={(key) =>
          key && onChange(withField(facet, String(key), indexes))
        }
        isDisabled={disabled}
      >
        {fields.map(({ id, title }) => (
          <ComboBoxItem key={id} id={id} textValue={title}>
            {title}
          </ComboBoxItem>
        ))}
      </ComboBox>

      <TextField
        label={t(`${KEY}.label`)}
        description={t(`${KEY}.labelDescription`)}
        placeholder={(facet.field && indexes[facet.field]?.title) || undefined}
        value={facet.title ?? ''}
        onChange={(title: string) => onChange({ ...facet, title })}
        isDisabled={disabled}
      />

      {types.length > MAX_BUTTONS && (
        <Select
          label={t(`${KEY}.showAs`)}
          selectedKey={type?.id ?? null}
          onSelectionChange={changeType}
          isDisabled={disabled}
        >
          {types.map((item) => (
            <SelectItem key={item.id} id={item.id}>
              {getTypeTitle(item, t)}
            </SelectItem>
          ))}
        </Select>
      )}
      {types.length > 1 && types.length <= MAX_BUTTONS && (
        <div className="flex flex-col gap-1">
          <Label id={showAsId} elementType="span">
            {t(`${KEY}.showAs`)}
          </Label>
          <ToggleButtonGroup
            aria-labelledby={showAsId}
            selectionMode="single"
            disallowEmptySelection
            isDisabled={disabled}
            selectedKeys={type ? [type.id] : []}
            onSelectionChange={(keys) => changeType([...keys][0])}
            className={`
              grid w-full grid-cols-2
              *:min-h-9
            `}
          >
            {types.map((item) => (
              <ToggleButton key={item.id} id={item.id}>
                {getTypeTitle(item, t)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </div>
      )}
      {types.length === 1 && types[0].id !== type?.id && (
        // The type it has doesn't suit the field: this is the way to fix it.
        <QuantaButton
          size="S"
          className="self-start"
          isDisabled={disabled}
          onPress={() => changeType(types[0].id)}
        >
          {t(`${KEY}.useType`, { type: getTypeTitle(types[0], t) })}
        </QuantaButton>
      )}

      {!!facet.field && offersMultiple(facet) && (
        <Switch
          isSelected={!!facet.multiple}
          onChange={(multiple) => onChange({ ...facet, multiple })}
          isDisabled={disabled}
        >
          {t(`${KEY}.multiple`)}
        </Switch>
      )}

      {!!extra?.fieldsets.some(({ fields: names }) => names.length) && (
        <ObjectFields schema={extra} path={path} />
      )}

      <Select
        label={t(`${KEY}.visible`)}
        description={t(`${KEY}.visibility.${facet.visibility ?? 'always'}Hint`)}
        selectedKey={facet.visibility ?? 'always'}
        onSelectionChange={(key) =>
          key &&
          onChange({ ...facet, visibility: key as SearchFacetVisibility })
        }
        isDisabled={disabled}
      >
        {VISIBILITIES.map((visibility) => (
          <SelectItem key={visibility} id={visibility}>
            {t(`${KEY}.visibility.${visibility}`)}
          </SelectItem>
        ))}
      </Select>

      <QuantaButton
        variant="primary"
        accent
        size="S"
        className="self-end"
        onPress={onClose}
      >
        {t(`${KEY}.done`)}
      </QuantaButton>
    </div>
  );
}

/**
 * The filters that a search block offers to its visitors: one row for each,
 * which opens to change it in place. They move by dragging, also with the
 * keyboard, and with their menu. A filter that visitors don't see says why.
 *
 * It's a field of the form of the block, and reads the query of the block
 * from it. Registered as `widget: 'search_filters'`.
 */
export function SearchFiltersWidget({
  name,
  value,
  onChange,
  disabled,
  readOnly,
}: FormWidgetProps<SearchFacetSettings[] | null>) {
  const { t } = useTranslation();
  const listId = useId();
  const startersId = useId();
  const { indexes: backendIndexes } = useQuerystringIndexes();
  const indexes = backendIndexes as PartialIndexes;
  const form = useWidgetForm({ name, value: value ?? null, onChange });
  const [querystring] = useFormValue<QuerystringParameter>(form, 'querystring');
  const [groupTitle, setGroupTitle] = useFormValue<string>(form, 'facetsTitle');
  const facets = useMemo(() => (Array.isArray(value) ? value : []), [value]);
  const keys = useMemo(() => itemKeys(facets), [facets]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const isDisabled = !!disabled || !!readOnly;

  const change = (next: SearchFacetSettings[]) =>
    onChange(withItemIds(next) as SearchFacetSettings[]);
  const titleAt = (index: number) => {
    const { title, field } = facets[index];
    return (
      title ||
      (field && (indexes[field]?.title || field)) ||
      t(`${KEY}.untitled`, { position: index + 1 })
    );
  };
  const open = (key: string | null) => {
    setNewKey(null);
    setOpenKey(key);
  };

  const { dragAndDropHooks } = useItemReorder({
    keys,
    titleAt,
    isDisabled: isDisabled || facets.length < 2 || openKey !== null,
    onMove: (from, to) => change(moveItem(facets, from, to)),
  });

  const add = () => {
    const filter = newFilter();
    change([...facets, filter]);
    setOpenKey(filter['@id']);
    setNewKey(filter['@id']);
  };

  const startFrom = (field: FilterStarter) =>
    change([
      {
        ...withField(newFilter(), field, indexes),
        // The index of this one has a technical name.
        ...(field === 'effective' && { title: t(`${KEY}.starters.effective`) }),
      },
    ]);

  const onAction = (index: number, action: ItemAction) => {
    if (action === 'moveUp') change(moveItem(facets, index, index - 1));
    if (action === 'moveDown') change(moveItem(facets, index, index + 1));
    if (action === 'remove') setRemoving(index);
  };

  const starters = facets.length ? [] : getStarters(indexes);

  return (
    <SettingsGroup title={t(`${KEY}.title`)}>
      <span id={listId} className="sr-only">
        {t(`${KEY}.title`)}
      </span>
      {facets.length > 0 && (
        <FormProvider form={form}>
          <ObjectListRows
            mode="accordion"
            labelId={listId}
            isDisabled={isDisabled}
            dragAndDropHooks={dragAndDropHooks}
            onAction={onAction}
            expandedKey={openKey}
            onExpandedChange={open}
            rows={facets.map((facet, index) => {
              const problem = getFilterProblem(
                facets,
                index,
                indexes,
                querystring,
              );
              return {
                key: keys[index],
                title: facet.field || facet.title ? titleAt(index) : '',
                fallbackTitle: titleAt(index),
                summary: summarize(facet, t),
                invalid: problem === 'noField' && keys[index] !== openKey,
                notice:
                  problem && !(problem === 'noField' && keys[index] === openKey)
                    ? t(`${KEY}.problems.${problem}`, { field: facet.field })
                    : undefined,
              };
            })}
            renderPanel={(index) => (
              <FilterEditor
                facet={facets[index]}
                path={`${name}.${index}`}
                indexes={indexes}
                takesFocus={keys[index] === newKey}
                disabled={isDisabled}
                onChange={(facet) =>
                  change(
                    facets.map((current, position) =>
                      position === index ? facet : current,
                    ),
                  )
                }
                onClose={() => open(null)}
              />
            )}
          />
        </FormProvider>
      )}
      {starters.length > 0 && (
        <div
          role="group"
          aria-labelledby={startersId}
          className="flex flex-col gap-2"
        >
          <span
            id={startersId}
            className="text-xs font-medium text-quanta-pigeon"
          >
            {t(`${KEY}.startFrom`)}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {starters.map((field) => (
              <Button
                key={field}
                onPress={() => startFrom(field)}
                isDisabled={isDisabled}
                className={`
                  min-h-8 cursor-pointer rounded-full border border-quanta-silver bg-quanta-air px-3
                  py-1 text-xs text-quanta-space
                  hover:border-quanta-dolphin hover:bg-quanta-snow
                  focus-visible:outline-2 focus-visible:outline-offset-2
                  focus-visible:outline-quanta-cobalt
                `}
              >
                {t(`${KEY}.starters.${field}`)}
              </Button>
            ))}
          </div>
        </div>
      )}
      <AddButton onPress={add} isDisabled={isDisabled}>
        {t(`${KEY}.add`)}
      </AddButton>
      {facets.length > 0 && (
        <TextField
          label={t(`${KEY}.groupTitle`)}
          placeholder={t('blocks.search.filters')}
          value={groupTitle ?? ''}
          onChange={setGroupTitle}
          isDisabled={isDisabled}
        />
      )}
      {removing !== null && (
        <RemoveItemDialog
          title={titleAt(removing)}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            if (keys[removing] === openKey) open(null);
            change(facets.filter((_, index) => index !== removing));
            setRemoving(null);
          }}
        />
      )}
    </SettingsGroup>
  );
}

SearchFiltersWidget.displayName = 'SearchFiltersWidget';
