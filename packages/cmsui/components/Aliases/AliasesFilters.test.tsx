import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AliasesFilters } from './AliasesFilters';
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

const noFilters = {
  query: '',
  manual: '' as const,
  createdBefore: '',
  createdAfter: '',
};

describe('AliasesFilters', () => {
  it('filters by path and origin', () => {
    const onFilter = vi.fn();
    render(
      <AliasesFilters
        values={noFilters}
        filterByDateRange
        onFilter={onFilter}
      />,
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Filter by path' }), {
      target: { value: ' /news ' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Manually' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));

    expect(onFilter).toHaveBeenCalledWith({
      query: '/news',
      manual: 'yes',
      createdBefore: '',
      createdAfter: '',
    });
  });

  it('starts from the filters it is given', () => {
    const onFilter = vi.fn();
    render(
      <AliasesFilters
        values={{
          query: '/news',
          manual: 'no',
          createdBefore: '2026-02-01',
          createdAfter: '2026-01-01',
        }}
        filterByDateRange
        onFilter={onFilter}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Automatically' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));

    expect(onFilter).toHaveBeenCalledWith({
      query: '/news',
      manual: 'no',
      createdBefore: '2026-02-01',
      createdAfter: '2026-01-01',
    });
  });

  it('shows "Created after" only when the backend filters by a date range', () => {
    const { rerender } = render(
      <AliasesFilters
        values={noFilters}
        filterByDateRange
        onFilter={vi.fn()}
      />,
    );
    expect(screen.getByText('Created after')).toBeInTheDocument();
    expect(screen.getByText('Created before')).toBeInTheDocument();

    rerender(
      <AliasesFilters
        values={noFilters}
        filterByDateRange={false}
        onFilter={vi.fn()}
      />,
    );
    expect(screen.queryByText('Created after')).not.toBeInTheDocument();
    expect(screen.getByText('Created before')).toBeInTheDocument();
  });
});
