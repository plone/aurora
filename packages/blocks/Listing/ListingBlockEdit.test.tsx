import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { BlockEditProps } from '@plone/types';
import ListingBlockEdit from './ListingBlockEdit';

// The visitor's anonymity, which the item links read from the root loader.
// These tests render without the app's router, so the hook is mocked.
const visitor = vi.hoisted(() => ({ anonymous: false }));

vi.mock('@plone/layout/helpers/useIsAnonymous', () => ({
  useIsAnonymous: () => visitor.anonymous,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['Document'],
  },
];

const makeProps = (data: Record<string, unknown>) =>
  ({ block: 'listing-id', data: { '@type': 'listing', ...data } }) as any;

const registerPreview = (method: (...args: any[]) => any) =>
  config.registerUtility({
    name: 'default',
    type: 'useQuerystringResults',
    method,
  });

describe('ListingBlockEdit', () => {
  afterEach(() => {
    const utilities = config.utilities as Partial<Record<string, unknown>>;
    delete utilities.useQuerystringResults;
  });

  it('asks for criteria when the block has no query', () => {
    render(<ListingBlockEdit {...(makeProps({}) as BlockEditProps)} />);

    expect(
      screen.getByText(
        'Add criteria in the sidebar to choose the content to list',
      ),
    ).toBeInTheDocument();
  });

  it('shows the live preview of the query', () => {
    const useQuerystringResults = vi.fn().mockReturnValue({
      items: [{ '@id': '/news', title: 'News' }],
      total: 1,
      loading: false,
      loaded: true,
    });
    registerPreview(useQuerystringResults);

    render(
      <ListingBlockEdit
        {...(makeProps({ querystring: { query } }) as BlockEditProps)}
      />,
    );

    // The preview asks for one page, as the view shows it.
    expect(useQuerystringResults).toHaveBeenCalledWith({ query, b_size: 25 });
    expect(screen.getByText('News')).toBeInTheDocument();
    // Its items aren't links in the editor, so a click doesn't leave it.
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('pages the preview, from the first page for a new query', () => {
    const useQuerystringResults = vi.fn().mockReturnValue({
      items: [{ '@id': '/news', title: 'News' }],
      total: 3,
      loading: false,
      loaded: true,
    });
    registerPreview(useQuerystringResults);
    const props = makeProps({ querystring: { query, b_size: 1 } });
    const { rerender } = render(
      <ListingBlockEdit {...(props as BlockEditProps)} />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'blocks.listing.pageLabel 3' }),
    );
    expect(useQuerystringResults).toHaveBeenLastCalledWith({
      query,
      b_size: 1,
      b_start: 2,
    });
    expect(
      screen.getByRole('button', { name: 'blocks.listing.current' }),
    ).toHaveAttribute('aria-current', 'page');

    rerender(
      <ListingBlockEdit
        {...(makeProps({
          querystring: { query, b_size: 1, sort_on: 'created' },
        }) as BlockEditProps)}
      />,
    );
    expect(useQuerystringResults).toHaveBeenLastCalledWith({
      query,
      b_size: 1,
      sort_on: 'created',
    });
  });

  it('previews the results after the offset, and pages only those', () => {
    // 5 results, of which the offset skips 3: two pages of 1.
    const useQuerystringResults = vi.fn().mockReturnValue({
      items: [{ '@id': '/news', title: 'News' }],
      total: 5,
      loading: false,
      loaded: true,
    });
    registerPreview(useQuerystringResults);

    render(
      <ListingBlockEdit
        {...(makeProps({
          querystring: { query, b_size: 1, offset: 3 },
        }) as BlockEditProps)}
      />,
    );

    expect(useQuerystringResults).toHaveBeenLastCalledWith({
      query,
      b_size: 1,
      offset: 3,
      b_start: 3,
    });
    expect(
      screen.getByRole('button', { name: 'blocks.listing.pageLabel 2' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'blocks.listing.pageLabel 3' }),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'blocks.listing.pageLabel 2' }),
    );
    expect(useQuerystringResults).toHaveBeenLastCalledWith({
      query,
      b_size: 1,
      offset: 3,
      b_start: 4,
    });
  });

  it('shows the items from the server until the preview loads', () => {
    registerPreview(() => ({
      items: [],
      total: 0,
      loading: true,
      loaded: false,
    }));

    render(
      <ListingBlockEdit
        {...(makeProps({
          querystring: { query },
          items: [{ '@id': '/events', title: 'Events' }],
        }) as BlockEditProps)}
      />,
    );

    expect(screen.getByText('Events')).toBeInTheDocument();
  });

  it('previews blocks saved before Volto had block schemas', () => {
    const useQuerystringResults = vi.fn().mockReturnValue({
      items: [{ '@id': '/news', title: 'News' }],
      total: 1,
      loading: false,
      loaded: true,
    });
    registerPreview(useQuerystringResults);

    render(
      <ListingBlockEdit
        {...(makeProps({
          query,
          sort_on: 'effective',
          b_size: 5,
        }) as BlockEditProps)}
      />,
    );

    expect(useQuerystringResults).toHaveBeenCalledWith(
      expect.objectContaining({ query, sort_on: 'effective', b_size: 5 }),
    );
    expect(screen.getByText('News')).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Add criteria in the sidebar to choose the content to list',
      ),
    ).toBeNull();
  });

  it('works without the preview utility', () => {
    render(
      <ListingBlockEdit
        {...(makeProps({
          querystring: { query },
          items: [{ '@id': '/events', title: 'Events' }],
        }) as BlockEditProps)}
      />,
    );

    expect(screen.getByText('Events')).toBeInTheDocument();
  });
});
