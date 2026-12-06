import type { Brain, FormWidgetProps } from '@plone/types';
import type { TextFieldProps as QuantaTextFieldProps } from '@plone/quanta';
import {
  Description,
  fieldBorderStyles,
  FieldError,
  Label,
} from '../Field/Field';
import { tv } from 'tailwind-variants';
import { focusRing } from '../utils';
import { useWidgetContext } from '../Form/WidgetContext';
import { ObjectBrowserProvider } from './ObjectBrowserContext';
import type { UseObjectBrowserConfig } from './ObjectBrowserContext';
import { ObjectBrowserTags } from './ObjectBrowserTags';
import { ObjectBrowserTrigger } from './ObjectBrowserTrigger';
import { ObjectBrowserModal } from './ObjectBrowserModal';
import { useFocusRing, useId } from 'react-aria';

type BaseFormFieldProps = Pick<
  QuantaTextFieldProps,
  'label' | 'description' | 'errorMessage' | 'placeholder'
>;

// TODO: better styling
const widgetStyles = tv({
  extend: focusRing,
  base: 'mx-1 flex items-center justify-between gap-2 rounded-md',
  variants: {
    isFocused: fieldBorderStyles.variants.isFocusWithin,
    isInvalid: fieldBorderStyles.variants.isInvalid,
    isDisabled: fieldBorderStyles.variants.isDisabled,
  },
});

interface ObjectBrowserWidgetProps
  extends BaseFormFieldProps, Partial<UseObjectBrowserConfig> {}
// TODO: interaction with plate and blocks schema
export function ObjectBrowserWidgetComponent(props: ObjectBrowserWidgetProps) {
  const { label, description, errorMessage } = props;
  const { isFocusVisible, focusProps } = useFocusRing();
  const id = useId();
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
      {/* // TODO: maybe find a better way to use focus and leverage group focus styles */}
      <div
        {...focusProps}
        aria-labelledby={id}
        className={widgetStyles({
          isFocusVisible,
          isInvalid: !!props.errorMessage,
        })}
        role="group"
      >
        <ObjectBrowserTags />
        <ObjectBrowserTrigger>
          <ObjectBrowserModal />
        </ObjectBrowserTrigger>
      </div>
      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
    </div>
  );
}

type ObjectBrowserFormWidgetProps = FormWidgetProps<
  Partial<Brain>[] | Partial<Brain> | null
> &
  Pick<UseObjectBrowserConfig, 'selectedItemAttrs'> & {
    /**
     * `multiple` or `single`, or the modes of Volto's widget that the
     * backend sets in `widgetProps`: `image` picks one image, and `link` one
     * item.
     */
    mode?: UseObjectBrowserConfig['mode'] | 'image' | 'link';
    /**
     * `single` for a field that stores one item, such as a Relation Choice:
     * the value is the item itself instead of a list.
     */
    return?: 'single' | 'multiple';
  };

/**
 * Picks content with the object browser. Its value is a list of the
 * selected items, each with the attributes in `selectedItemAttrs` (by
 * default `@id`, `title`, `description`, `@type` and `UID`), or the one
 * selected item with `return: 'single'`.
 */
export function ObjectBrowserWidget(props: ObjectBrowserFormWidgetProps) {
  // The browser starts from the object the form is about (or the container
  // a new object is added to), whichever route the form is in.
  const { path } = useWidgetContext();
  const {
    label,
    description,
    errorMessage,
    value,
    defaultValue,
    onChange,
    mode,
    selectedItemAttrs,
    widgetOptions,
  } = props;
  const returnsOne = props.return === 'single';
  const selectionMode =
    returnsOne || mode === 'image' || mode === 'link' ? 'single' : mode;
  const options = (widgetOptions ?? {}) as NonNullable<
    UseObjectBrowserConfig['widgetOptions']
  >;
  const current = value ?? defaultValue;
  return (
    <ObjectBrowserProvider
      config={{
        mode: selectionMode,
        selectedItemAttrs,
        // The `image` mode picks images only, unless the field says otherwise.
        widgetOptions:
          mode === 'image' && !options.pattern_options?.selectableTypes?.length
            ? {
                ...options,
                pattern_options: {
                  ...options.pattern_options,
                  selectableTypes: ['Image'],
                },
              }
            : options,
        onChange: returnsOne
          ? (selected) =>
              (
                onChange as ((value: Partial<Brain> | null) => void) | undefined
              )?.(selected[0] ?? null)
          : onChange,
        // The selection follows the field value, a list or one item.
        value: (Array.isArray(current)
          ? current
          : current
            ? [current]
            : []) as Brain[],
        title: label,
        initialPath: path,
      }}
    >
      <ObjectBrowserWidgetComponent {...{ label, description, errorMessage }} />
    </ObjectBrowserProvider>
  );
}

ObjectBrowserWidget.displayName = 'ObjectBrowserWidget';
