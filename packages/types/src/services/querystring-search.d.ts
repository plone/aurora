import { Brain } from './common';

export interface QuerystringSearchResponse {
  '@id': string;
  items: Brain[];
  items_total: number;
}

export interface Query {
  i: string;
  o: string;
  v: string | string[];
}

export interface QuerystringParameter {
  b_start?: string | number;
  b_size?: string | number;
  limit?: string | number;
  sort_on?: string;
  /**
   * Volto stores `true` for descending and `false` for ascending in some
   * versions.
   */
  sort_order?: string | boolean;
  /** The depth of the `path` criteria, as Volto's listing block stores it. */
  depth?: string | number;
  fullobjects?: boolean;
  metadata_fields?: string | string[];
  query: Query[];
  post?: boolean;
}
