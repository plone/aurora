import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import { PluggablesProvider } from '@plone/layout/components/Pluggable';
import type { GetTransactionsResponse } from '@plone/types';
import UndoControlPanel, { type UndoActionResult } from './controlpanelUndo';

const translations = {
  'cmsui.siteSetup': 'Site setup',
  'cmsui.undo.title': 'Undo',
  'cmsui.undo.description':
    "Revert the changes saved in the site's transactions. A transaction is undone as a whole, and undoing it can fail when a later transaction changed the same content.",
  'cmsui.undo.searchLabel': 'Filter transactions',
  'cmsui.undo.searchPlaceholder': 'Filter by user or path',
  'cmsui.undo.date': 'Date',
  'cmsui.undo.transactions': 'Transactions',
  'cmsui.undo.what': 'What',
  'cmsui.undo.who': 'Who',
  'cmsui.undo.when': 'When',
  'cmsui.undo.undoBadge': 'Undo',
  'cmsui.undo.noDescription': 'No description',
  'cmsui.undo.empty': 'No transactions found.',
  'cmsui.undo.noMatches': 'No transactions match the filters.',
  'cmsui.undo.resultsCount_one': '{{count}} transaction found',
  'cmsui.undo.resultsCount_other': '{{count}} transactions found',
  'cmsui.undo.selectedCount_one': '{{count}} transaction selected',
  'cmsui.undo.selectedCount_other': '{{count}} transactions selected',
  'cmsui.undo.run': 'Undo',
  'cmsui.undo.confirmTitle_one': 'Undo {{count}} transaction?',
  'cmsui.undo.confirmTitle_other': 'Undo {{count}} transactions?',
  'cmsui.undo.confirmDescription':
    'The changes saved in the selected transactions are reverted. The undo is saved as a new transaction, which can be undone in turn.',
  'cmsui.undo.confirmSystem':
    'Some of them were made by Zope itself, such as the creation of the site. Undoing them can break the site.',
  'cmsui.undo.cancel': 'Cancel',
  'cmsui.undo.done_one': '{{count}} transaction undone.',
  'cmsui.undo.done_other': '{{count}} transactions undone.',
  'cmsui.undo.error': "The transactions couldn't be undone.",
  'cmsui.undo.pages': 'Transaction pages',
  'cmsui.undo.previousPage': 'Previous page',
  'cmsui.undo.nextPage': 'Next page',
  'cmsui.undo.page': 'Page',
} as const;

const translate = (key: string, options?: Record<string, unknown>) => {
  const count = options?.count;
  const plural =
    typeof count === 'number'
      ? `${key}_${count === 1 ? 'one' : 'other'}`
      : undefined;
  const template = (translations as Record<string, string>)[
    (plural && plural in translations ? plural : key) as string
  ];
  if (!template) return key;
  return template.replace(/{{(.*?)}}/g, (_, match) =>
    String(options?.[String(match).trim()] ?? ''),
  );
};

const storyI18n = {
  language: 'en',
  languages: ['en'],
  isInitialized: true,
  initializedStoreOnce: true,
  options: {
    ns: ['translation'],
    defaultNS: 'translation',
    fallbackLng: 'en',
    react: {
      useSuspense: false,
      bindI18n: 'languageChanged',
      bindI18nStore: '',
    },
  },
  reportNamespaces: { addUsedNamespaces: () => {} },
  services: { backendConnector: {} },
  store: { on: () => {}, off: () => {} },
  t: translate,
  getFixedT: () => translate,
  hasLoadedNamespace: () => true,
  changeLanguage: async () => 'en',
  loadNamespaces: (_ns: string | string[], callback?: () => void) => {
    callback?.();
    return Promise.resolve();
  },
  loadLanguages: (
    _lng: string,
    _ns: string | string[],
    callback?: () => void,
  ) => {
    callback?.();
    return Promise.resolve();
  },
  on: () => {},
  off: () => {},
  emit: () => {},
} as const satisfies Record<string, unknown>;

// The paths Zope notes for plone.rest services, as in a real site.
const requests = [
  '/Plone/POST_application_json_@login',
  '/Plone/news/PATCH_application_json_',
  '/Plone/events/POST_application_json_',
  '/Plone/about-us/PATCH_application_json_',
  '/Plone/contact/DELETE_application_json_',
];
const users = ['admin', 'editor', 'reviewer'];
// The oldest ones: Zope's own, when it created the site.
const system = ['', 'Added virtual_hosting', 'Created initial user'];
const COUNT = 45;

// Shaped like plone.restapi's `@transactions`, newest first.
const TRANSACTIONS: GetTransactionsResponse = Array.from(
  { length: COUNT },
  (_, index) => {
    const time = new Date(Date.UTC(2026, 11, 1, 18, 0) - index * 47 * 60000)
      .toISOString()
      .slice(0, 19);
    const systemIndex = index - (COUNT - system.length);
    const description =
      systemIndex >= 0
        ? system[systemIndex]
        : index === 3
          ? '/Plone/PATCH_application_json_@transactions\nUndo /Plone/news/PATCH_application_json_'
          : requests[index % requests.length];
    return {
      id: `${btoa(`tid-${index}`)} ${time} ${description.replace(/\s+/g, ' ')}`,
      description,
      username:
        systemIndex >= 0
          ? ''
          : `/Plone/acl_users ${users[index % users.length]}`,
      time,
      size: 512 + index,
    };
  },
);

const createUndoRouter = (
  transactions: GetTransactionsResponse,
  result: UndoActionResult,
) =>
  createMemoryRouter(
    [
      {
        path: '/@@controlpanel/undo',
        loader: () => ({ transactions }),
        action: async () => result,
        element: (
          <I18nextProvider i18n={storyI18n as any}>
            <PluggablesProvider>
              <div className="min-h-screen bg-quanta-air p-8">
                <UndoControlPanel />
              </div>
            </PluggablesProvider>
          </I18nextProvider>
        ),
      },
      {
        path: '/@@controlpanel',
        element: <div>Control panels</div>,
      },
    ],
    { initialEntries: ['/@@controlpanel/undo'] },
  );

function StoryUndo({
  transactions,
  result = { ok: true, count: 1 },
}: {
  transactions: GetTransactionsResponse;
  result?: UndoActionResult;
}) {
  const router = useMemo(
    () => createUndoRouter(transactions, result),
    [transactions, result],
  );
  return <RouterProvider router={router} />;
}

const meta = {
  title: 'CMSUI/Routes/UndoControlPanel',
  component: UndoControlPanel,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
  },
  tags: ['autodocs'],
} satisfies Meta<typeof UndoControlPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Select some transactions and press Undo to be asked first. The last page
 * has Zope's own transactions, which the confirmation warns about.
 */
export const Transactions: Story = {
  render: () => <StoryUndo transactions={TRANSACTIONS} />,
};

export const Empty: Story = {
  render: () => <StoryUndo transactions={[]} />,
};

/** The undo fails: select a transaction and press Undo to see the error. */
export const UndoError: Story = {
  render: () => (
    <StoryUndo
      transactions={TRANSACTIONS}
      result={{ ok: false, error: 'Failed in undoing transactions' }}
    />
  ),
};
