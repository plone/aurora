import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import {
  RowResizingProvider,
  useReportRowResizing,
  useResizingReport,
  useRowResizing,
} from './table-row-resizing';

const Handle = ({ resizing }: { resizing: boolean }) => {
  useResizingReport(resizing, useReportRowResizing());
  return null;
};

const Row = ({ children }: { children: React.ReactNode }) => {
  const [resizing, report] = useRowResizing();
  return (
    <div data-testid="row" data-resizing={resizing}>
      <RowResizingProvider report={report} resizing={resizing}>
        {children}
      </RowResizingProvider>
    </div>
  );
};

const row = () => screen.getByTestId('row').getAttribute('data-resizing');

describe('the resizing state of a table row', () => {
  it('is on while a handle in the row is dragged', () => {
    const { rerender } = render(
      <Row>
        <Handle resizing={false} />
        <Handle resizing={false} />
      </Row>,
    );
    expect(row()).toBe('false');

    rerender(
      <Row>
        <Handle resizing={false} />
        <Handle resizing />
      </Row>,
    );
    expect(row()).toBe('true');

    rerender(
      <Row>
        <Handle resizing={false} />
        <Handle resizing={false} />
      </Row>,
    );
    expect(row()).toBe('false');
  });

  it('stays on until every dragged handle is released', () => {
    const handles = (first: boolean, second: boolean) => (
      <Row>
        <Handle resizing={first} />
        <Handle resizing={second} />
      </Row>
    );
    const { rerender } = render(handles(true, true));
    expect(row()).toBe('true');
    rerender(handles(false, true));
    expect(row()).toBe('true');
    rerender(handles(false, false));
    expect(row()).toBe('false');
  });

  it('goes off when a dragged handle is removed', () => {
    const { rerender } = render(
      <Row>
        <Handle resizing />
      </Row>,
    );
    expect(row()).toBe('true');
    act(() => rerender(<Row>{null}</Row>));
    expect(row()).toBe('false');
  });

  // Rows of tables in the cells of rows, as the old `:has()` rule saw them:
  // a grip was hidden while any row around it, or its own, had a dragged
  // handle anywhere in it.
  describe('with tables in cells', () => {
    const NamedRow = ({
      name,
      children,
    }: {
      name: string;
      children?: React.ReactNode;
    }) => {
      const [resizing, report] = useRowResizing();
      return (
        <div data-testid={name} data-resizing={resizing}>
          <RowResizingProvider report={report} resizing={resizing}>
            {children}
          </RowResizingProvider>
        </div>
      );
    };
    type Dragged = 'none' | 'outer' | 'inner' | 'deep' | 'second';
    // outer > (its own handle, inner > (handle, deep > handle), sibling,
    // other table: cousin), and a second outer row with a table.
    const tables = (dragged: Dragged) => (
      <>
        <NamedRow name="outer">
          <Handle resizing={dragged === 'outer'} />
          <NamedRow name="inner">
            <Handle resizing={dragged === 'inner'} />
            <NamedRow name="deep">
              <Handle resizing={dragged === 'deep'} />
            </NamedRow>
          </NamedRow>
          <NamedRow name="sibling" />
          <NamedRow name="cousin" />
        </NamedRow>
        <NamedRow name="second">
          <Handle resizing={dragged === 'second'} />
          <NamedRow name="in second" />
        </NamedRow>
      </>
    );
    const names = [
      'outer',
      'inner',
      'deep',
      'sibling',
      'cousin',
      'second',
      'in second',
    ];
    const hidden = (dragged: Dragged) => {
      const { unmount } = render(tables(dragged));
      const result = names.filter(
        (name) =>
          screen.getByTestId(name).getAttribute('data-resizing') === 'true',
      );
      unmount();
      return result;
    };
    const first = ['outer', 'inner', 'deep', 'sibling', 'cousin'];

    it('a handle of the outer row hides the grips of the rows in it', () => {
      expect(hidden('outer')).toEqual(first);
    });

    it('a handle in a table in a cell hides the grip of the outer row, and of the other rows in that row', () => {
      expect(hidden('inner')).toEqual(first);
      expect(hidden('deep')).toEqual(first);
    });

    it('leaves the other outer rows and their tables alone', () => {
      expect(hidden('second')).toEqual(['second', 'in second']);
      expect(hidden('none')).toEqual([]);
    });

    it('goes off everywhere when the drag ends', () => {
      const { rerender } = render(tables('deep'));
      rerender(tables('none'));
      expect(
        names.filter(
          (name) =>
            screen.getByTestId(name).getAttribute('data-resizing') === 'true',
        ),
      ).toEqual([]);
    });
  });

  it('does not concern other rows, and a handle outside of a row is fine', () => {
    render(
      <>
        <Row>
          <Handle resizing={false} />
        </Row>
        <Handle resizing />
      </>,
    );
    expect(row()).toBe('false');
  });
});
