import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { createStaticEditor, serializeHtml } from 'platejs/static';

import { PlateRenderer } from '../editor';
import { BaseBasicBlocksKit } from '../editor/plugins/basic-blocks-base-kit';
import { BaseTableKit } from '../editor/plugins/table-base-kit';
import type { TranslateFunction } from '../editor/plugins/i18n';
import { TableViewProvider } from '../editor/plugins/table/table-view-context';
import { EditorStatic } from './editor-static';

const cell = (type: string, text: string, props = {}) => ({
  type,
  children: [{ type: 'p', children: [{ text }] }],
  ...props,
});
const row = (type: string, texts: string[], props = {}) => ({
  type: 'tr',
  children: texts.map((text) => cell(type, text)),
  ...props,
});

const HEADER = row('th', ['Name', 'Hours']);
const BODY = [
  ['Delta', '8'],
  ['Alpha', '12'],
  ['Foxtrot', '1,5'],
  ['Bravo', '2'],
  ['Echo', ''],
  ['Charlie', '0,5'],
].map((texts) => row('td', texts));
const FOOTER = {
  type: 'tr',
  footer: true,
  children: [cell('td', 'Total'), cell('td', '24,0', { calc: 'sum' })],
};

const table = (rows: object[], props = {}) => ({
  type: 'table',
  children: rows,
  ...props,
});
const FULL_TABLE = table([HEADER, ...BODY, FOOTER]);

const plugins = [...BaseBasicBlocksKit, ...BaseTableKit];

// The tables of these tests are German content.
const renderView = (value: object[], props: Record<string, unknown> = {}) =>
  render(
    <PlateRenderer
      editorConfig={{ plugins }}
      value={value as any}
      contentLanguage="de"
      {...props}
    />,
  );

/** The text of the first column, row by row. */
const names = () =>
  screen
    .getAllByRole('row')
    .map((item) => item.querySelector('td, th')!.textContent);

const STORED = [
  'Name',
  'Delta',
  'Alpha',
  'Foxtrot',
  'Bravo',
  'Echo',
  'Charlie',
  'Total',
];

describe('the width of a table in the view', () => {
  const block = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('.slate-table')!;

  it('marks a top-level table, with its custom width and alignment', () => {
    const { container } = renderView([
      table([HEADER, BODY[0]], { tableWidth: 1180, tableAlign: 'center' }),
    ]);
    expect(block(container)).toHaveClass(
      'block-table--top-level',
      'block-table--custom-width',
      'block-table--centered',
    );
    expect(block(container).style.getPropertyValue('--block-table-width')).toBe(
      '1180px',
    );
  });

  it('does not mark a table in another block', () => {
    const { container } = renderView([
      { type: 'blockquote', children: [table([HEADER, BODY[0]])] },
    ]);
    expect(block(container)).not.toHaveClass('block-table--top-level');
  });

  it('gives the cells of a table on a step their share of its width', () => {
    renderView([table([HEADER, BODY[0]], { colSizes: [100, 300] })]);
    const [first, second] = screen.getAllByRole('columnheader');
    expect(first.style.width).toBe('25%');
    expect(second.style.width).toBe('75%');
  });

  it('gives the cells of a table with a custom width px', () => {
    renderView([
      table([HEADER, BODY[0]], { colSizes: [400, 600], tableWidth: 1000 }),
    ]);
    const [first, second] = screen.getAllByRole('columnheader');
    expect(first.style.width).toBe('400px');
    expect(second.style.width).toBe('600px');
  });

  it('draws the borders of merged cells by their column', () => {
    const merged = {
      type: 'tr',
      children: [cell('td', 'both', { colSpan: 2 })],
    };
    renderView([table([row('td', ['a', 'b']), merged])]);
    const [a, b, both] = screen.getAllByRole('cell');
    expect(a).toHaveAttribute('data-border-left');
    expect(b).not.toHaveAttribute('data-border-left');
    expect(both).toHaveAttribute('data-border-left');
    expect(both).not.toHaveAttribute('data-border-top');
    expect(both).toHaveAttribute('colspan', '2');
  });
});

