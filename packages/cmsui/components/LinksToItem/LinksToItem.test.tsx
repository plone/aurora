import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import common from '../../locales/en/common.json';
import { LinksToItem, type LinksToItemRelations } from './LinksToItem';

vi.mock('@plone/icons/svg/chevron-right.svg?react', () => ({
  default: () => null,
}));

const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  ns: ['common'],
  resources: { en: { common } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

const target = {
  '@id': '/my-page',
  '@type': 'Document',
  UID: 'target-uid',
  description: '',
  review_state: 'published',
  title: 'My page',
  type_title: 'Page',
};

const relations: LinksToItemRelations = {
  isReferencing: {
    items: [
      {
        source: {
          '@id': '/about',
          '@type': 'Document',
          UID: 'about-uid',
          description: '',
          review_state: 'published',
          title: 'About us',
          type_title: 'Page',
        },
        target,
      },
    ],
    items_total: 1,
  },
  relatedItems: {
    items: [
      {
        source: {
          '@id': '/news/launch',
          '@type': 'News Item',
          UID: 'launch-uid',
          description: '',
          review_state: 'private',
          title: 'We launched',
          type_title: 'News Item',
        },
        target,
      },
    ],
    items_total: 1,
  },
  preview_image_link: { items: [], items_total: 0 },
};

const renderLinksToItem = (relations: LinksToItemRelations) =>
  render(
    <I18nextProvider i18n={i18n}>
      <LinksToItem title="My page" relations={relations} />
    </I18nextProvider>,
  );

describe('LinksToItem', () => {
  it('renders the heading with the title of the item', () => {
    renderLinksToItem(relations);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Content that links to or references "My page"',
      }),
    ).toBeInTheDocument();
  });

  it('renders one table, with a header for each relation with items', () => {
    renderLinksToItem(relations);
    const table = screen.getByRole('grid');
    // The table header heads the first section.
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    expect(headers).toEqual([
      'Linking this item with hyperlink in text',
      'Review state',
      'Type',
    ]);
    // The other sections start with their own header row; the relation
    // without items has no section.
    const rows = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.textContent);
    expect(rows).toEqual([
      'About uspublishedPage',
      'Referencing this item as related itemReview stateType',
      'We launchedprivateNews Item',
    ]);
  });

  it('renders the source, its review state and its type', () => {
    renderLinksToItem(relations);
    const table = screen.getByRole('grid');
    expect(
      within(table).getByRole('link', { name: 'We launched' }),
    ).toHaveAttribute('href', '/news/launch');
    expect(within(table).getByText('private')).toBeInTheDocument();
    expect(within(table).getByText('News Item')).toBeInTheDocument();
  });

  it('names the other relations', () => {
    renderLinksToItem({
      preview_image_link: relations.isReferencing,
    });
    expect(
      screen.getByText('Referencing this item with preview_image_link'),
    ).toBeInTheDocument();
  });

  it('renders the breadcrumbs, with the item as the current page', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <LinksToItem
          title="My page"
          relations={relations}
          breadcrumbs={[
            { '@id': '/', title: 'Home' },
            { '@id': '/folder', title: 'Folder' },
            { '@id': '/folder/my-page', title: 'My page' },
          ]}
        />
      </I18nextProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Breadcrumbs' });
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(within(nav).getByRole('link', { name: 'Folder' })).toHaveAttribute(
      'href',
      '/folder',
    );
    expect(within(nav).getByText('My page')).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('renders no breadcrumbs without a trail', () => {
    renderLinksToItem(relations);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('renders a message when nothing links to the item', () => {
    renderLinksToItem({});
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(
      screen.getByText('No links to this item found.'),
    ).toBeInTheDocument();
  });
});
