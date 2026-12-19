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

export const aliasTarget = (alias: Pick<Alias, 'redirect-to'>) =>
  alias['redirect-to'] || '/';
