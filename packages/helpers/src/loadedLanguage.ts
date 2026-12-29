import { useEffect, useState } from 'react';

/*
 * Texts in the content language.
 *
 * Plate writes a text in the content language, the language of the page,
 * where the page has it: the note of a table calculation about skipped
 * cells. It asks `t` for it with the `lng` option. i18next only has the
 * texts of the interface language, and answers in its fallback language for
 * any other, so the note would depend on who edits or reads the page. These
 * hooks load the texts of the content language.
 */

/** The part of an i18next instance that the hooks use. */
export type LanguageLoader = {
  languages?: readonly string[];
  options?: { defaultNS?: string | readonly string[] | false };
  hasLoadedNamespace?: (
    ns: string | readonly string[],
    options: { lng: string },
  ) => boolean;
  loadLanguages?: (languages: string) => Promise<unknown>;
};

/** What `useLoadedLanguage` returns before the first language is loaded. */
export const LANGUAGE_NOT_LOADED = Symbol('language not loaded');

/** Without a language or a way to load one, there is nothing to wait for. */
const isLoaded = (
  i18n: LanguageLoader | undefined,
  language: string | undefined,
) => {
  if (!language || !i18n?.loadLanguages || !i18n.hasLoadedNamespace) {
    return true;
  }
  return i18n.hasLoadedNamespace(i18n.options?.defaultNS || 'translation', {
    lng: language,
  });
};

/**
 * Loads the texts of `language`, and calls `done` when they are there, at
 * once when they already are, and also when they cannot be loaded. Returns
 * a function that calls `done` off.
 */
const load = (
  i18n: LanguageLoader | undefined,
  language: string | undefined,
  done: () => void,
) => {
  if (isLoaded(i18n, language)) {
    done();
    return undefined;
  }
  let current = true;
  const finish = () => {
    if (current) done();
  };
  Promise.resolve(i18n!.loadLanguages!(language!)).then(finish, finish);
  return () => {
    current = false;
  };
};

/**
 * Loads the texts of `language` and does not wait for them: for a view,
 * which shows what is stored and only writes such a text later, when a
 * visitor does something.
 */
export function useLoadLanguage(
  i18n: LanguageLoader | undefined,
  language: string | undefined,
) {
  useEffect(() => load(i18n, language, () => {}), [i18n, language]);
}

/**
 * `language` once its texts are loaded, and `LANGUAGE_NOT_LOADED` before the
 * first language is loaded: for an editor, which writes such a text when it
 * is created, so it has to wait. When `language` changes later, the hook
 * keeps returning the one before until the new one is loaded. A language
 * without texts counts as loaded.
 */
export function useLoadedLanguage(
  i18n: LanguageLoader | undefined,
  language: string | undefined,
): string | undefined | typeof LANGUAGE_NOT_LOADED {
  const [loaded, setLoaded] = useState<
    string | undefined | typeof LANGUAGE_NOT_LOADED
  >(() =>
    // The languages of the interface are loaded on the server and in the
    // browser. Any other one waits for the effect, so both render the same.
    !language || !i18n?.loadLanguages || i18n.languages?.includes(language)
      ? language
      : LANGUAGE_NOT_LOADED,
  );

  useEffect(
    () => load(i18n, language, () => setLoaded(language)),
    [i18n, language],
  );

  return loaded;
}
