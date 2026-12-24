import {
  Checkbox,
  NumberField,
  Select,
  TextAreaField,
  TextField,
} from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';
import type { UserSchemaField } from '../../types';
import { fieldKind, type Values } from '../../userForm';

/** Two columns where they fit. */
export const FIELDS_GRID = `
  grid grid-cols-1 items-start gap-4
  sm:grid-cols-2
`;

export interface UserSchemaFieldsProps {
  fields: UserSchemaField[];
  values: Values;
  onChange: (name: string, value: unknown) => void;
  isDisabled?: boolean;
  /** Shows the values, readable and not to be changed. */
  isReadOnly?: boolean;
  /** Fields to mark as missing their value. */
  missing?: string[];
}

/**
 * The profile fields the site defines (`@userschema`). The kinds of field the
 * panel can't edit, such as the portrait, are named below the others. They go in
 * the form's grid (`FIELDS_GRID`), the long ones across it.
 */
export function UserSchemaFields({
  fields,
  values,
  onChange,
  isDisabled,
  isReadOnly,
  missing = [],
}: UserSchemaFieldsProps) {
  const t = useTranslate();
  const unsupported = fields.filter((field) => !fieldKind(field));
  return (
    <>
      {fields.map((field) => {
        const { name } = field;
        const value = values[name];
        const common = {
          label: field.title,
          // Plone's descriptions keep the indentation of the source.
          description: field.description?.trim().replace(/\s+/g, ' '),
          isDisabled,
          isReadOnly,
          isRequired: field.required,
          isInvalid: missing.includes(name),
          errorMessage: t(messages.userRequired),
        };
        switch (fieldKind(field)) {
          case 'text':
            return (
              <TextField
                key={name}
                {...common}
                type={
                  field.widget === 'email' || field.widget === 'url'
                    ? field.widget
                    : 'text'
                }
                value={String(value ?? '')}
                onChange={(text) => onChange(name, text)}
              />
            );
          case 'textarea':
            return (
              <TextAreaField
                key={name}
                {...common}
                className="col-span-full"
                value={String(value ?? '')}
                onChange={(text) => onChange(name, text)}
              />
            );
          case 'choice':
            // A Select can't be read-only.
            return isReadOnly ? (
              <TextField
                key={name}
                {...common}
                value={
                  field.choices?.find((choice) => choice.value === value)
                    ?.title ?? String(value ?? '')
                }
              />
            ) : (
              <Select
                key={name}
                {...common}
                value={value ? String(value) : null}
                onChange={(key) => onChange(name, key)}
                items={field.choices?.map((choice) => ({
                  label: choice.title,
                  value: choice.value,
                }))}
              />
            );
          case 'number':
            return (
              <NumberField
                key={name}
                {...common}
                value={typeof value === 'number' ? value : NaN}
                onChange={(number) =>
                  onChange(name, Number.isNaN(number) ? null : number)
                }
              />
            );
          case 'boolean':
            return (
              <div key={name} className="col-span-full">
                <Checkbox
                  description={common.description}
                  isDisabled={isDisabled}
                  isReadOnly={isReadOnly}
                  isSelected={value === true}
                  onChange={(selected) => onChange(name, selected)}
                >
                  {field.title}
                </Checkbox>
              </div>
            );
          default:
            return null;
        }
      })}
      {unsupported.length > 0 && (
        <p className="col-span-full m-0 text-xs text-quanta-pigeon">
          {t(messages.userUnsupportedFields, {
            fields: unsupported.map((field) => field.title).join(', '),
          })}
        </p>
      )}
    </>
  );
}
