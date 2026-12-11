import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AliasesTable, type AliasesTableProps } from './AliasesTable';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from '../../locales/en/common.json';

i18next.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  ns: ['common'],
  resources: { en: { common } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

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
    expect(within(rows[0]).getByText(/\/old-page/)).toHaveTextContent(
      '/old-page → redirects to /new-page',
    );
    expect(within(rows[0]).getByText('Yes')).toBeInTheDocument();
    const date = within(rows[0]).getByText('12/2/2026');
    expect(date.tagName).toBe('TIME');
    expect(date).toHaveAttribute('datetime', '2026-12-02T12:03:11+00:00');
    expect(date.getAttribute('title')).toMatch(/^Wednesday, December 2, 2026/);
    expect(within(rows[1]).getByText(/\/home/)).toHaveTextContent(
      '/home → redirects to /',
    );
    expect(within(rows[1]).getByText('No')).toBeInTheDocument();
  });

  it('shows a message when there are no aliases', () => {
    renderTable({ aliases: [], total: 0 });

    expect(screen.getByText('No alternative URLs found.')).toBeInTheDocument();
  });

  it('removes the selected aliases', () => {
    const { onRemove } = renderTable();
    const remove = screen.getByRole('button', { name: 'Remove selected' });
    expect(remove).toBeDisabled();

    const rows = screen.getAllByRole('row').slice(1);
    fireEvent.click(within(rows[1]).getByRole('checkbox'));
    expect(remove).toBeEnabled();

    fireEvent.click(remove);
    expect(onRemove).toHaveBeenCalledWith(['/home']);
  });

  it('selects all the aliases of the page', () => {
    const { onRemove } = renderTable();

    const header = screen.getAllByRole('row')[0];
    fireEvent.click(within(header).getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }));

    expect(onRemove).toHaveBeenCalledWith(['/old-page', '/home']);
  });

  it('edits an alias', () => {
    const { onEdit } = renderTable();

    fireEvent.click(screen.getByRole('button', { name: 'Edit /old-page' }));

    expect(onEdit).toHaveBeenCalledWith(aliases[0]);
  });

  it('changes the page and the page size', () => {
    const { onPageChange, onPageSizeChange } = renderTable({ total: 35 });

    fireEvent.click(screen.getByRole('button', { name: 'Page 4' }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(onPageSizeChange).toHaveBeenCalledWith(0);
  });

  it('shows the page also when all the aliases are in one page', () => {
    renderTable({ total: 35, pageSize: 0 });

    const pagination = screen.getByRole('navigation', {
      name: 'Pages of alternative URLs',
    });
    expect(
      within(pagination).getByRole('button', { name: 'Page 1' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(pagination).getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled();
    expect(
      within(pagination).getByRole('button', { name: 'Next page' }),
    ).toBeDisabled();
  });
});
