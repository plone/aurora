import type { Content } from '@plone/types';

/** A node of a Plate value, as the translation helpers walk it. */
export type PlateNode = { type?: string; children?: unknown } & Record<
  string,
  unknown
>;

/** The language code of `content`, or `''` when it has none. */
export function contentLanguage(content: Content): string {
  const language = content.language as { token?: string } | string | undefined;
  return typeof language === 'string' ? language : (language?.token ?? '');
}
