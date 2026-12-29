/**
 * Whether the tables of a read-only rendering offer sorting and filtering.
 * On in the page view. Off where the stored order matters, such as a
 * comparison of two versions, and where nothing handles a click, such as an
 * exported page.
 */
import * as React from 'react';

export const TableViewContext = React.createContext({ interactive: true });

export function TableViewProvider({
  interactive,
  children,
}: React.PropsWithChildren<{ interactive: boolean }>) {
  const value = React.useMemo(() => ({ interactive }), [interactive]);
  return (
    <TableViewContext.Provider value={value}>
      {children}
    </TableViewContext.Provider>
  );
}
