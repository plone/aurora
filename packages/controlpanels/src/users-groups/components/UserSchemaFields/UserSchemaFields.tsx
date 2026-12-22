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

export interface UserSchemaFieldsProps {
  fields: UserSchemaField[];
  values: Values;
  onChange: (name: string, value: unknown) => void;
  isDisabled?: boolean;
  /** Fields to mark as missing their value. */
  missing?: string[];
}

/**
 * The profile fields the site defines (`@userschema`). The kinds of field the
 * panel can't edit, such as the portrait, are named below the others.
 */
export function UserSchemaFields({
  fields,
  values,
  onChange,
  isDisabled,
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
                value={String(value ?? '')}
                onChange={(text) => onChange(name, text)}
              />
            );
          case 'choice':
            return (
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
              <Checkbox
                key={name}
                description={common.description}
                isDisabled={isDisabled}
                isSelected={value === true}
                onChange={(selected) => onChange(name, selected)}
              >
                {field.title}
              </Checkbox>
            );
          default:
            return null;
        }
      })}
      {unsupported.length > 0 && (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.userUnsupportedFields, {
            fields: unsupported.map((field) => field.title).join(', '),
          })}
        </p>
      )}
    </>
  );
}
