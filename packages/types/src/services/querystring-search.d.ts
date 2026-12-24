import { Batching, Brain } from './common';

export interface QuerystringSearchResponse {
  '@id': string;
  items: Brain[];
  items_total: number;
  batching?: Batching;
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
  /**
   * The number of results a listing skips before its first item, as Volto
   * stores it. The listing turns it into `b_start`: the REST API doesn't
   * take it.
   */
  offset?: string | number;
  sort_on?: string;
  // Volto stores `true` for a reversed sort order.
  sort_order?: string | boolean;
  fullobjects?: boolean;
  // How many levels below the path criteria to search, as Volto stores it.
  depth?: string | number;
  metadata_fields?: string | string[];
  query: Query[];
  post?: boolean;
}
