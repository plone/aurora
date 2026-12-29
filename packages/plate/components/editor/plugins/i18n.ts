import * as React from 'react';
import type { SlateEditor } from 'platejs';
import { createPlatePlugin, usePluginOption } from 'platejs/react';

/**
 * Plate's i18n contract follows react-i18next: hosts pass `PlateEditor` a `t`
 * function and the current `language` (react-i18next's `t` and
 * `i18n.language` as is; other i18n machinery, like react-intl, is adapted).
 * Inside Plate, `useTranslation()` returns them in react-i18next's shape.
 *
 * `language` is the language of the interface. What the editor writes into
 * the document, such as the result of a table calculation, is in the content
 * language instead: the language of the page, which hosts pass as
 * `contentLanguage`. Such a text is asked from `t` with i18next's `lng`
 * option.
 */

/**
 * i18next-style options: `defaultValue` is the source text, used whenever the
 * host has no translation for the key; `lng` is the language to translate
 * to, when it is not the language of the interface (texts stored in the
 * document are in the content language); every other entry is an
 * interpolation value for `{{placeholder}}`s.
 */
export type TranslateOptions = {
  defaultValue?: string;
  lng?: string;
  [value: string]: unknown;
};

/** A subset of i18next's `t`. */
export type TranslateFunction = (
  key: string,
  options?: TranslateOptions,
) => string;

/** A subset of the i18next instance, as returned by `useTranslation()`. */
export type I18n = {
  /** The current language, e.g. `en` or `en-US`, for `Intl` formatting. */
  language: string;
};

export type Translation = {
  t: TranslateFunction;
  i18n: I18n;
};

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

export const fallbackTranslate: TranslateFunction = (key, options) =>
  (options?.defaultValue ?? key).replace(PLACEHOLDER, (match, name) =>
    options?.[name] !== undefined ? String(options[name]) : match,
  );

export const defaultLanguage = 'en';

/**
 * Adapts a react-intl `intl` object. Kept for hosts still passing the legacy
 * `intl` prop (Volto).
 *
 * An `intl` object has the messages of one language, so the `lng` option is
 * not followed: a host whose content language can differ from the language
 * of its interface wraps the `t` and answers these calls from the messages
 * of the asked language.
 */
export const translationFromIntl = (intl: {
  locale: string;
  formatMessage: (
    message: { id: string; defaultMessage?: string },
    values?: Record<string, any>,
  ) => any;
}): { t: TranslateFunction; language: string } => ({
  t: (key, options) => {
    const { defaultValue, ...values } = options ?? {};
    // Not a value of the message.
    delete values.lng;

    return String(
      intl.formatMessage(
        {
          id: key,
          // react-intl uses ICU `{placeholder}`s.
          defaultMessage: defaultValue?.replace(PLACEHOLDER, '{$1}'),
        },
        values,
      ),
    );
  },
  language: intl.locale,
});

export const I18nPlugin = createPlatePlugin({
  key: 'i18n',
  options: {
    t: fallbackTranslate as TranslateFunction,
    language: defaultLanguage as string,
    contentLanguage: undefined as string | undefined,
  },
});

/**
 * The content language: the language of the page the editor edits, for what
 * is read from the document and written into it, such as the numbers of a
 * table calculation. The host passes it; without one it is the default
 * language, never the language of the interface, so what is stored does not
 * depend on who edits.
 */
export const getContentLanguage = (editor: SlateEditor): string =>
  getHostContentLanguage(editor) ?? defaultLanguage;

/**
 * The content language the host gave the editor, if any. An empty one is
 * none.
 */
export const getHostContentLanguage = (
  editor: SlateEditor,
): string | undefined =>
  (editor.plugins[I18nPlugin.key]
    ? editor.getOption(I18nPlugin, 'contentLanguage')
    : undefined) || undefined;

const isDevelopment = () => {
  try {
    return process.env.NODE_ENV === 'development';
  } catch {
    return false;
  }
};

const warnedEditors = new WeakSet<object>();

/**
 * Tells the developer of a host, once for an editor and in development only,
 * that it gives no content language to an editor or a renderer whose page
 * needs one, such as a page with a table that calculates or is sorted.
 * `hostLanguage` is the content language of a renderer, which does not keep
 * it in the editor.
 */
export const warnOfMissingContentLanguage = (
  editor: SlateEditor,
  hostLanguage: string | undefined = getHostContentLanguage(editor),
) => {
  if (hostLanguage || !isDevelopment() || warnedEditors.has(editor)) return;
  warnedEditors.add(editor);
  // eslint-disable-next-line no-console
  console.warn(
    'A table calculates or sorts numbers, and `PlateEditor` or `PlateRenderer` has no `contentLanguage` prop: English notation is assumed ("1,200.50"). Pass the language of the page, or the default language of the site.',
  );
};

/**
 * Translation outside of React (transforms, normalizers, utilities). Call it
 * when the text is needed, so it always uses the current language.
 */
export const getTranslation = (editor: SlateEditor): Translation => {
  if (!editor.plugins[I18nPlugin.key]) {
    return { t: fallbackTranslate, i18n: { language: defaultLanguage } };
  }

  return {
    t: editor.getOption(I18nPlugin, 't') ?? fallbackTranslate,
    i18n: {
      language: editor.getOption(I18nPlugin, 'language') ?? defaultLanguage,
    },
  };
};

/**
 * Translation inside components, like react-i18next's `useTranslation()`.
 * Subscribes to the plugin options, so the component re-renders when the host
 * switches language.
 */
export const useTranslation = (): Translation => ({
  t: usePluginOption(I18nPlugin, 't') ?? fallbackTranslate,
  i18n: {
    language: usePluginOption(I18nPlugin, 'language') ?? defaultLanguage,
  },
});

const RendererTranslationContext = React.createContext<Translation | null>(
  null,
);

/** Provides `PlateRenderer`'s translation to the static components. */
export const RendererTranslationProvider = RendererTranslationContext.Provider;

/**
 * Translation inside static components. They render in `PlateRenderer`, which
 * provides the host's translation, but also outside of any Plate context, such
 * as in an HTML export, where it comes from the editor they render.
 */
export const useStaticTranslation = (editor: SlateEditor): Translation =>
  React.useContext(RendererTranslationContext) ?? getTranslation(editor);

const RendererContentLanguageContext = React.createContext<string | undefined>(
  undefined,
);

/** Provides `PlateRenderer`'s content language to the static components. */
export const RendererContentLanguageProvider =
  RendererContentLanguageContext.Provider;

/**
 * The content language inside static components: `PlateRenderer`'s, or
 * outside of it the one of the editor they render (see `getContentLanguage`).
 */
export const useStaticContentLanguage = (editor: SlateEditor): string =>
  useStaticHostContentLanguage(editor) ?? defaultLanguage;

/** The content language the host gave the renderer or the editor, if any. */
export const useStaticHostContentLanguage = (
  editor: SlateEditor,
): string | undefined =>
  React.useContext(RendererContentLanguageContext) ||
  getHostContentLanguage(editor);
