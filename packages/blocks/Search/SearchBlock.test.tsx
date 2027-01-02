import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type {
  BlockExtension,
  SearchBlockFormData,
  SearchBlockState,
  SearchFacet,
} from '@plone/types';
import install from '..';
import SearchBlock, { type SearchBlockProps } from './SearchBlock';

vi.mock('@plone/layout/helpers/useIsAnonymous', () => ({
  useIsAnonymous: () => false,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      [key.replace('blocks.search.', ''), ...Object.values(options ?? {})].join(
        ' ',
      ),
    i18n: { language: 'en' },
  }),
}));

expect.extend(toHaveNoViolations);

beforeAll(() => {
  config.set('blocks', {});
  install(config);
  config.registerComponent({
    name: 'Link',
    component: ({ children, href }: any) => <a href={href}>{children}</a>,
  });
});

const options = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    value: `v${index + 1}`,
    label: `Value ${index + 1}`,
  }));

const facet = (extra: Partial<SearchFacet> = {}): SearchFacet => ({
  field: 'Subject',
  name: 'Subject',
  title: 'Topic',
  type: 'checkboxFacet',
  kind: 'values',
  multiple: true,
  visibility: 'always',
  options: options(3),
  value: [],
  ...extra,
});

const makeState = (extra: Partial<SearchBlockState> = {}) => ({
  blockId: 'one',
  path: '/page',
  names: { text: 'SearchableText', sort: 'sort', view: 'view' },
  otherParams: [] as Array<[string, string]>,
  text: '',
  sort: '',
  sortOptions: [],
  view: '',
  views: [],
  facets: [facet()],
  ...extra,
});

const items = [{ '@id': '/a', title: 'First' }] as any[];

function setup({
  data = {},
  state = {},
  layout,
  ...props
}: {
  data?: Partial<SearchBlockFormData>;
  state?: Partial<SearchBlockState>;
  layout?: string;
} & Partial<Omit<SearchBlockProps, 'data' | 'state'>> = {}) {
  const navigate = vi.fn();
  const variation = config.blocks.blocksConfig.search.variations?.find(
    ({ id }) => id === layout,
  ) as BlockExtension | undefined;
  const makeProps = (next: Partial<SearchBlockState> = state) => ({
    data: {
      '@type': 'search' as const,
      headline: 'Publications',
      items,
      pagination: { page: 1, total: 1 },
      ...data,
    },
    state: makeState(next),
    variation,
    navigate,
    ...props,
  });
  const view = render(<SearchBlock {...makeProps()} />);
  return {
    ...view,
    navigate,
    update: (next: Partial<SearchBlockState>) =>
      view.rerender(<SearchBlock {...makeProps(next)} />),
  };
}

