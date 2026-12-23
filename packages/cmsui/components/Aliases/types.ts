export type Alias = {
  path: string;
  'redirect-to': string;
  datetime: string;
  manual: boolean;
};

export type AliasesFilterValues = {
  query: string;
  manual: '' | 'yes' | 'no';
  createdBefore: string;
  createdAfter: string;
};

export type CsvError = {
  line_number: number;
  line: string;
  message: string;
};

/** A path of the site. */
export const isPath = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');

/** What an alias can redirect to: a path of the site, or a full URL. */
export const isTarget = (value: unknown): value is string =>
  isPath(value) ||
  (typeof value === 'string' && /^https?:\/\/[^/\s]/.test(value));

/**
 * The target of an alias. `plone.restapi` puts a slash before the ones that
 * are full URLs (`/https://plone.org`).
 */
export const aliasTarget = (alias: Pick<Alias, 'redirect-to'>) =>
  alias['redirect-to'].replace(/^\/(?=https?:\/\/)/, '') || '/';
