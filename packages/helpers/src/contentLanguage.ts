/**
 * The content language of a page: its own language, or the default language
 * of the site for a page without one, such as language-neutral content.
 *
 * `language` is the `language` field of the content, a token or an object
 * with a `token`. Returns `undefined` when neither is known.
 */
export const getContentLanguage = (
  language: unknown,
  site?: { 'plone.default_language'?: string },
): string | undefined => {
  const token =
    typeof language === 'object' && language !== null
      ? (language as { token?: unknown }).token
      : language;
  return (
    (typeof token === 'string' && token) ||
    site?.['plone.default_language'] ||
    undefined
  );
};
