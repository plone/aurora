import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'jest-axe';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import common from '../../locales/en/common.json';
import config from '@plone/registry';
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

// The SVG files are not components in the tests.
config.settings.contentIcons = { File: () => null };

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

const textOf = (elements: HTMLElement[]) =>
  elements.map((element) => element.textContent);

describe('LinksToItem', () => {
  it('renders the heading with the title of the item', () => {
    renderLinksToItem(relations);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Links and references to "My page"',
      }),
    ).toBeInTheDocument();
  });

  it('renders a section with a table for each relation with items', () => {
    renderLinksToItem(relations);
    expect(textOf(screen.getAllByRole('heading', { level: 2 }))).toEqual([
      'Links in text',
      'Related items',
    ]);
    expect(screen.getAllByRole('grid')).toHaveLength(2);

    // Each table is named after its section, and has its own headers.
    for (const name of ['Links in text', 'Related items']) {
      const section = screen.getByRole('region', { name });
      const table = within(section).getByRole('grid', { name });
      expect(textOf(within(table).getAllByRole('columnheader'))).toEqual([
        'Title',
        'Review state',
        'Type',
      ]);
      expect(within(section).getByText('1 item')).toBeInTheDocument();
    }
  });

  it('has no accessibility violations', async () => {
    const { container } = renderLinksToItem(relations);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders the source, its path, its review state and its type', () => {
    renderLinksToItem(relations);
    const table = screen.getByRole('grid', { name: 'Related items' });
    expect(
      within(table).getByRole('link', { name: 'We launched' }),
    ).toHaveAttribute('href', '/news/launch');
    expect(within(table).getByText('/news/launch')).toBeInTheDocument();
    expect(textOf(within(table).getAllByRole('gridcell'))).toEqual([
      'Private',
      'News Item',
    ]);
  });

  it('shows the id of a custom review state, and names a missing one', () => {
    const [item] = relations.isReferencing.items;
    renderLinksToItem({
      isReferencing: {
        items: [
          { ...item, source: { ...item.source, review_state: 'embargoed' } },
          {
            ...item,
            source: {
              ...item.source,
              '@id': '/image.png',
              review_state: null as unknown as string,
            },
          },
        ],
        items_total: 2,
      },
    });
    expect(screen.getByText('embargoed')).toBeInTheDocument();
    expect(screen.getByText('No workflow state')).toBeInTheDocument();
  });

  it('lists a source once for each relation', () => {
    const { items } = relations.isReferencing;
    renderLinksToItem({
      isReferencing: { items: [...items, ...items], items_total: 2 },
    });
    expect(screen.getAllByRole('link', { name: 'About us' })).toHaveLength(1);
  });

  it('names the other relations after their field, and lists them last', () => {
    renderLinksToItem({
      author_page: relations.isReferencing,
      preview_image_link: relations.isReferencing,
      isReferencing: relations.isReferencing,
    });
    expect(textOf(screen.getAllByRole('heading', { level: 2 }))).toEqual([
      'Links in text',
      'Preview image',
      'Field "author_page"',
    ]);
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
      screen.getByText('No links or references found.'),
    ).toBeInTheDocument();
  });
});
