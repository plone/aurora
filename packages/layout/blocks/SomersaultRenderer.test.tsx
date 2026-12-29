import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';
import { ContentTypeCondition } from '../helpers';
import type { SlotComponentProps } from '../slots/SlotRenderer';
import SomersaultRenderer from './SomersaultRenderer';

const router = vi.hoisted(() => ({
  rootData: undefined as
    { site: { 'plone.default_language': string } } | undefined,
}));

// i18next with the texts of English, which loads another language when
// asked.
const i18n = vi.hoisted(() => ({
  language: 'en',
  languages: ['en'],
  options: { defaultNS: 'common' },
  hasLoadedNamespace: (_ns: unknown, { lng }: { lng: string }) => lng === 'en',
  loadLanguages: vi.fn(() => Promise.resolve()),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) =>
      options?.defaultValue ?? key,
    i18n,
  }),
}));

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useRouteLoaderData: () => router.rootData,
}));

const makeContent = (type: string) =>
  ({
    '@id': 'http://localhost:3000/my-post',
    '@type': type,
    title: 'My post',
    blocks: {
      [MAIN_REGION]: {
        '@type': PLATE_TYPE,
        value: [
          { type: 'title', children: [{ text: 'My post' }] },
          { type: 'p', children: [{ text: 'Body text' }] },
        ],
      },
    },
    blocks_layout: { items: [] },
  }) as unknown as Content;

const Byline = ({ content, location }: SlotComponentProps) => (
  <p>
    Byline of {content.title} at {location.pathname}
  </p>
);

describe('SomersaultRenderer', () => {
  afterEach(() => {
    config.slots = {};
    router.rootData = undefined;
    i18n.loadLanguages.mockClear();
  });

  it('renders the belowTitle slot after the title, with content and location', () => {
    config.registerSlotComponent({
      slot: 'belowTitle',
      name: 'byline',
      component: Byline,
      predicates: [ContentTypeCondition(['Post'])],
    });

    render(
      <MemoryRouter initialEntries={['/my-post']}>
        <SomersaultRenderer content={makeContent('Post')} />
      </MemoryRouter>,
    );

    const slot = screen.getByRole('heading', { level: 1 }).nextElementSibling;
    expect(slot).toHaveClass('slate-below-title');
    expect(slot).toHaveTextContent('Byline of My post at /my-post');
  });

  it('renders no slot wrapper when no component applies', () => {
    config.registerSlotComponent({
      slot: 'belowTitle',
      name: 'byline',
      component: Byline,
      predicates: [ContentTypeCondition(['Post'])],
    });

    const { container } = render(
      <MemoryRouter initialEntries={['/my-page']}>
        <SomersaultRenderer content={makeContent('Document')} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Body text')).toBeInTheDocument();
    expect(container.querySelector('.slate-below-title')).toBeNull();
  });

  describe('sorts a table by the numbers of the content language', () => {
    const cell = (type: string, text: string) => ({
      type,
      children: [{ type: 'p', children: [{ text }] }],
    });
    const row = (type: string, texts: string[]) => ({
      type: 'tr',
      children: texts.map((text) => cell(type, text)),
    });
    // "1.200" is 1200 in German and 1.2 in English.
    const makeTable = (language: unknown) =>
      ({
        ...makeContent('Document'),
        language,
        blocks: {
          [MAIN_REGION]: {
            '@type': PLATE_TYPE,
            value: [
              {
                type: 'table',
                children: [
                  row('th', ['Name', 'Amount']),
                  row('td', ['Thousand', '1.200']),
                  row('td', ['Three', '3']),
                ],
              },
            ],
          },
        },
      }) as unknown as Content;
    const sorted = async (content: Content) => {
      render(
        <MemoryRouter initialEntries={['/my-page']}>
          <SomersaultRenderer content={content} />
        </MemoryRouter>,
      );
      // The second column's sort button (the test has no translations).
      fireEvent.click((await screen.findAllByRole('button'))[1]);
      return screen
        .getAllByRole('row')
        .map((item) => item.querySelector('td, th')!.textContent);
    };

    it('of the page', async () => {
      router.rootData = { site: { 'plone.default_language': 'en' } };
      expect(
        await sorted(makeTable({ token: 'de', title: 'Deutsch' })),
      ).toEqual(['Name', 'Three', 'Thousand']);
    });

    it('of the site, for a page without a language', async () => {
      router.rootData = { site: { 'plone.default_language': 'de' } };
      expect(await sorted(makeTable(''))).toEqual([
        'Name',
        'Three',
        'Thousand',
      ]);
    });

    it('English, when neither is known', async () => {
      expect(await sorted(makeTable(''))).toEqual([
        'Name',
        'Thousand',
        'Three',
      ]);
    });
  });

  describe('loads the texts of the content language', () => {
    const paragraph = (text: string) => ({
      type: 'p',
      children: [{ text }],
    });
    const tableWith = (footerCell: object) => ({
      type: 'table',
      children: [
        { type: 'tr', children: [{ type: 'td', children: [paragraph('1')] }] },
        {
          type: 'tr',
          footer: true,
          children: [{ type: 'td', children: [paragraph('1')], ...footerCell }],
        },
      ],
    });
    const renderPage = (language: unknown, ...blocks: object[]) =>
      render(
        <MemoryRouter initialEntries={['/my-page']}>
          <SomersaultRenderer
            content={
              {
                ...makeContent('Document'),
                language,
                blocks: {
                  [MAIN_REGION]: {
                    '@type': PLATE_TYPE,
                    value: [paragraph('Body text'), ...blocks],
                  },
                },
              } as unknown as Content
            }
          />
        </MemoryRouter>,
      );
    const italian = { token: 'it', title: 'Italiano' };

    it('of a page with a table that calculates, and shows the page meanwhile', async () => {
      router.rootData = { site: { 'plone.default_language': 'en' } };
      renderPage(italian, tableWith({ calc: 'sum' }));
      expect(await screen.findByText('Body text')).toBeInTheDocument();
      expect(i18n.loadLanguages).toHaveBeenCalledWith('it');
    });

    it('of a page with such a table in another block', async () => {
      router.rootData = { site: { 'plone.default_language': 'en' } };
      renderPage(italian, {
        type: 'blockquote',
        children: [tableWith({ calc: 'count' })],
      });
      await screen.findByText('Body text');
      expect(i18n.loadLanguages).toHaveBeenCalledWith('it');
    });

    it('of the site, for a page without a language', async () => {
      router.rootData = { site: { 'plone.default_language': 'de' } };
      renderPage('', tableWith({ calc: 'sum' }));
      await screen.findByText('Body text');
      expect(i18n.loadLanguages).toHaveBeenCalledWith('de');
    });

    it('not of a page without a table that calculates', async () => {
      router.rootData = { site: { 'plone.default_language': 'en' } };
      renderPage(italian, tableWith({}));
      await screen.findByText('Body text');
      expect(i18n.loadLanguages).not.toHaveBeenCalled();
    });

    it('not when the interface has them', async () => {
      router.rootData = { site: { 'plone.default_language': 'en' } };
      renderPage('', tableWith({ calc: 'sum' }));
      await screen.findByText('Body text');
      expect(i18n.loadLanguages).not.toHaveBeenCalled();
    });
  });
});
