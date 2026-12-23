import { useMemo, type ReactNode } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import config from '@plone/registry';
import { PluggablesProvider } from '@plone/layout/components/Pluggable';
import Toolbar from '@plone/layout/components/Toolbar/Toolbar';
import type { Content } from '@plone/types';
import installWidgets from '../config/widgets';
import installValidators from '../config/validators';
import type { Schema } from '../components/ContentForm/ContentForm';

// The fields resolve their widgets and validators from the registry, as in
// the app. The toasts of the app are not installed: saving logs instead.
installWidgets(config);
installValidators(config);
config.registerUtility({
  name: 'show',
  type: 'toast',
  method: (toast: unknown) => {
    // eslint-disable-next-line no-console
    console.info('toast', toast);
    return 'story-toast';
  },
});
config.registerUtility({ name: 'close', type: 'toast', method: () => {} });

/** The schema of a Page, with its fields in two fieldsets. */
export const pageSchema: Schema = {
  title: 'Page',
  fieldsets: [
    { id: 'default', title: 'Default', fields: ['title', 'description'] },
    { id: 'settings', title: 'Settings', fields: ['exclude_from_nav'] },
  ],
  properties: {
    title: { title: 'Title', type: 'string' },
    description: {
      title: 'Summary',
      type: 'string',
      widget: 'textarea',
      description: 'Used in item listings and search results.',
    },
    exclude_from_nav: {
      title: 'Exclude from navigation',
      type: 'boolean',
      description: 'If selected, this item will not appear in the navigation.',
    },
  },
  required: ['title'],
} as unknown as Schema;

/** The trail of the `/news` folder, as plone.restapi returns it. */
export const newsBreadcrumbs = {
  root: '/',
  items: [{ '@id': '/news', title: 'News' }],
};

/** A Page in `/news`, with a document in its `main` region. */
export const page = {
  '@id': '/news/welcome',
  '@type': 'Document',
  id: 'welcome',
  title: 'Welcome to Plone',
  description: 'The first page of the site.',
  exclude_from_nav: false,
  language: { title: 'English', token: 'en' },
  '@components': {
    breadcrumbs: {
      root: '/',
      items: [
        { '@id': '/news', title: 'News' },
        { '@id': '/news/welcome', title: 'Welcome to Plone' },
      ],
    },
  },
  blocks: {
    main: {
      '@type': 'plate',
      value: [
        { type: 'title', children: [{ text: 'Welcome to Plone' }] },
        {
          type: 'p',
          children: [{ text: 'Plone is a content management system.' }],
        },
      ],
    },
  },
  blocks_layout: { items: ['main'] },
} as unknown as Content;

/**
 * Renders an editing form in a router, as its route does: saving posts to a
 * stub action, which logs the values and answers with `actionData`.
 */
export function EditorStory({
  children,
  actionData = null,
}: {
  children: ReactNode;
  actionData?: unknown;
}) {
  const router = useMemo(
    () =>
      createMemoryRouter(
        [
          {
            path: '*',
            action: async ({ request }) => {
              // eslint-disable-next-line no-console
              console.info('save', request.method, await request.json());
              return actionData;
            },
            // As the CMS layout: Save, Cancel and the sidebar's toggle plug
            // into the toolbar.
            element: (
              <PluggablesProvider>
                <Toolbar />
                <div
                  className={`
                    ml-(--plone-toolbar-width)
                    max-md:ml-0 max-md:pb-16
                  `}
                >
                  {children}
                </div>
              </PluggablesProvider>
            ),
          },
        ],
        { initialEntries: ['/news'] },
      ),
    [children, actionData],
  );
  return <RouterProvider router={router} />;
}
