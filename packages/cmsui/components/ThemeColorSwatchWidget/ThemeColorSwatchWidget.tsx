import type { FormWidgetProps } from '@plone/types';
import { BlockThemePicker } from '@plone/plate/components/ui/block-theme-picker';

/**
 * The Theme of a block, one of `config.blocks.themes`, as swatches of the
 * theme's colors. volto-light-theme names its widget the same.
 */
export function ThemeColorSwatchWidget({
  name,
  value,
  defaultValue,
  onChange,
  onBlur,
  label,
  description,
  required,
  disabled,
  readOnly,
  invalid,
  errorMessage,
  className,
}: FormWidgetProps<string>) {
  return (
    <BlockThemePicker
      name={name}
      value={value ?? defaultValue ?? null}
      onChange={(next) => onChange(next)}
      onBlur={onBlur}
      label={label}
      description={description}
      isRequired={required}
      isDisabled={disabled}
      isReadOnly={readOnly}
      isInvalid={invalid}
      errorMessage={typeof errorMessage === 'string' ? errorMessage : undefined}
      className={className}
    />
  );
}
ThemeColorSwatchWidget.displayName = 'ThemeColorSwatchWidget';
