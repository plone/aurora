import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AliasesFilters, type AliasesFiltersProps } from './AliasesFilters';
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

const noFilters = {
  query: '',
  manual: '' as const,
  createdBefore: '',
  createdAfter: '',
};

const renderFilters = (props: Partial<AliasesFiltersProps> = {}) => {
  const onFilter = vi.fn();
  const element = (values: AliasesFiltersProps['values']) => (
    <AliasesFilters
      values={values}
      filterByDateRange
      onFilter={onFilter}
      {...props}
    />
  );
  const { rerender } = render(element(props.values ?? noFilters));
  return {
    onFilter,
    update: (values: AliasesFiltersProps['values']) =>
      rerender(
        <AliasesFilters
          filterByDateRange
          onFilter={onFilter}
          values={values}
        />,
      ),
  };
};

describe('AliasesFilters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('filters by path once the typing stops', () => {
    const { onFilter } = renderFilters();
    const search = screen.getByRole('searchbox', { name: 'Filter by path' });

    fireEvent.change(search, { target: { value: '/ne' } });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.change(search, { target: { value: ' /news ' } });
    act(() => vi.advanceTimersByTime(1000));

    expect(onFilter).toHaveBeenCalledTimes(1);
    expect(onFilter).toHaveBeenCalledWith(
      { ...noFilters, query: '/news' },
      { replace: true },
    );
  });

  it('follows the filters when they change from outside', () => {
    const { onFilter, update } = renderFilters({
      values: { ...noFilters, query: '/news' },
    });
    const search = screen.getByRole('searchbox', { name: 'Filter by path' });
    expect(search).toHaveValue('/news');

    update(noFilters);
    act(() => vi.advanceTimersByTime(1000));

    expect(search).toHaveValue('');
    expect(onFilter).not.toHaveBeenCalled();
  });

  it('filters by origin', () => {
    const { onFilter } = renderFilters();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: 'Manual' }));

    expect(onFilter).toHaveBeenCalledWith({ ...noFilters, manual: 'yes' });
  });

  it('shows the dates it filters by, and clears them', () => {
    const { onFilter } = renderFilters({
      values: {
        ...noFilters,
        createdAfter: '2026-01-01',
        createdBefore: '2026-02-01',
      },
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Created Created after Jan 1, 2026 · Created before Feb 1, 2026',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onFilter).toHaveBeenCalledWith(noFilters);
  });

  it('applies the dates', () => {
    const { onFilter } = renderFilters({
      values: { ...noFilters, createdBefore: '2026-02-01' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Created before/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(onFilter).toHaveBeenCalledWith({
      ...noFilters,
      createdBefore: '2026-02-01',
    });
  });

  it('only has "created before" when the backend has no date range', () => {
    renderFilters({ filterByDateRange: false });

    fireEvent.click(screen.getByRole('button', { name: 'Created Any date' }));

    expect(screen.getByText('Created before')).toBeInTheDocument();
    expect(screen.queryByText('Created after')).not.toBeInTheDocument();
  });
});
