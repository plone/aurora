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
import {
  ObjectBrowserProvider,
  useObjectBrowserContext,
} from './ObjectBrowserContext';
import type { UseObjectBrowserConfig } from './ObjectBrowserContext';
import { ObjectBrowserTags } from './ObjectBrowserTags';
import { ObjectBrowserTrigger } from './ObjectBrowserTrigger';
import { ObjectBrowserModal } from './ObjectBrowserModal';
import { ObjectBrowserLinkInput } from './ObjectBrowserLinkInput';
import { useFocusRing, useId } from 'react-aria';
import { Button, DialogTrigger } from '@plone/quanta';
import { FolderIcon } from '@plone/icons';
import { useTranslation } from 'react-i18next';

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

type ObjectBrowserWidgetLookProps = {
  /**
   * With a single selection, a URL can be typed instead of browsing: a URL
   * of the site selects that item, any other an external link.
   */
  allowExternals?: boolean;
  /**
   * `field` is the form field. `placeholder` is the picker of an empty block
   * placeholder, like the image block's: a round folder button that opens
   * the browser and, with `allowExternals`, a URL box.
   */
  variant?: 'field' | 'placeholder';
};

interface ObjectBrowserWidgetProps
  extends
    BaseFormFieldProps,
    Partial<UseObjectBrowserConfig>,
    ObjectBrowserWidgetLookProps {}

function ObjectBrowserFolderButton() {
  const { open, setOpen } = useObjectBrowserContext();
  const { t } = useTranslation();

  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Button
        aria-label={t('cmsui.objectbrowserwidget.openDialog')}
        className="flex size-9 shrink-0 items-center justify-center p-2"
        type="button"
        variant="icon"
      >
        <FolderIcon className="size-5" />
      </Button>
      <ObjectBrowserModal />
    </DialogTrigger>
  );
}

// The URL box shows while a single selection is empty.
function useShowsLinkInput(allowExternals?: boolean) {
  const { mode, selectedKeys } = useObjectBrowserContext();
  return !!allowExternals && mode === 'single' && selectedKeys.size === 0;
}

function ObjectBrowserPlaceholderPicker(props: ObjectBrowserWidgetProps) {
  const showsLinkInput = useShowsLinkInput(props.allowExternals);
  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-3">
      <ObjectBrowserFolderButton />
      {showsLinkInput && (
        <ObjectBrowserLinkInput
          variant="placeholder"
          placeholder={props.placeholder}
        />
      )}
    </div>
  );
}

// TODO: interaction with plate and blocks schema
export function ObjectBrowserWidgetComponent(props: ObjectBrowserWidgetProps) {
  const { label, description, errorMessage } = props;
  const { isFocusVisible, focusProps } = useFocusRing();
  const id = useId();
  const showsLinkInput = useShowsLinkInput(props.allowExternals);
  if (props.variant === 'placeholder') {
    return <ObjectBrowserPlaceholderPicker {...props} />;
  }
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
        {showsLinkInput ? (
          <ObjectBrowserLinkInput placeholder={props.placeholder} />
        ) : (
          <ObjectBrowserTags />
        )}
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
  Pick<UseObjectBrowserConfig, 'selectedItemAttrs'> &
  ObjectBrowserWidgetLookProps & {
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
    allowExternals,
    variant,
    placeholder,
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
      <ObjectBrowserWidgetComponent
        {...{
          label,
          description,
          errorMessage,
          placeholder,
          allowExternals,
          variant,
        }}
      />
    </ObjectBrowserProvider>
  );
}

ObjectBrowserWidget.displayName = 'ObjectBrowserWidget';