describe('sorting a table in the view', () => {
  const sortBy = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

  it('sorts up, down and back; header and footer stay', () => {
    renderView([FULL_TABLE]);
    const header = screen.getByRole('columnheader', { name: /Name/ });
    expect(names()).toEqual(STORED);
    expect(header).toHaveAttribute('aria-sort', 'none');

    sortBy('Sort by Name');
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual([
      'Name',
      'Alpha',
      'Bravo',
      'Charlie',
      'Delta',
      'Echo',
      'Foxtrot',
      'Total',
    ]);

    sortBy('Sort by Name');
    expect(header).toHaveAttribute('aria-sort', 'descending');
    expect(names()[1]).toBe('Foxtrot');

    sortBy('Sort by Name');
    expect(header).toHaveAttribute('aria-sort', 'none');
    expect(names()).toEqual(STORED);
  });

  it('keeps the focus on the button', () => {
    renderView([FULL_TABLE]);
    const button = screen.getByRole('button', { name: 'Sort by Hours' });
    button.focus();
    fireEvent.click(button);
    expect(button).toHaveFocus();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toHaveFocus();
  });

  it('sorts numbers as numbers, empty cells last', () => {
    renderView([FULL_TABLE]);
    sortBy('Sort by Hours');
    expect(names().slice(1, -1)).toEqual([
      'Charlie',
      'Foxtrot',
      'Bravo',
      'Delta',
      'Alpha',
      'Echo',
    ]);
  });

  it('is not offered without a header row, or with merged cells', () => {
    renderView([
      table(BODY),
      table([
        HEADER,
        ...BODY,
        { type: 'tr', children: [cell('td', 'x', { colSpan: 2 })] },
      ]),
    ]);
    expect(screen.queryByRole('button', { name: /Sort by/ })).toBeNull();
  });
});

describe('filtering a table in the view', () => {
  const filter = (value: string) =>
    fireEvent.change(screen.getByRole('searchbox', { name: 'Filter table' }), {
      target: { value },
    });

  it('keeps the matching rows; the results cover them', () => {
    renderView([FULL_TABLE]);
    filter('alpha');
    expect(names()).toEqual(['Name', 'Alpha', 'Total']);
    expect(screen.getByText('1 of 6 rows')).toBeVisible();
    const footer = screen.getAllByRole('row').at(-1)!;
    expect(footer).toHaveClass('block-table__footer');
    expect(within(footer).getAllByRole('cell')[1]).toHaveTextContent('12');

    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(names()).toEqual(STORED);
    expect(
      within(screen.getAllByRole('row').at(-1)!).getAllByRole('cell')[1],
    ).toHaveTextContent('24,0');
  });

  it('is only offered for more than five rows', () => {
    renderView([table([HEADER, ...BODY.slice(0, 5)])]);
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getAllByRole('button', { name: /Sort by/ })).toHaveLength(2);
  });
});