describe('SearchBlock', () => {
  it.each(['facetsRightSide', 'facetsLeftSide', 'facetsTopSide'])(
    'is accessible with the layout %s',
    async (layout) => {
      const { container } = setup({
        layout,
        state: {
          text: 'word',
          sortOptions: [
            { value: '-effective', title: 'Date', isDate: true },
            { value: 'effective', title: 'Date', isDate: true },
          ],
          facets: [
            facet({ value: ['v1'] }),
            facet({ field: 'a', name: 'a', title: 'One', multiple: false }),
            facet({
              field: 'b',
              name: 'b',
              title: 'Menu',
              type: 'selectFacet',
              multiple: false,
            }),
            facet({
              field: 'c',
              name: 'c',
              title: 'Date',
              type: 'daterangeFacet',
              kind: 'dateRange',
              options: [],
              value: { from: '2026-01-01', to: '' },
            }),
            facet({
              field: 'd',
              name: 'd',
              title: 'Folder',
              type: 'toggleFacet',
              kind: 'boolean',
              options: [],
              value: true,
              visibility: 'advanced',
            }),
          ],
        },
      });
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('searches with a filter at once, and with the text on submit', () => {
    const { navigate } = setup({ state: { otherParams: [['utm', 'x']] } });
    const field = screen.getByRole('searchbox');
    fireEvent.change(field, { target: { value: 'zebra' } });
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.submit(screen.getByRole('search'));
    expect(navigate).toHaveBeenLastCalledWith(
      '/page?utm=x&SearchableText=zebra',
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Value 2' }));
    expect(navigate).toHaveBeenLastCalledWith(
      '/page?utm=x&SearchableText=zebra&Subject=v2',
    );
    // The field shows it before the results arrive.
    expect(screen.getByRole('checkbox', { name: 'Value 2' })).toBeChecked();
  });

  it('follows the address, and keeps a text that is being typed', () => {
    const { update } = setup({ state: { text: 'old' } });
    const field = screen.getByRole('searchbox');
    update({ text: 'new' });
    expect(field).toHaveValue('new');
    fireEvent.change(field, { target: { value: 'newer' } });
    update({ text: 'new', facets: [facet({ value: ['v1'] })] });
    expect(field).toHaveValue('newer');
    expect(screen.getByRole('checkbox', { name: 'Value 1' })).toBeChecked();
  });

  it('shows a filter that an editor adds', () => {
    const { update } = setup({ state: { facets: [] } });
    update({ facets: [facet()] });
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0);
  });

  describe('with several views', () => {
    const views = [
      { id: 'default', title: 'Default' },
      { id: 'summary', title: 'Summary' },
    ];
    const pagination = { page: 2, total: 30, pageKey: 'page' } as any;

    it('links to the same results in each of them', async () => {
      const { container } = setup({
        data: { pagination },
        state: { views, text: 'report', facets: [facet({ value: ['v1'] })] },
      });
      const group = screen.getByRole('group', {
        name: 'views.label',
      });
      const [own, other] = within(group).getAllByRole('link');
      expect(own).toHaveAttribute('aria-current', 'true');
      expect(own).toHaveAttribute(
        'href',
        '/page?SearchableText=report&Subject=v1&page=2',
      );
      expect(other).not.toHaveAttribute('aria-current');
      expect(other).toHaveAttribute(
        'href',
        '/page?SearchableText=report&Subject=v1&view=summary&page=2',
      );
      expect(await axe(container)).toHaveNoViolations();
    });

    it('switches at once, and keeps the focus and a text being typed', () => {
      const { navigate, update } = setup({ state: { views } });
      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: 'rep' },
      });
      const [, other] = within(
        screen.getByRole('group', { name: 'views.label' }),
      ).getAllByRole('link');
      other.focus();
      fireEvent.click(other);
      expect(navigate).toHaveBeenCalledWith('/page?view=summary');
      expect(other).toHaveAttribute('aria-current', 'true');

      update({ views, view: 'summary' });
      expect(other).toHaveFocus();
      expect(screen.getByRole('searchbox')).toHaveValue('rep');
    });

    it('keeps the view in another search', () => {
      const { navigate, container } = setup({
        data: { pagination },
        state: { views, view: 'summary' },
      });
      expect(container.querySelector('input[name="view"]')).toHaveValue(
        'summary',
      );
      fireEvent.click(screen.getAllByRole('checkbox')[0]);
      expect(navigate).toHaveBeenCalledWith('/page?Subject=v1&view=summary');
    });
  });

  it('starts a long list with its first values and the chosen ones', () => {
    setup({
      state: { facets: [facet({ options: options(12), value: ['v11'] })] },
    });
    const row = (name: string) =>
      screen.getByRole('checkbox', { name }).closest('label');
    expect(row('Value 6')).not.toHaveAttribute('data-extra');
    expect(row('Value 7')).toHaveAttribute('data-extra');
    expect(row('Value 11')).not.toHaveAttribute('data-extra');
    const more = screen.getByRole('button', { name: 'show-more 5' });
    fireEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    // Unchecking one doesn't take it from under the focus.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Value 11' }));
    expect(row('Value 11')).not.toHaveAttribute('data-extra');
  });

  it('links to the search without each chosen filter', () => {
    setup({
      state: {
        text: 'word',
        facets: [
          facet({ value: ['v1', 'v2'] }),
          // Only a link can use it, and the visitor sees that it's there.
          facet({
            field: 'Creator',
            name: 'Creator',
            title: 'Author',
            visibility: 'hidden',
            value: ['v3'],
          }),
        ],
      },
    });
    const chips = within(screen.getByRole('list', { name: 'chosen-filters' }));
    expect(
      chips.getAllByRole('link').map((link) => link.getAttribute('href')),
    ).toEqual([
      '/page?SearchableText=word&Subject=v2&Creator=v3',
      '/page?SearchableText=word&Subject=v1&Creator=v3',
      '/page?SearchableText=word&Subject=v1&Subject=v2',
    ]);
    expect(screen.getByRole('link', { name: 'clear-filters' })).toHaveAttribute(
      'href',
      '/page?SearchableText=word',
    );
    expect(screen.queryByRole('group', { name: 'Author' })).toBeNull();
  });

  it('tells a search that failed from one that found nothing', () => {
    const { unmount } = setup({ data: { items: [] }, state: { failed: true } });
    expect(screen.getByRole('link', { name: 'try-again' })).toBeInTheDocument();
    expect(screen.queryByText(/^no-results/)).toBeNull();
    unmount();

    setup({ data: { items: [] }, state: { text: 'regatta' } });
    expect(screen.getByText('no-results-for regatta')).toBeInTheDocument();
    expect(screen.queryByText('try-again')).toBeNull();
  });

  it('shows the results in a variation of the listing, or the default', () => {
    const { container, unmount } = setup({
      data: { listingBodyTemplate: 'summary' },
    });
    expect(
      container.querySelector('[data-variation="summary"]'),
    ).not.toBeNull();
    unmount();
    setup({ data: { listingBodyTemplate: 'ours' } });
    expect(
      screen.getByRole('heading', { level: 3, name: 'First' }),
    ).toBeInTheDocument();
  });

  it('hides what the block does not show', () => {
    setup({
      data: { showTotalResults: false },
      state: { facets: [] },
    });
    expect(screen.queryByRole('region')).toBeNull();
    // The count is still there for screen readers.
    expect(screen.getByRole('status')).toHaveAttribute('data-hidden');
  });

  it('searches by dates when the visitor stops typing', () => {
    vi.useFakeTimers();
    const { navigate } = setup({
      state: {
        facets: [
          facet({
            field: 'effective',
            name: 'effective',
            type: 'daterangeFacet',
            kind: 'dateRange',
            options: [],
            value: { from: '', to: '' },
          }),
        ],
      },
    });
    const from = screen.getByLabelText('from');
    // The year 2026, as the browser gives it while it's typed.
    fireEvent.change(from, { target: { value: '0202-01-01' } });
    act(() => void vi.advanceTimersByTime(1000));
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.change(from, { target: { value: '2026-01-01' } });
    act(() => void vi.advanceTimersByTime(1000));
    expect(navigate).toHaveBeenCalledWith('/page?effective.from=2026-01-01');
    vi.useRealTimers();
  });
});
