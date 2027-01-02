import {
  useId,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { TextFieldProps as QuantaTextFieldProps } from '@plone/quanta';
import type { QuerystringParameter } from '@plone/types';
import { isDeepEqual } from '@plone/helpers';
import { Description, Label } from '../Field/Field';
import { Button } from 'react-aria-components';
import { iconButtonClass } from '../ObjectListWidget/ItemActions';
import {
  Button as QuantaButton,
  TextField,
  Select,
  SelectItem,
  ComboBox,
  ComboBoxItem,
  MultiSelect,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import {
  QuerystringProvider,
  useQuerystringContext,
  type QuerystringValue,
  type QueryCriterion,
  type FieldMetadata,
} from './QuerystringWidgetContext';
import { AddButton } from './AddButton';
import {
  asList,
  dateFormatter,
  summarizeCriterion,
  type CriterionSummary,
} from './summarizeCriterion';
import {
  getPreviewSearch,
  getVisibleTotal,
} from '@plone/blocks/Listing/pagination';
import { getBlockQuery } from '@plone/blocks/Search/query';
import { useQuerystringResults } from './useQuerystringResults';
import { availableStarters, type Starter } from './starters';
import { BinIcon, ChevronrightIcon } from '@plone/icons';

type BaseFormFieldProps = Pick<
  QuantaTextFieldProps,
  'label' | 'description' | 'errorMessage' | 'placeholder'
>;

// The add button of the criteria list, as the one of the object list widget.
// The title of a group of the widget: "What to list", "Order", "How many".
const groupTitleClass =
  'text-[11px] font-semibold tracking-wider text-quanta-iron uppercase';

interface QuerystringWidgetProps extends BaseFormFieldProps {
  value?: QuerystringValue;
  defaultValue?: QuerystringValue;
  onChange?: (value: QuerystringValue) => void;
  /**
   * What the query is for: the content that a block lists, or the content that
   * visitors search in. The second one may be the whole site, without any
   * criteria, and the widget leaves its order and its size to other fields.
   */
  usage?: 'list' | 'search';
}

const isPath = (criterion: QueryCriterion) => criterion.i === 'path';

const toNumber = (value: string) => {
  const number = parseInt(value, 10);
  return Number.isNaN(number) ? undefined : number;
};

/**
 * The kind of value an operator takes, from its widget in Plone's
 * `@querystring`. An operator without a known widget takes the kind of its
 * field.
 */
export type ValueKind =
  'none' | 'date' | 'dateRange' | 'days' | 'list' | 'choice' | 'text';

export function valueKind(
  field: FieldMetadata | undefined,
  operator: string,
): ValueKind {
  const widget = field?.operators.find((op) => op.value === operator)?.widget;
  switch (widget) {
    case null:
      return 'none';
    case 'DateWidget':
      return 'date';
    case 'DateRangeWidget':
      return 'dateRange';
    case 'RelativeDateWidget':
      return 'days';
    case 'MultipleSelectionWidget':
      return 'list';
    case 'SelectionWidget':
      return field?.valueOptions?.length ? 'choice' : 'text';
    case 'StringWidget':
    case 'ReferenceWidget':
    case 'RelativePathWidget':
      return 'text';
  }
  if (field?.valueType === 'date') return 'date';
  if (field?.valueType === 'select' && field.valueOptions?.length)
    return 'choice';
  return 'text';
}

/**
 * The value of a criterion, in the control its operator takes:
 * - several values, stored as a list as Volto does, for "Matches any of".
 *   Without a vocabulary, such as the tags of a site, the editor types them;
 * - two dates, `[from, to]`, for "Between dates";
 * - a number of days, for "Within last" and the other relative dates;
 * - a date, a choice or a text otherwise.
 */
export function CriterionValue({
  criterion,
  field,
  label,
  disabled,
  onChange,
}: {
  criterion: QueryCriterion;
  field: FieldMetadata | undefined;
  label?: string;
  disabled: boolean;
  onChange: (value: QueryCriterion['v']) => void;
}) {
  const { t } = useTranslation();
  const labelId = useId();
  const options = field?.valueOptions ?? [];

  switch (valueKind(field, criterion.o)) {
    case 'none':
      return null;

    case 'date':
      return (
        <TextField
          label={label}
          type="date"
          value={asList(criterion.v)[0] ?? ''}
          onChange={(value: string) => onChange(value)}
          isDisabled={disabled}
        />
      );

    case 'dateRange': {
      const [from = '', to = ''] = Array.isArray(criterion.v)
        ? criterion.v.map(String)
        : [];
      return (
        <div
          role="group"
          aria-labelledby={labelId}
          className="flex flex-col gap-1"
        >
          <Label id={labelId} elementType="span">
            {label}
          </Label>
          <div className="flex flex-col gap-2">
            <TextField
              label={t('cmsui.widgets.querystring.from')}
              type="date"
              value={from}
              onChange={(value: string) => onChange([value, to])}
              isDisabled={disabled}
            />
            <TextField
              label={t('cmsui.widgets.querystring.to')}
              type="date"
              value={to}
              onChange={(value: string) => onChange([from, value])}
              isDisabled={disabled}
            />
          </div>
        </div>
      );
    }

    case 'days':
      return (
        <TextField
          label={label}
          type="number"
          inputMode="numeric"
          value={asList(criterion.v)[0] ?? ''}
          onChange={(value: string) => onChange(value)}
          isDisabled={disabled}
          description={t('cmsui.widgets.querystring.daysDescription')}
        />
      );

    case 'list': {
      const titles = new Map(
        options.map((option) => [option.value, option.label]),
      );
      return (
        <MultiSelect
          label={label}
          value={asList(criterion.v).map((id) => ({
            id,
            name: titles.get(id) ?? id,
          }))}
          items={options.map((option) => ({
            id: option.value,
            name: option.label,
          }))}
          allowsCustomValue={!options.length}
          description={
            options.length
              ? undefined
              : t('cmsui.widgets.querystring.listDescription')
          }
          onChange={(items) => onChange(items.map((item) => item.id))}
          isDisabled={disabled}
        />
      );
    }

    case 'choice':
      return (
        <Select
          label={label}
          selectedKey={asList(criterion.v)[0] ?? null}
          onSelectionChange={(key) =>
            key !== undefined && key !== null && onChange(String(key))
          }
          isDisabled={disabled}
        >
          {options.map((option) => (
            <SelectItem key={option.value} id={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </Select>
      );

    default:
      return (
        <TextField
          label={label}
          value={String(criterion.v ?? '')}
          onChange={(value: string) => onChange(value)}
          isDisabled={disabled}
          placeholder={t('cmsui.widgets.querystring.valuePlaceholder')}
        />
      );
  }
}

/**
 * A closed criterion, as one line of the query: "Type · Matches any of ·
 * Page, News Item". Pressing it opens the criterion to change it.
 */
function CriterionRow({
  summary,
  depth,
  autoFocus,
  onOpen,
}: {
  summary: CriterionSummary;
  /** The depth of the query, shown with a path criterion. */
  depth: number | undefined;
  autoFocus: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const missing = summary.takesValue && summary.values.length === 0;
  const depthText =
    depth !== undefined
      ? t('cmsui.widgets.querystring.levels', { count: depth })
      : undefined;
  const text = [
    summary.field,
    summary.operator,
    summary.values.join(', '),
    depthText,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Button
      onPress={onOpen}
      autoFocus={autoFocus}
      aria-expanded={false}
      aria-label={t('cmsui.widgets.querystring.edit', {
        criterion: text,
        interpolation: { escapeValue: false },
      })}
      className={`
        flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border bg-quanta-air py-2
        pr-2 pl-3 text-left
        hover:border-quanta-silver hover:bg-quanta-snow
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-quanta-cobalt
        ${missing ? 'border-quanta-candy' : 'border-quanta-smoke'}
      `}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-sm text-quanta-space">
          <span className="font-semibold">{summary.field}</span>{' '}
          <span className="text-quanta-pigeon">{summary.operator}</span>
        </span>
        {(summary.values.length > 0 || depthText) && (
          <span className="flex flex-wrap items-center gap-1">
            {summary.values.map((value, index) => (
              <span
                key={index}
                className={`
                  max-w-full truncate rounded-full bg-quanta-arctic px-2 py-0.5 text-xs font-medium
                  text-quanta-royal
                `}
              >
                {value}
              </span>
            ))}
            {depthText && (
              <span className="text-xs text-quanta-pigeon">{depthText}</span>
            )}
          </span>
        )}
        {missing && (
          <span className="text-xs text-quanta-candy">
            {t('cmsui.widgets.querystring.missingValue')}
          </span>
        )}
      </span>
      <ChevronrightIcon size="sm" className="shrink-0 text-quanta-pigeon" />
    </Button>
  );
}

/**
 * An open criterion: its index, operator and value, and the depth of a path
 * criterion. Only one criterion is open at a time.
 */
function CriterionEditor({
  criterion,
  index,
  availableFields,
  depth,
  fieldLabel,
  disabled,
  onChange,
  onDepthChange,
  onRemove,
  onClose,
}: {
  criterion: QueryCriterion;
  index: number;
  availableFields: FieldMetadata[];
  depth: number | undefined;
  fieldLabel: string;
  disabled: boolean;
  onChange: (criterion: QueryCriterion) => void;
  onDepthChange: (depth: number | undefined) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const field = useMemo(
    () => availableFields.find((f) => f.name === criterion.i),
    [criterion.i, availableFields],
  );
  const takesValue =
    field?.operators.find((op) => op.value === criterion.o)?.widget !== null;

  // Opening a criterion moves the focus to it. Not to its first field: the
  // combo box would open its list.
  useEffect(() => {
    ref.current?.focus();
  }, []);

  const handleFieldChange = (fieldName: string) => {
    const newField = availableFields.find((f) => f.name === fieldName);
    onChange({
      i: fieldName,
      o: newField?.operators?.[0]?.value ?? '',
      v: '',
    });
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={`
        rounded-lg border-[1.5px] border-quanta-cobalt bg-quanta-air
        shadow-[0_4px_12px_rgb(11_120_208/0.12)] outline-none
      `}
    >
      <div className="flex items-center justify-between gap-2 py-1 pr-1 pl-3">
        <span id={titleId} className="text-xs font-semibold text-quanta-iron">
          {t('cmsui.widgets.querystring.criterion', { position: index + 1 })}
        </span>
        <Button
          onPress={onRemove}
          isDisabled={disabled}
          className={`
            ${iconButtonClass}
            hover:bg-quanta-ballet hover:text-quanta-candy
          `}
          aria-label={t('cmsui.widgets.querystring.remove')}
        >
          <BinIcon size="sm" />
        </Button>
      </div>
      <div
        className={`
          flex flex-col gap-3 px-3 pb-3
          *:min-w-0
        `}
      >
        <ComboBox
          label={fieldLabel}
          selectedKey={criterion.i}
          onSelectionChange={(key) => key && handleFieldChange(key as string)}
          isDisabled={disabled}
          placeholder={t('cmsui.widgets.querystring.fieldPlaceholder')}
        >
          {availableFields.map((f) => (
            <ComboBoxItem key={f.name} id={f.name} textValue={f.title}>
              {f.title}
            </ComboBoxItem>
          ))}
        </ComboBox>

        <Select
          label={t('cmsui.widgets.querystring.operator')}
          selectedKey={criterion.o}
          onSelectionChange={(key) => {
            if (!key || key === criterion.o) return;
            // A value of another kind would be read wrong: a date is no
            // number of days, and a range is two dates.
            onChange({
              ...criterion,
              o: key as string,
              v:
                valueKind(field, key as string) ===
                valueKind(field, criterion.o)
                  ? criterion.v
                  : '',
            });
          }}
          isDisabled={disabled || !field}
        >
          {field?.operators?.map((op) => (
            <SelectItem key={op.value} id={op.value}>
              {op.label}
            </SelectItem>
          ))}
        </Select>

        {takesValue && (
          <CriterionValue
            criterion={criterion}
            field={field}
            label={t('cmsui.widgets.querystring.value')}
            disabled={disabled}
            onChange={(v) => onChange({ ...criterion, v })}
          />
        )}

        {isPath(criterion) && (
          <TextField
            label={t('cmsui.widgets.querystring.depth')}
            description={t('cmsui.widgets.querystring.depthDescription')}
            type="number"
            value={depth === undefined ? '' : String(depth)}
            onChange={(value: string) => onDepthChange(toNumber(value))}
            isDisabled={disabled}
          />
        )}

        <QuantaButton
          variant="primary"
          accent
          size="S"
          className="self-end"
          onPress={onClose}
        >
          {t('cmsui.widgets.querystring.done')}
        </QuantaButton>
      </div>
    </div>
  );
}

/**
 * How many items the query finds, live, so the editor knows the listing
 * shows something.
 */
function MatchCount({
  value,
  isSearch,
}: {
  value: QuerystringValue;
  isSearch: boolean;
}) {
  const { t } = useTranslation();
  // The search of the first page of the block's preview, so both share it.
  const querystring = (
    isSearch ? { ...value, query: getBlockQuery(value as any) } : value
  ) as QuerystringParameter;
  const results = useQuerystringResults(getPreviewSearch(querystring, 1));
  const { loading, loaded } = results;
  // The results the offset skips aren't in the listing.
  const total = getVisibleTotal(results.total, querystring);
  const shown = value.limit ? Math.min(total, value.limit) : total;
  const pages = value.b_size ? Math.ceil(shown / value.b_size) : 1;

  const tone = !loaded
    ? 'bg-quanta-snow text-quanta-iron'
    : total === 0
      ? 'bg-quanta-cream text-quanta-bronze'
      : 'bg-quanta-snow text-quanta-space';

  return (
    <div
      role="status"
      className={`
        flex items-center gap-2 rounded-lg px-3 py-2 text-xs
        ${tone}
      `}
    >
      {!loaded || loading ? (
        t('cmsui.widgets.querystring.counting')
      ) : total === 0 ? (
        <>
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full bg-quanta-gold"
          />
          <span>
            <strong className="font-semibold">
              {t('cmsui.widgets.querystring.noMatches')}
            </strong>{' '}
            {t('cmsui.widgets.querystring.noMatchesHint')}
          </span>
        </>
      ) : (
        <>
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full bg-quanta-neon"
          />
          <span>
            <strong className="font-semibold">
              {t(
                isSearch
                  ? 'cmsui.widgets.querystring.search.matches'
                  : 'cmsui.widgets.querystring.matches',
                { count: total },
              )}
            </strong>
            {!isSearch && pages > 1 && (
              <span className="text-quanta-iron">
                {' · '}
                {t('cmsui.widgets.querystring.pages', { count: pages })}
              </span>
            )}
          </span>
        </>
      )}
    </div>
  );
}

/**
 * Inner component with the widget UI
 */
function QuerystringWidgetComponent(props: QuerystringWidgetProps) {
  const {
    label,
    description,
    errorMessage,
    value = {},
    onChange,
    usage = 'list',
  } = props;
  const isSearch = usage === 'search';
  // Outside a React Aria field there is no validation result to resolve a
  // function message with, so only a text message is shown.
  const error = typeof errorMessage === 'string' ? errorMessage : undefined;
  const { t, i18n } = useTranslation();
  const id = useId();
  const descriptionId = useId();
  const whatId = useId();
  const orderId = useId();
  const howManyId = useId();
  const startersId = useId();
  const {
    availableFields,
    availableSortFields,
    value: contextValue,
    setValue,
    addCriterion,
    removeCriterion,
    updateCriterion,
  } = useQuerystringContext();
  // The open criterion, and the one whose row takes the focus once closed.
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const formatDate = useMemo(
    () => dateFormatter(i18n.language),
    [i18n.language],
  );

  // Sync context value with prop value
  const synced = useMemo(
    () => ({ ...value, ...contextValue }),
    [value, contextValue],
  );

  // Something else changed the value, such as an undo, or another field of the
  // form that has the order of the same query.
  const valueSignature = JSON.stringify(props.value);
  useEffect(() => {
    if (props.value && !isDeepEqual(props.value, contextValue)) {
      setValue(props.value);
    }
    // Only when the value changes, and not each time it's another object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueSignature]);

  const handleValueChange = useCallback(
    (newValue: QuerystringValue) => {
      setValue(newValue);
      onChange?.(newValue);
    },
    [onChange, setValue],
  );

  const handleCriterionChange = useCallback(
    (index: number, criterion: QueryCriterion) => {
      updateCriterion(index, criterion);
      const query = [...(synced.query ?? [])];
      query[index] = criterion;
      handleValueChange({ ...synced, query });
    },
    [synced, updateCriterion, handleValueChange],
  );

  const handleRemove = useCallback(
    (index: number) => {
      removeCriterion(index);
      const query = synced.query?.filter((_, i) => i !== index) ?? [];
      // The depth only applies to a path criterion.
      const depth = query.some(isPath) ? synced.depth : undefined;
      handleValueChange({ ...synced, query, depth });
      setOpenIndex(null);
      setFocusIndex(null);
    },
    [synced, removeCriterion, handleValueChange],
  );

  const handleAddCriterion = useCallback(() => {
    addCriterion();
    const query = [
      ...(synced.query ?? []),
      {
        i: availableFields[0]?.name ?? '',
        o: availableFields[0]?.operators?.[0]?.value ?? '',
        v: '',
      },
    ];
    handleValueChange({ ...synced, query });
    setOpenIndex(query.length - 1);
  }, [synced, addCriterion, availableFields, handleValueChange]);

  const starters = useMemo(
    () => availableStarters(availableFields, availableSortFields),
    [availableFields, availableSortFields],
  );

  // A starter fills the empty query, and the focus goes to its first line.
  const applyStarter = (starter: Starter) => {
    handleValueChange({ ...synced, ...starter.value });
    setOpenIndex(null);
    setFocusIndex(0);
  };

  const closeCriterion = (index: number) => {
    setOpenIndex(null);
    setFocusIndex(index);
  };

  const query = synced.query ?? [];
  const sortField = availableSortFields.find(
    (field) => field.value === synced.sort_on,
  );

  const addButton = (
    <AddButton onPress={handleAddCriterion}>
      {t('cmsui.widgets.querystring.add')}
    </AddButton>
  );

  return (
    <div className="mb-4 flex flex-col gap-3">
      {/* A search is a group of its form, which its title already names. */}
      {!isSearch && (label || description) && (
        <div className="flex flex-col gap-1">
          {label && (
            <Label id={id} className={error ? 'text-quanta-candy' : undefined}>
              {label}
            </Label>
          )}
          {description && (
            <Description id={descriptionId}>{description}</Description>
          )}
        </div>
      )}

      <div
        role="group"
        aria-labelledby={label && !isSearch ? id : undefined}
        aria-describedby={description && !isSearch ? descriptionId : undefined}
        className="flex flex-col gap-4"
      >
        <div
          role="group"
          aria-labelledby={whatId}
          className="flex flex-col gap-2"
        >
          <span id={whatId} className={groupTitleClass}>
            {isSearch
              ? t('cmsui.widgets.querystring.search.where')
              : t('cmsui.widgets.querystring.whatToList')}
          </span>
          {query.length > 0 ? (
            <>
              <ol className="flex list-none flex-col gap-1 p-0">
                {query.map((criterion, index) => {
                  const field = availableFields.find(
                    (f) => f.name === criterion.i,
                  );
                  return (
                    <li key={index} className="flex flex-col gap-1">
                      {index > 0 && (
                        <span className="pl-3 text-[11px] text-quanta-pigeon">
                          {t('cmsui.widgets.querystring.and')}
                        </span>
                      )}
                      {openIndex === index ? (
                        <CriterionEditor
                          criterion={criterion}
                          index={index}
                          availableFields={availableFields}
                          depth={synced.depth}
                          fieldLabel={
                            isSearch
                              ? t('cmsui.widgets.querystring.search.field')
                              : t('cmsui.widgets.querystring.field')
                          }
                          disabled={false}
                          onChange={(updated) =>
                            handleCriterionChange(index, updated)
                          }
                          onDepthChange={(depth) =>
                            handleValueChange({ ...synced, depth })
                          }
                          onRemove={() => handleRemove(index)}
                          onClose={() => closeCriterion(index)}
                        />
                      ) : (
                        <CriterionRow
                          summary={summarizeCriterion(
                            criterion,
                            field,
                            formatDate,
                            t('cmsui.widgets.querystring.thisPage'),
                            (count) =>
                              t('cmsui.widgets.querystring.days', { count }),
                          )}
                          depth={isPath(criterion) ? synced.depth : undefined}
                          autoFocus={focusIndex === index}
                          onOpen={() => {
                            setFocusIndex(null);
                            setOpenIndex(index);
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              {addButton}
              <MatchCount value={synced} isSearch={isSearch} />
            </>
          ) : (
            <div
              className={`
                flex flex-col items-center gap-3 rounded-lg border-[1.5px] border-dashed
                border-quanta-silver px-4 py-4 text-center text-sm text-quanta-iron
              `}
            >
              {isSearch
                ? t('cmsui.widgets.querystring.search.empty')
                : t('cmsui.widgets.querystring.empty')}
              {addButton}
            </div>
          )}
          {!isSearch && query.length === 0 && starters.length > 0 && (
            <div
              role="group"
              aria-labelledby={startersId}
              className="flex flex-col gap-2"
            >
              <span
                id={startersId}
                className="text-xs font-medium text-quanta-pigeon"
              >
                {t('cmsui.widgets.querystring.startFrom')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {starters.map((starter) => (
                  <Button
                    key={starter.id}
                    onPress={() => applyStarter(starter)}
                    className={`
                      min-h-8 cursor-pointer rounded-full border border-quanta-silver bg-quanta-air
                      px-3 py-1 text-xs text-quanta-space
                      hover:border-quanta-dolphin hover:bg-quanta-snow
                      focus-visible:outline-2 focus-visible:outline-offset-2
                      focus-visible:outline-quanta-cobalt
                    `}
                  >
                    {t(`cmsui.widgets.querystring.starters.${starter.id}`)}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>

        {!isSearch && query.length > 0 && (
          <>
            <div
              role="group"
              aria-labelledby={orderId}
              className="flex flex-col gap-2 border-t border-quanta-smoke pt-4"
            >
              <span id={orderId} className={groupTitleClass}>
                {t('cmsui.widgets.querystring.order')}
              </span>
              <Select
                label={t('cmsui.widgets.querystring.sortOn')}
                selectedKey={synced.sort_on ?? null}
                onSelectionChange={(key) =>
                  key &&
                  handleValueChange({
                    ...synced,
                    sort_on: key as string,
                  })
                }
              >
                {availableSortFields.map((field) => (
                  <SelectItem key={field.value} id={field.value}>
                    {field.label}
                  </SelectItem>
                ))}
              </Select>
              <ToggleButtonGroup
                aria-label={t('cmsui.widgets.querystring.direction')}
                selectionMode="single"
                disallowEmptySelection
                isDisabled={!synced.sort_on}
                selectedKeys={[synced.sort_order ?? 'ascending']}
                onSelectionChange={(keys) => {
                  const [order] = [...keys];
                  if (order)
                    handleValueChange({
                      ...synced,
                      sort_order: order as 'ascending' | 'descending',
                    });
                }}
                className={`
                  grid w-full grid-cols-2
                  *:min-h-9
                `}
              >
                <ToggleButton id="ascending">
                  {sortField?.isDate
                    ? t('cmsui.widgets.querystring.oldestFirst')
                    : t('cmsui.widgets.querystring.ascending')}
                </ToggleButton>
                <ToggleButton id="descending">
                  {sortField?.isDate
                    ? t('cmsui.widgets.querystring.newestFirst')
                    : t('cmsui.widgets.querystring.descending')}
                </ToggleButton>
              </ToggleButtonGroup>
            </div>

            <div
              role="group"
              aria-labelledby={howManyId}
              className="flex flex-col gap-2 border-t border-quanta-smoke pt-4"
            >
              <span id={howManyId} className={groupTitleClass}>
                {t('cmsui.widgets.querystring.howMany')}
              </span>
              <div
                className={`
                  grid grid-cols-2 items-start gap-3
                  *:min-w-0
                `}
              >
                <TextField
                  label={t('cmsui.widgets.querystring.batchSize')}
                  type="number"
                  value={String(synced.b_size || '')}
                  onChange={(value: string) =>
                    handleValueChange({ ...synced, b_size: toNumber(value) })
                  }
                />
                <TextField
                  label={t('cmsui.widgets.querystring.limit')}
                  type="number"
                  placeholder={t('cmsui.widgets.querystring.all')}
                  value={String(synced.limit || '')}
                  onChange={(value: string) =>
                    handleValueChange({ ...synced, limit: toNumber(value) })
                  }
                />
                <TextField
                  className="col-span-2"
                  label={t('cmsui.widgets.querystring.offset')}
                  description={t('cmsui.widgets.querystring.offsetDescription')}
                  type="number"
                  placeholder="0"
                  value={String(synced.offset || '')}
                  onChange={(value: string) =>
                    handleValueChange({ ...synced, offset: toNumber(value) })
                  }
                />
              </div>
            </div>
          </>
        )}
      </div>

      {error && <span className="text-xs text-quanta-candy">{error}</span>}
    </div>
  );
}

export function QuerystringWidget(props: QuerystringWidgetProps) {
  const { label, description, errorMessage, value, defaultValue, ...rest } =
    props;
  const initialValue = value ?? defaultValue;

  return (
    <QuerystringProvider initialValue={initialValue}>
      <QuerystringWidgetComponent
        label={label}
        description={description}
        errorMessage={errorMessage}
        value={initialValue}
        {...rest}
      />
    </QuerystringProvider>
  );
}

QuerystringWidget.displayName = 'QuerystringWidget';
