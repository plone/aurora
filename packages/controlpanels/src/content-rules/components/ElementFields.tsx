import { useCallback } from 'react';
import {
  MultiSelect,
  NumberField,
  Select,
  Switch,
  TextAreaField,
  TextField,
} from '@plone/quanta';
import { useTranslate } from '../../provider/ControlPanelsProvider';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { fieldControl, termTitles } from '../elementFields';
import { messages } from '../messages';
import type {
  ElementField,
  ElementSchema,
  ElementValues,
  VocabularyTerm,
} from '../types';
import { PlacePicker } from './PlacePicker';

interface FieldProps {
  field: ElementField;
  value: unknown;
  onChange: (value: unknown) => void;
  isRequired: boolean;
  isMissing: boolean;
}

function VocabularyField({
  vocabulary,
  isMultiple,
  field,
  value,
  onChange,
  isRequired,
  isMissing,
}: FieldProps & { vocabulary: string; isMultiple: boolean }) {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const load = useCallback(
    async () => termTitles(await driver.getVocabulary(vocabulary)),
    [driver, vocabulary],
  );
  const { data: terms = [], error } = useDriverData<VocabularyTerm[]>(load);

  const selected = (isMultiple ? ((value as string[]) ?? []) : [value]).filter(
    (id): id is string => typeof id === 'string' && id !== '',
  );
  // A value whose term is gone, such as a deleted type, stays visible.
  const items = [
    ...terms,
    ...selected
      .filter((id) => !terms.some((term) => term.id === id))
      .map((id) => ({ id, title: id })),
  ];
  const errorMessage = error
    ? error.message
    : isMissing
      ? t(messages.fieldRequired)
      : undefined;

  if (isMultiple) {
    const options = items.map(({ id, title }) => ({ id, name: title }));
    return (
      <MultiSelect
        label={field.title}
        description={field.description}
        placeholder={t(messages.addValue)}
        items={options}
        value={selected.flatMap(
          (id) => options.find((option) => option.id === id) ?? [],
        )}
        onChange={(next) => onChange(next.map(({ id }) => id))}
        isRequired={isRequired}
        isInvalid={!!errorMessage}
        errorMessage={errorMessage}
        validationBehavior="aria"
      />
    );
  }
  return (
    <Select
      label={field.title}
      description={field.description}
      placeholder={t(messages.chooseValue)}
      items={items.map(({ id, title }) => ({ value: id, label: title }))}
      selectedKey={selected[0] ?? null}
      onSelectionChange={(key) => onChange(key === null ? null : String(key))}
      isRequired={isRequired}
      isInvalid={!!errorMessage}
      errorMessage={errorMessage}
      validationBehavior="aria"
    />
  );
}

function Field(props: FieldProps) {
  const { field, value, onChange, isRequired, isMissing } = props;
  const t = useTranslate();
  const control = fieldControl(field);
  const common = {
    label: field.title,
    description: field.description || undefined,
    isRequired,
    isInvalid: isMissing,
    errorMessage: isMissing ? t(messages.fieldRequired) : undefined,
    validationBehavior: 'aria' as const,
  };

  switch (control.kind) {
    case 'boolean':
      return (
        <Switch
          isSelected={!!value}
          onChange={onChange}
          description={field.description || undefined}
        >
          {field.title}
        </Switch>
      );
    case 'number':
      return (
        <NumberField
          {...common}
          value={typeof value === 'number' ? value : NaN}
          onChange={(next) => onChange(Number.isNaN(next) ? null : next)}
          // Plone doesn't check it, and a rule with 20.5 as its logging level
          // breaks what starts it.
          formatOptions={
            field.type === 'integer' ? { maximumFractionDigits: 0 } : undefined
          }
        />
      );
    case 'choice':
      return (
        <Select
          {...common}
          items={control.choices.map(({ id, title }) => ({
            value: id,
            label: title,
          }))}
          selectedKey={(value as string) ?? null}
          onSelectionChange={(key) =>
            onChange(key === null ? null : String(key))
          }
        />
      );
    case 'vocabulary':
    case 'multiple':
      return (
        <VocabularyField
          {...props}
          vocabulary={control.vocabulary}
          isMultiple={control.kind === 'multiple'}
        />
      );
    case 'folder':
      return (
        <PlacePicker
          label={field.title}
          value={(value as string) || null}
          onChange={(place) => onChange(place?.path ?? null)}
          isRequired={isRequired}
          isInvalid={isMissing}
          errorMessage={isMissing ? t(messages.fieldRequired) : undefined}
        />
      );
    case 'textarea':
      return (
        <TextAreaField
          {...common}
          value={(value as string) ?? ''}
          onChange={onChange}
        />
      );
    default:
      return (
        <TextField
          {...common}
          value={(value as string) ?? ''}
          onChange={onChange}
        />
      );
  }
}

/** The settings of a condition or action, from its schema. */
export function ElementFields({
  schema,
  values,
  onChange,
  missing,
}: {
  schema: ElementSchema;
  values: ElementValues;
  onChange: (values: ElementValues) => void;
  /** Required fields to mark as empty. */
  missing: string[];
}) {
  return (
    <>
      {schema.fieldsets
        .flatMap((fieldset) => fieldset.fields)
        .filter((name) => schema.properties[name])
        .map((name) => (
          <Field
            key={name}
            field={schema.properties[name]}
            value={values[name]}
            onChange={(value) => onChange({ ...values, [name]: value })}
            isRequired={schema.required.includes(name)}
            isMissing={missing.includes(name)}
          />
        ))}
    </>
  );
}
