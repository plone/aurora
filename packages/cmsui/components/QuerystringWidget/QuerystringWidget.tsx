import { useId, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextFieldProps as QuantaTextFieldProps } from '@plone/quanta';
import { Description, Label } from '../Field/Field';
import { Button } from 'react-aria-components';
import { iconButtonClass } from '../ObjectListWidget/ItemActions';
import {
  TextField,
  Select,
  SelectItem,
  ComboBox,
  ComboBoxItem,
  Switch,
  MultiSelect,
} from '@plone/quanta';
import {
  QuerystringProvider,
  useQuerystringContext,
  type QuerystringValue,
  type QueryCriterion,
  type FieldMetadata,
} from './QuerystringWidgetContext';
import { BinIcon, AddIcon } from '@plone/icons';

type BaseFormFieldProps = Pick<
  QuantaTextFieldProps,
  'label' | 'description' | 'errorMessage' | 'placeholder'
>;

// The add button of the criteria list, as the one of the object list widget.
const addCriterionButtonClass = `
  flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg
  border-2 border-dashed border-quanta-azure bg-quanta-arctic/60 px-4 py-2 text-sm
  font-bold text-quanta-sapphire
  hover:border-solid hover:border-quanta-sapphire hover:bg-quanta-arctic
  focus-visible:outline-2 focus-visible:outline-offset-2
  focus-visible:outline-quanta-cobalt
  disabled:cursor-not-allowed disabled:opacity-50
`;

interface QuerystringWidgetProps extends BaseFormFieldProps {
  value?: QuerystringValue;
  defaultValue?: QuerystringValue;
  onChange?: (value: QuerystringValue) => void;
}

const asList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map(String)
    : value === undefined || value === null || value === ''
      ? []
      : [String(value)];

/**
 * The value of a criterion. Its operator's widget decides the control:
 * Plone's `MultipleSelectionWidget` ("Matches any of") takes several values,
 * which are stored as a list, as Volto does.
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
  const widget = field?.operators.find(
    (operator) => operator.value === criterion.o,
  )?.widget;
  const options = field?.valueOptions ?? [];

  if (field?.valueType === 'date') {
    return (
      <TextField
        label={label}
        type="date"
        value={criterion.v}
        onChange={(value: string) => onChange(value)}
        isDisabled={disabled}
      />
    );
  }

  if (options.length && widget === 'MultipleSelectionWidget') {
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
        onChange={(items) => onChange(items.map((item) => item.id))}
        isDisabled={disabled}
      />
    );
  }

  if (options.length && field?.valueType === 'select') {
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
  }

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

/**
 * Query builder row component for individual criteria
 */