describe('the controls of a table in the view', () => {
  it("are translated with the renderer's `t`", () => {
    const t: TranslateFunction = (key, options) =>
      `${key}${options?.column ? ` ${options.column as string}` : ''}`;
    renderView([FULL_TABLE], { t, language: 'de' });
    expect(
      screen.getByRole('button', { name: 'plate.table.sortBy Name' }),
    ).toBeVisible();
    expect(
      screen.getByRole('searchbox', { name: 'plate.table.filterTable' }),
    ).toBeVisible();
  });

  it('are accessible', async () => {
    const { container } = renderView([FULL_TABLE]);
    expect((await axe(container)).violations).toEqual([]);
  });

  it('can be switched off', () => {
    render(
      <TableViewProvider interactive={false}>
        <PlateRenderer editorConfig={{ plugins }} value={[FULL_TABLE] as any} />
      </TableViewProvider>,
    );
    expect(names()).toEqual(STORED);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('are left out of exported HTML', async () => {
    const editor = createStaticEditor({
      plugins,
      value: [FULL_TABLE] as any,
    });
    const html = await serializeHtml(editor, {
      editorComponent: EditorStatic,
    });
    expect(html).toContain('Foxtrot');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<input');
  });
});

describe('the content language of a table in the view', () => {
  const ENGLISH_TABLE = table([
    row('th', ['Name', 'Amount']),
    ...[
      ['Delta', '1,200'],
      ['Alpha', '300'],
      ['Foxtrot', '1,234.56'],
      ['Bravo', '2.5'],
      ['Echo', 'n/a'],
      ['Charlie', '1,5'],
      ['Golf', '40'],
    ].map((texts) => row('td', texts)),
    {
      type: 'tr',
      footer: true,
      children: [
        cell('td', 'Total'),
        cell('td', '2,777.06 (2 skipped)', { calc: 'sum' }),
      ],
    },
  ]);
  const total = () =>
    within(screen.getAllByRole('row').at(-1)!).getAllByRole('cell')[1];
  const filter = (value: string) =>
    fireEvent.change(screen.getByRole('searchbox'), { target: { value } });

  it('reads and writes the numbers of English content', () => {
    renderView([ENGLISH_TABLE], { contentLanguage: 'en' });
    filter('a');
    expect(names()).toEqual([
      'Name',
      'Delta',
      'Alpha',
      'Bravo',
      'Echo',
      'Charlie',
      'Total',
    ]);
    // "n/a" and "1,5" are no English numbers.
    expect(total()).toHaveTextContent('1,502.5 (2 skipped)');
  });

  it('does not follow the language of the interface', () => {
    const t: TranslateFunction = (_key, options) =>
      options?.lng ? `übersprungen auf ${options.lng as string}` : 'Text';
    renderView([ENGLISH_TABLE], { contentLanguage: 'en', t, language: 'de' });
    filter('a');
    expect(total()).toHaveTextContent('1,502.5 (übersprungen auf en)');
  });

  it('is English without one', () => {
    render(
      <PlateRenderer
        editorConfig={{ plugins }}
        value={[ENGLISH_TABLE] as any}
        language="de"
      />,
    );
    filter('a');
    expect(total()).toHaveTextContent('1,502.5 (2 skipped)');
  });

  it('sorts English numbers as numbers', () => {
    const numbers = table([
      row('th', ['Name', 'Amount']),
      row('td', ['Delta', '1,200']),
      row('td', ['Alpha', '300']),
      row('td', ['Foxtrot', '1,234.56']),
    ]);
    renderView([numbers], { contentLanguage: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Amount' }));
    expect(names()).toEqual(['Name', 'Alpha', 'Delta', 'Foxtrot']);
  });
});

describe('a table in the view without a content language', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const view = (value: object[], props: Record<string, unknown> = {}) =>
    render(
      <PlateRenderer
        editorConfig={{ plugins }}
        value={value as any}
        {...props}
      />,
    );
  const PLAIN_TABLE = table([HEADER, ...BODY]);

  it('warns once in development when it calculates', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = view([FULL_TABLE, FULL_TABLE]);
    rerender(
      <PlateRenderer
        editorConfig={{ plugins }}
        value={[FULL_TABLE, FULL_TABLE] as any}
      />,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('`contentLanguage`');
    expect(warn.mock.calls[0][0]).toContain('English notation');
  });

  it('warns when it is sorted, not before', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    view([PLAIN_TABLE]);
    expect(warn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Hours' }));
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not warn with one, or outside of development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    view([FULL_TABLE]);
    vi.stubEnv('NODE_ENV', 'development');
    view([FULL_TABLE], { contentLanguage: 'de' });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('a table with a row that has no cells', () => {
  it('still renders, and sorts its other rows', () => {
    renderView([table([HEADER, ...BODY, { type: 'tr', footer: true }])]);
    const firstNames = () =>
      screen
        .getAllByRole('row')
        .slice(0, 2)
        .map((item) => item.querySelector('td, th')!.textContent);
    expect(screen.getAllByRole('row')).toHaveLength(8);
    expect(firstNames()).toEqual(['Name', 'Delta']);
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Name' }));
    expect(firstNames()).toEqual(['Name', 'Alpha']);
  });
});
