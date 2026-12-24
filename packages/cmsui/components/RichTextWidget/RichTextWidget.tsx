import { useEffect, useId, useRef, useState } from 'react';
import type { FormWidgetProps } from '@plone/types';
import { Description, Label } from '@plone/quanta';
import { RichTextEditor } from '@plone/plate/components/editor/richtext-editor';
import {
  htmlToValue,
  valueToHtml,
} from '@plone/plate/components/editor/richtext-html';
import { useHydrated } from '@plone/layout/components/ViewWidgets/utils';
import { useTranslation } from 'react-i18next';
import { twMerge } from 'tailwind-merge';

/** The value of a rich text field, as `plone.restapi` gives and takes it. */
export type RichTextValue = {
  data: string;
  'content-type'?: string;
  encoding?: string;
};

export type RichTextWidgetProps = FormWidgetProps<RichTextValue | null>;

type EditorProps = Pick<
  RichTextWidgetProps,
  'value' | 'onChange' | 'onBlur' | 'placeholder' | 'readOnly' | 'disabled'
> & {
  id: string;
  describedBy?: string;
  invalid?: boolean;
  required?: boolean;
  /** Called once, with the elements the editor cannot represent. */
  onUnsupported: (elements: string[]) => void;
};

/**
 * The editor, created once from the field's HTML. It writes the field only
 * when the HTML it gives differs from the HTML of the value it loaded, so
 * opening a form does not change the field.
 */
function FieldEditor({
  id,
  value,
  onChange,
  onBlur,
  placeholder,
  readOnly,
  disabled,
  describedBy,
  invalid,
  required,
  onUnsupported,
}: EditorProps) {
  const { t, i18n } = useTranslation();
  const [{ value: initial, unsupported }] = useState(() =>
    htmlToValue(value?.data),
  );
  useEffect(() => {
    if (unsupported.length > 0) onUnsupported(unsupported);
    // Only for the value the editor was created with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lastHtml = useRef<string | null>(null);

  return (
    <RichTextEditor
      value={initial}
      onChange={(next) => {
        lastHtml.current ??= valueToHtml(initial);
        const html = valueToHtml(next);
        if (html === lastHtml.current) return;
        lastHtml.current = html;
        onChange({
          data: html,
          'content-type': 'text/html',
          encoding: value?.encoding ?? 'utf8',
        });
      }}
      onBlur={onBlur}
      t={t}
      language={i18n.language}
      aria-labelledby={`${id}-label`}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      aria-required={required || undefined}
      placeholder={placeholder}
      readOnly={readOnly || disabled}
    />
  );
}

/**
 * Edits a rich text field, such as the text of the `plone.richtext`
 * behavior, with the text editor of `@plone/plate`: paragraphs, headings,
 * lists, links, and bold and italic text.
 *
 * The field's value is an object with the HTML in `data`. The editor runs in
 * the browser only, because reading the HTML needs the DOM. When the HTML has
 * elements the editor cannot represent, the widget says so: their text stays,
 * but their markup is lost when the text is edited.
 */
export function RichTextWidget({
  value,
  onChange,
  onBlur,
  label,
  description,
  placeholder,
  required,
  disabled,
  readOnly,
  invalid,
  errorMessage,
  className,
}: RichTextWidgetProps) {
  const { t } = useTranslation();
  const id = useId();
  const hydrated = useHydrated();
  const [unsupported, setUnsupported] = useState<string[]>([]);

  const describedBy =
    [
      description && `${id}-description`,
      unsupported.length > 0 && `${id}-unsupported`,
      invalid && errorMessage && `${id}-error`,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div
      className={twMerge('group flex flex-col gap-1', className)}
      data-required={required || undefined}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
    >
      {label && <Label id={`${id}-label`}>{label}</Label>}
      {unsupported.length > 0 && (
        <p
          id={`${id}-unsupported`}
          className="rounded-md bg-quanta-snow p-2 text-sm text-quanta-space"
        >
          {t('cmsui.widgets.richtext.unsupported', {
            elements: unsupported.map((tag) => `<${tag}>`).join(', '),
          })}
        </p>
      )}
      {hydrated ? (
        <FieldEditor
          id={id}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          readOnly={readOnly}
          disabled={disabled}
          describedBy={describedBy}
          invalid={invalid}
          required={required}
          onUnsupported={setUnsupported}
        />
      ) : (
        // The editor's frame, until the editor loads in the browser.
        <div
          aria-busy
          aria-labelledby={label ? `${id}-label` : undefined}
          className="min-h-76 rounded-md border border-input"
        />
      )}
      {description && (
        <Description id={`${id}-description`}>{description}</Description>
      )}
      {invalid && errorMessage && (
        <p id={`${id}-error`} className="text-xs font-normal text-quanta-candy">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

RichTextWidget.displayName = 'RichTextWidget';
