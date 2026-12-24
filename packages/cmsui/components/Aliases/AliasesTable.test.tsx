import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { AliasesTable, type AliasesTableProps } from './AliasesTable';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from '../../locales/en/common.json';

i18next.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  ns: ['common'],
  resources: { en: { common } },
  initAsync: false,
});

// jsdom has no `matchMedia`, which the dialogs use.
window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
  matches: false,
  media: query,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  addListener: vi.fn(),
  removeListener: vi.fn(),
  onchange: null,
  dispatchEvent: vi.fn(),
}));

const aliases = [
  {
    path: '/old-page',
    'redirect-to': '/new-page',
    datetime: '2026-12-02T12:03:11+00:00',
    manual: true,
  },
  {
    path: '/home',
    'redirect-to': '',
    datetime: '2026-12-01T10:00:00+00:00',
    manual: false,
  },
];

const renderTable = (props: Partial<AliasesTableProps> = {}) => {
  const handlers = {
    onPageChange: vi.fn(),
    onPageSizeChange: vi.fn(),
    onEdit: vi.fn(),
    onRemove: vi.fn(),
  };
  render(
    <AliasesTable
      aliases={aliases}
      total={2}
      page={0}
      pageSize={10}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};

describe('AliasesTable', () => {
  it('shows each alias with its target, date and origin', () => {
    renderTable();

    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole('rowheader')).toHaveTextContent(
      '/old-page→ redirects to /new-page',
    );
    expect(within(rows[0]).getByText('Manual')).toBeInTheDocument();
    const date = within(rows[0]).getByText('Dec 2, 2026');
    expect(date.tagName).toBe('TIME');
    expect(date).toHaveAttribute('datetime', '2026-12-02T12:03:11+00:00');
    expect(date.getAttribute('title')).toMatch(/^Wednesday, December 2, 2026/);
    expect(within(rows[1]).getByRole('rowheader')).toHaveTextContent(
      '/home→ redirects to /',
    );
    expect(within(rows[1]).getByText('Automatic')).toBeInTheDocument();
  });

  it('shows a target on another site as its URL', () => {
    renderTable({
      aliases: [{ ...aliases[0], 'redirect-to': '/https://plone.org/news' }],
      total: 1,
    });

    expect(screen.getByText('https://plone.org/news')).toBeInTheDocument();
  });

  it('renders the dates in UTC on the server', () => {
    const html = renderToString(
      <AliasesTable
        aliases={[{ ...aliases[0], datetime: '2026-12-02T23:30:00-05:00' }]}
        total={1}
        page={0}
        pageSize={10}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onEdit={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(html).toContain('Dec 3, 2026');
    expect(html).toContain('4:30 AM');
  });

  it('takes a date without a time zone as UTC', () => {
    renderTable({
      aliases: [{ ...aliases[0], datetime: '2019-01-27T10:00:00' }],
      total: 1,
    });
    const date = new Date(Date.UTC(2019, 0, 27, 10));

    expect(screen.getByText('Jan 27, 2019')).toHaveAttribute(
      'title',
      new Intl.DateTimeFormat('en', { dateStyle: 'full', timeStyle: 'short' })
        .format(date)
        .replace(/\u202F/g, ' '),
    );
  });

  it('shows a message when there are no aliases', () => {
    renderTable({ aliases: [], total: 0 });

    expect(screen.getByText('No alternative URLs found.')).toBeInTheDocument();
  });

  it('offers to clear the filters when nothing matches them', () => {
    const onClearFilters = vi.fn();
    renderTable({ aliases: [], total: 0, onClearFilters });

    expect(
      screen.getByText('No alternative URL matches the filters.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalled();
  });

  it('removes the selected aliases, after asking', () => {
    const { onRemove } = renderTable();
    expect(
      screen.queryByRole('button', { name: 'Remove selected' }),
    ).not.toBeInTheDocument();

    const rows = screen.getAllByRole('row').slice(1);
    fireEvent.click(within(rows[1]).getByRole('checkbox'));
    expect(screen.getByText('1 selected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }));
    expect(onRemove).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', {
      name: 'Remove this alternative URL?',
    });
    expect(within(dialog).getByText('/home')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(onRemove).toHaveBeenCalledWith(['/home']);
  });

  it('removes nothing when the dialog is cancelled', () => {
    const { onRemove } = renderTable();

    const header = screen.getAllByRole('row')[0];
    fireEvent.click(within(header).getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }));
    const dialog = screen.getByRole('dialog', {
      name: 'Remove 2 alternative URLs?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByText('2 selected')).toBeInTheDocument();
  });

  it('selects all the aliases of the page', () => {
    const { onRemove } = renderTable();

    const header = screen.getAllByRole('row')[0];
    fireEvent.click(within(header).getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(onRemove).toHaveBeenCalledWith(['/old-page', '/home']);
  });

  it('edits an alias', () => {
    const { onEdit } = renderTable();

    fireEvent.click(screen.getByRole('button', { name: 'Edit /old-page' }));

    expect(onEdit).toHaveBeenCalledWith(aliases[0]);
  });

  it('changes the page and the page size', () => {
    const { onPageChange, onPageSizeChange } = renderTable({ total: 35 });
    expect(screen.getByText('1–2 of 35')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Page 4' }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(onPageSizeChange).toHaveBeenCalledWith(0);
  });

  it('has no pages when all the aliases fit in one', () => {
    renderTable();

    expect(screen.getByText('1–2 of 2')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});
