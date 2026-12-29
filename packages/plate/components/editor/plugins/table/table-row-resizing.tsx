/**
 * Tells a table row that a resize handle is being dragged, so the row can
 * hide its grip meanwhile.
 *
 * A row hides its grip while a handle is dragged anywhere in it, or anywhere
 * in a row around it, when it is a row of a table in a cell. So with tables
 * in cells, a dragged handle hides the grips of the outermost row it is in
 * and of every row of the tables in that row. Any handle counts, also the
 * one of an image. For that, a row passes on what it hears to the row
 * around it, and tells the rows in it.
 *
 * The row knows it as state, not from a `:has()` selector on the row that
 * styles the grip: such a rule makes the browser restyle the row's whole
 * subtree after every change in it.
 */
import * as React from 'react';

type ReportResizing = (resizing: boolean) => void;

const RowResizingContext = React.createContext<ReportResizing | null>(null);

/** Whether a handle is dragged in a row around this one. */
const EnclosingRowResizingContext = React.createContext(false);

/**
 * Gives what is in a row the row's `report` function, for the handles, and
 * its `resizing` state, for the rows of the tables in its cells. They are
 * two contexts, so a drag renders the rows again and not the handles.
 */
export function RowResizingProvider({
  report,
  resizing,
  children,
}: {
  report: ReportResizing;
  resizing: boolean;
  children: React.ReactNode;
}) {
  return (
    <RowResizingContext.Provider value={report}>
      <EnclosingRowResizingContext.Provider value={resizing}>
        {children}
      </EnclosingRowResizingContext.Provider>
    </RowResizingContext.Provider>
  );
}

/**
 * For the row: whether a handle is being dragged in it or in a row around
 * it, and the function the handles report it with. Both go to
 * `RowResizingProvider`.
 */
export function useRowResizing(): [boolean, ReportResizing] {
  // Several handles can report: the count of those being dragged.
  const [count, setCount] = React.useState(0);
  const report = React.useCallback<ReportResizing>(
    (resizing) => setCount((current) => current + (resizing ? 1 : -1)),
    [],
  );
  // The row of a table in a cell tells the row of that cell.
  useResizingReport(count > 0, useReportRowResizing());
  const enclosing = React.useContext(EnclosingRowResizingContext);
  return [count > 0 || enclosing, report];
}

/**
 * The function a resize handle calls with `true` when its drag starts and
 * with `false` when it ends, or `undefined` outside of a row.
 */
export const useReportRowResizing = (): ReportResizing | undefined =>
  React.useContext(RowResizingContext) ?? undefined;

/**
 * Reports `resizing` to the row while it is true. A layout effect, so the
 * row changes in the same frame as the handle.
 */
export function useResizingReport(
  resizing: boolean,
  report: ReportResizing | undefined,
) {
  React.useLayoutEffect(() => {
    if (!resizing || !report) return;
    report(true);
    return () => report(false);
  }, [resizing, report]);
}
