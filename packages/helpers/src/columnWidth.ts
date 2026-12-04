import { createContext, useContext } from 'react';

/**
 * The share of the content area's width that the column a block renders in
 * takes, between 0 and 1. It is 1 outside any column. Nested columns multiply
 * their shares, so a half-width column inside a half-width column gives 0.25.
 *
 * Blocks use it to tell the browser how wide their images render, through the
 * `sizes` attribute, so that it downloads a scale that fits the column instead
 * of one that fits the whole viewport.
 */
export const ColumnWidthContext = createContext<number>(1);

/**
 * Returns the share of the content area's width that the enclosing column
 * takes, or 1 outside any column.
 */
export const useColumnWidth = () => useContext(ColumnWidthContext);

/**
 * Turns the `width` of a Plate column element, such as `'50%'` or
 * `'33.33%'`, into a share between 0 and 1. Anything it cannot read gives 1,
 * the full width.
 */
export function parseColumnWidth(width: unknown): number {
  if (typeof width !== 'string') return 1;

  const match = /^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(width);
  if (!match) return 1;

  const share = parseFloat(match[1]) / 100;
  return share > 0 && share <= 1 ? share : 1;
}
