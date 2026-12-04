import { useId, useCallback, useMemo } from 'react';
import { tv } from 'tailwind-variants';
import type { TextFieldProps as QuantaTextFieldProps } from '@plone/quanta';
import {
  Description,
  fieldBorderStyles,
  FieldError,
  Label,
} from '../Field/Field';

import { focusRing } from '../utils';
import {
  TextField,
  Select,
  SelectItem,
  ComboBox,
  ComboBoxItem,
  Button,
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

const widgetStyles = tv({
  extend: focusRing,
  base: 'mx-1 flex flex-col gap-4 overflow-visible rounded-md p-4',
  variants: {
    isFocused: fieldBorderStyles.variants.isFocusWithin,
    isInvalid: fieldBorderStyles.variants.isInvalid,
    isDisabled: fieldBorderStyles.variants.isDisabled,
  },
});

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
      placeholder="Enter value..."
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

  return (
    <div
      className={`
        flex flex-col gap-4 overflow-visible rounded-md bg-white p-4
        @2xl:flex-row @2xl:items-end
      `}
    >
      <div className="relative z-50 flex-1">
        <ComboBox
          label={index === 0 ? 'List content if' : undefined}
          selectedKey={criterion.i}
          onSelectionChange={(key) => key && handleFieldChange(key as string)}
          isDisabled={disabled}
          placeholder="Search field…"
        >
          {availableFields.map((f) => (
            <ComboBoxItem key={f.name} id={f.name} textValue={f.title}>
              {f.title}
            </ComboBoxItem>
          ))}
        </ComboBox>
      </div>

      <div className="relative z-50 flex-1">
        <Select
          label={index === 0 ? 'Operator' : undefined}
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
      </div>

      <div className="flex-1">
        <CriterionValue
          criterion={criterion}
          field={field}
          label={index === 0 ? 'Value' : undefined}
          disabled={disabled}
          onChange={handleValueChange}
        />
      </div>

      <Button
        onPress={onRemove}
        isDisabled={disabled}
        className={`
          h-fit rounded p-2
          hover:bg-red-100
          lg:h-fit
        `}
        aria-label="Remove criterion"
      >
        <BinIcon size="sm" />
      </Button>
    </div>
  );
}

/**
 * Inner component with the widget UI
 */
function QuerystringWidgetComponent(props: QuerystringWidgetProps) {
  const { label, description, errorMessage, value = {}, onChange } = props;
  const id = useId();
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

  return (
    <div className="group mb-4 flex flex-col gap-1">
      {label && (
        <Label
          id={id}
          className={`
            not-group-data-invalid:not-group-data-readonly:has-[+div:focus]:text-quanta-sapphire
          `}
        >
          {label}
        </Label>
      )}

      <div
        aria-labelledby={id}
        className={widgetStyles({
          isFocusVisible: false,
          isInvalid: !!errorMessage,
        })}
        role="group"
      >
        {/* Query Criteria Section */}
        <div className="space-y-2 overflow-visible">
          <h3 className="text-quanta-slate-900 text-sm font-semibold">
            Criteria
          </h3>

          {synced.query && synced.query.length > 0 ? (
            <div className="@container space-y-2 overflow-visible">
              {synced.query.map((criterion, index) => (
                <QueryCriterionRow
                  key={index}
                  criterion={criterion}
                  index={index}
                  availableFields={availableFields}
                  disabled={false}
                  onChange={(updated) => handleCriterionChange(index, updated)}
                  onRemove={() => handleRemove(index)}
                />
              ))}
            </div>
          ) : (
            <p className="text-quanta-slate-500 text-sm italic">
              No criteria added yet
            </p>
          )}

          <Button
            onPress={handleAddCriterion}
            className={`
              hover:bg-quanta-slate-100
              mt-2 flex items-center gap-2 rounded px-3 py-2 text-sm
            `}
          >
            <AddIcon size="sm" />
            Add another rule
          </Button>
        </div>

        {/* Divider */}
        {!hasNoQueryCriteria && <div className="bg-quanta-slate-200 h-px" />}

        {/* Display Options Section */}
        {!hasNoQueryCriteria && (
          <div className="space-y-4">
            {/* Depth Field - Conditional */}
            {hasPathCriterion && (
              <div className="max-w-xs">
                <TextField
                  label="Depth"
                  type="number"
                  value={String(synced.depth || '')}
                  onChange={(value: string) =>
                    handleValueChange({
                      ...synced,
                      depth: value ? parseInt(value, 10) : undefined,
                    })
                  }
                />
              </div>
            )}

            {/* Sort By Field */}
            <div className="max-w-sm">
              <Select
                label="Sort by"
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
            </div>

            {/* Sort Order Toggle */}
            <div className="flex items-center gap-2">
              <Switch
                isSelected={sortOrderBoolean}
                onChange={(selected: boolean) =>
                  handleValueChange({
                    ...synced,
                    sort_order: selected ? 'descending' : 'ascending',
                  })
                }
              >
                Reverse order
              </Switch>
            </div>

            {/* Results Options Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <TextField
                  label="Maximum results"
                  type="number"
                  value={String(synced.limit || '')}
                  onChange={(value: string) =>
                    handleValueChange({
                      ...synced,
                      limit: value ? parseInt(value, 10) : undefined,
                    })
                  }
                />
              </div>
              <div>
                <TextField
                  label="Paginate every"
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
          </div>
        )}
      </div>

      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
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