function QueryCriterionRow({
  criterion,
  index,
  availableFields,
  disabled,
  onChange,
  onRemove,
}: {
  criterion: QueryCriterion;
  index: number;
  availableFields: FieldMetadata[];
  disabled: boolean;
  onChange: (criterion: QueryCriterion) => void;
  onRemove: () => void;
}) {
  const field = useMemo(
    () => availableFields.find((f) => f.name === criterion.i),
    [criterion.i, availableFields],
  );

  const handleFieldChange = (fieldName: string) => {
    const newField = availableFields.find((f) => f.name === fieldName);
    onChange({
      i: fieldName,
      o: newField?.operators?.[0]?.value ?? '',
      v: '',
    });
  };

  const handleOperatorChange = (operator: string) => {
    onChange({
      ...criterion,
      o: operator,
    });
  };

  const handleValueChange = (newValue: QueryCriterion['v']) => {
    onChange({
      ...criterion,
      v: newValue,
    });
  };

  const { t } = useTranslation();
  const titleId = useId();

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="border-quanta-smoke bg-quanta-air @container rounded-lg border"
    >
      <div className="flex items-center justify-between gap-2 py-1 pr-1 pl-3">
        <span id={titleId} className="text-quanta-iron text-xs font-semibold">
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
          grid grid-cols-1 gap-3 px-3 pb-3
          *:min-w-0
          @lg:grid-cols-3
        `}
      >
        <ComboBox
          label={t('cmsui.widgets.querystring.field')}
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
          onSelectionChange={(key) =>
            key && handleOperatorChange(key as string)
          }
          isDisabled={disabled || !field}
        >
          {field?.operators?.map((op) => (
            <SelectItem key={op.value} id={op.value}>
              {op.label}
            </SelectItem>
          ))}
        </Select>

        <CriterionValue
          criterion={criterion}
          field={field}
          label={t('cmsui.widgets.querystring.value')}
          disabled={disabled}
          onChange={handleValueChange}
        />
      </div>
    </div>
  );
}

/**
 * Inner component with the widget UI
 */
function QuerystringWidgetComponent(props: QuerystringWidgetProps) {
  const { label, description, errorMessage, value = {}, onChange } = props;
  // Outside a React Aria field there is no validation result to resolve a
  // function message with, so only a text message is shown.
  const error = typeof errorMessage === 'string' ? errorMessage : undefined;
  const { t } = useTranslation();
  const id = useId();
  const descriptionId = useId();
  const {
    availableFields,
    availableSortFields,
    value: contextValue,
    setValue,
    addCriterion,
    removeCriterion,
    updateCriterion,
  } = useQuerystringContext();
  // Sync context value with prop value
  const synced = useMemo(
    () => ({ ...value, ...contextValue }),
    [value, contextValue],
  );

  // Handle changes by transforming and calling onChange
  const handleValueChange = useCallback(
    (newValue: QuerystringValue) => {
      // Transform sort_order_boolean to sort_order if needed
      const transformedValue = newValue;
      if ('sort_order_boolean' in newValue) {
        const { sort_order_boolean } = newValue as any;
        transformedValue.sort_order = sort_order_boolean
          ? 'descending'
          : 'ascending';
        delete (transformedValue as any).sort_order_boolean;
      }

      setValue(transformedValue);
      onChange?.(transformedValue);
    },
    [onChange, setValue],
  );

  const handleCriterionChange = useCallback(
    (index: number, criterion: QueryCriterion) => {
      updateCriterion(index, criterion);
      const updated = {
        ...synced,
        query: synced.query ? [...synced.query] : [],
      };
      if (!updated.query) updated.query = [];
      updated.query[index] = criterion;
      handleValueChange(updated);
    },
    [synced, updateCriterion, handleValueChange],
  );

  const handleRemove = useCallback(
    (index: number) => {
      removeCriterion(index);
      const updated = {
        ...synced,
        query: synced.query?.filter((_, i) => i !== index),
      };
      handleValueChange(updated);
    },
    [synced, removeCriterion, handleValueChange],
  );

  const handleAddCriterion = useCallback(() => {
    addCriterion();
    const updated = {
      ...synced,
      query: [
        ...(synced.query ?? []),
        {
          i: availableFields[0]?.name ?? '',
          o: availableFields[0]?.operators?.[0]?.value ?? '',
          v: '',
        },
      ],
    };
    handleValueChange(updated);
  }, [synced, addCriterion, availableFields, handleValueChange]);

  const hasNoQueryCriteria = !synced.query || synced.query.length === 0;
  const hasPathCriterion = synced.query?.some((q) => q.i === 'path');
  const sortOrderBoolean = synced.sort_order === 'descending';

  const addButton = (
    <Button onPress={handleAddCriterion} className={addCriterionButtonClass}>
      <span
        aria-hidden
        className={`
          bg-quanta-sapphire text-quanta-air flex size-5 items-center justify-center rounded-full
          [&_svg]:size-4
        `}
      >
        <AddIcon />
      </span>
      {t('cmsui.widgets.querystring.add')}
    </Button>
  );

  return (
    <div className="mb-4 flex flex-col gap-3">
      {(label || description) && (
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
        aria-labelledby={label ? id : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className="flex flex-col gap-4"
      >
        {/* Query Criteria Section */}
        <div className="flex flex-col gap-2">
          {synced.query && synced.query.length > 0 ? (
            <>
              <ol className="flex list-none flex-col gap-2 p-0">
                {synced.query.map((criterion, index) => (
                  <li key={index}>
                    <QueryCriterionRow
                      criterion={criterion}
                      index={index}
                      availableFields={availableFields}
                      disabled={false}
                      onChange={(updated) =>
                        handleCriterionChange(index, updated)
                      }
                      onRemove={() => handleRemove(index)}
                    />
                  </li>
                ))}
              </ol>
              {addButton}
            </>
          ) : (
            <div
              className={`
                border-quanta-smoke text-quanta-pigeon flex flex-col items-center gap-3 rounded-lg
                border-[1.5px] border-dashed px-4 py-5 text-center text-sm
              `}
            >
              {t('cmsui.widgets.querystring.empty')}
              {addButton}
            </div>
          )}
        </div>

        {/* Display Options Section */}
        {!hasNoQueryCriteria && (
          <div
            className={`border-quanta-smoke @container flex flex-col gap-4 border-t pt-4`}
          >
            {/* Depth Field - Conditional */}
            {hasPathCriterion && (
              <TextField
                label={t('cmsui.widgets.querystring.depth')}
                type="number"
                value={String(synced.depth || '')}
                onChange={(value: string) =>
                  handleValueChange({
                    ...synced,
                    depth: value ? parseInt(value, 10) : undefined,
                  })
                }
              />
            )}

            {/* Sort By Field */}
            <Select
              label={t('cmsui.widgets.querystring.sortOn')}
              selectedKey={synced.sort_on}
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

            {/* Sort Order Toggle */}
            <Switch
              isSelected={sortOrderBoolean}
              onChange={(selected: boolean) =>
                handleValueChange({
                  ...synced,
                  sort_order: selected ? 'descending' : 'ascending',
                })
              }
            >
              {t('cmsui.widgets.querystring.reverse')}
            </Switch>

            {/* Results Options Row */}
            <div
              className={`
                grid grid-cols-2 items-end gap-3
                *:min-w-0
              `}
            >
              <TextField
                label={t('cmsui.widgets.querystring.limit')}
                type="number"
                value={String(synced.limit || '')}
                onChange={(value: string) =>
                  handleValueChange({
                    ...synced,
                    limit: value ? parseInt(value, 10) : undefined,
                  })
                }
              />
              <TextField
                label={t('cmsui.widgets.querystring.batchSize')}
                type="number"
                value={String(synced.b_size || '')}
                onChange={(value: string) =>
                  handleValueChange({
                    ...synced,
                    b_size: value ? parseInt(value, 10) : undefined,
                  })
                }
              />
            </div>
          </div>
        )}
      </div>

      {error && <span className="text-quanta-candy text-xs">{error}</span>}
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
