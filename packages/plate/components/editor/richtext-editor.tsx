import { useEffect, useMemo } from 'react';
import type { Value } from 'platejs';
import { Plate, usePlateEditor } from 'platejs/react';

import richtextEditorPreset from '../../config/presets/richtext-editor';
import { cn } from '../../lib/utils';
import { Editor, EditorContainer } from '../ui/editor';
import { PlateHostProvider } from './plate-host-context';
import {
  I18nPlugin,
  defaultLanguage,
  fallbackTranslate,
  type TranslateFunction,
} from './plugins/i18n';

export type RichTextEditorProps = {
  /** The value the editor starts with, such as one from `htmlToValue`. */
  value: Value;
  /** Called with the editor's value after every change. */
  onChange: (value: Value) => void;
  /**
   * Translation function, react-i18next's `t` or an adapter with the same
   * signature.
   */
  t?: TranslateFunction;
  /** The current language, such as react-i18next's `i18n.language`. */
  language?: string;
  /** The `id` of the editable element, for a `<label htmlFor>`. */
  id?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  placeholder?: string;
  readOnly?: boolean;
  /** Called when the editable element loses the focus. */
  onBlur?: () => void;
  className?: string;
};

/**
 * An editor for text: paragraphs, headings, lists, links, and bold and italic
 * text, with a fixed toolbar and no blocks. It edits the rich text fields of
 * content, with `htmlToValue` and `valueToHtml` to read and write their HTML.
 *
 * The editor is created once, with `value`: give it a new `key` to start over
 * with another value.
 */
export function RichTextEditor({
  value,
  onChange,
  t = fallbackTranslate,
  language = defaultLanguage,
  id,
  placeholder,
  readOnly,
  onBlur,
  className,
  ...aria
}: RichTextEditorProps) {
  const editor = usePlateEditor({
    shouldNormalizeEditor: true,
    plugins: [
      ...richtextEditorPreset.plugins,
      I18nPlugin.configure({ options: { t, language } }),
    ],
    value,
  });

  useEffect(() => {
    editor.setOption(I18nPlugin, 't', t);
    editor.setOption(I18nPlugin, 'language', language);
  }, [editor, t, language]);

  // Settings render in a popover: the text editor has no sidebar.
  const host = useMemo(() => ({}), []);

  return (
    <PlateHostProvider value={host}>
      <Plate
        editor={editor}
        readOnly={readOnly}
        onValueChange={({ value }) => onChange(value)}
      >
        <EditorContainer
          className={cn(
            'max-h-[70vh] overflow-y-auto rounded-md border border-input bg-background',
            'focus-within:ring-2 focus-within:ring-ring',
            aria['aria-invalid'] && 'border-destructive',
            className,
          )}
        >
          <Editor
            id={id}
            variant="none"
            className="min-h-64 px-4 py-3 text-base"
            placeholder={placeholder}
            onBlur={onBlur}
            {...aria}
          />
        </EditorContainer>
      </Plate>
    </PlateHostProvider>
  );
}
