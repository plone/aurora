import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.registerRoute({
    type: 'layout',
    file: '@plone/cmsui/routes/layout.tsx',
    children: [
      {
        type: 'route',
        path: '@@personal-information',
        file: '@plone/cmsui/routes/personal-information.tsx',
      },
      {
        type: 'route',
        path: '@@personal-preferences',
        file: '@plone/cmsui/routes/personal-preferences.tsx',
      },
      {
        type: 'route',
        path: '@@change-password',
        file: '@plone/cmsui/routes/change-password.tsx',
      },
      {
        type: 'prefix',
        path: 'login',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/auth/login.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: 'logout',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/auth/logout.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: 'register',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/auth/register.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: 'passwordreset',
        children: [
          {
            type: 'index',
            file: '@plone/cmsui/routes/auth/reset-password.tsx',
            options: { id: 'passwordreset-index' },
          },
          {
            type: 'route',
            path: ':token',
            file: '@plone/cmsui/routes/auth/reset-password.tsx',
            options: { id: 'passwordreset-token' },
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@add',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/add.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@edit',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/edit.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@translate',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/translate.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@sharing',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/sharing.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@history',
        children: [
          { type: 'route', path: '*', file: '@plone/cmsui/routes/history.tsx' },
        ],
      },
      {
        type: 'prefix',
        path: '@@diff',
        children: [
          { type: 'route', path: '*', file: '@plone/cmsui/routes/diff.tsx' },
        ],
      },
      {
        type: 'prefix',
        path: '@@aliases',
        children: [
          { type: 'route', path: '*', file: '@plone/cmsui/routes/aliases.tsx' },
        ],
      },
      {
        type: 'prefix',
        path: '@@links-to-item',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/links-to-item.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@rules',
        children: [
          { type: 'route', path: '*', file: '@plone/cmsui/routes/rules.tsx' },
        ],
      },
      {
        type: 'prefix',
        path: '@@manage-translations',
        children: [
          {
            type: 'route',
            path: '*',
            file: '@plone/cmsui/routes/manage-translations.tsx',
          },
        ],
      },
      {
        type: 'prefix',
        path: '@@controlpanel',
        children: [
          {
            type: 'index',
            file: '@plone/cmsui/routes/controlpanels.tsx',
            options: {
              id: 'index-controlpanel',
            },
          },
          {
            type: 'prefix',
            path: 'content-types',
            children: [
              {
                type: 'index',
                file: '@plone/cmsui/routes/contentTypes.tsx',
                options: {
                  id: 'content-types-controlpanel',
                },
              },
              {
                // No splat: the root content middleware would fetch it as
                // content. Without one, it loads the site root.
                type: 'route',
                path: ':type/:tab?',
                file: '@plone/cmsui/routes/contentType.tsx',
              },
            ],
          },
          {
            type: 'prefix',
            path: 'content-rules',
            children: [
              {
                type: 'index',
                file: '@plone/cmsui/routes/contentRules.tsx',
                options: {
                  id: 'content-rules-controlpanel',
                },
              },
              {
                type: 'route',
                path: ':rule',
                file: '@plone/cmsui/routes/contentRule.tsx',
              },
            ],
          },
          {
            type: 'route',
            path: 'dexterity-types/:type?/:page?',
            file: '@plone/cmsui/routes/dexterityTypesRedirect.tsx',
          },
          {
            // The list stays mounted when a user's or group's id opens.
            type: 'route',
            path: 'users-groups/:section?/:id?',
            file: '@plone/cmsui/routes/usersGroups.tsx',
          },
          ...['users/:id?', 'groups/:id?', 'usergroupmembership'].map(
            (path) => ({
              type: 'route' as const,
              path,
              file: '@plone/cmsui/routes/usersGroupsRedirect.tsx',
              options: { id: `${path.split('/')[0]}-controlpanel-redirect` },
            }),
          ),
          {
            type: 'route',
            path: 'addons',
            file: '@plone/cmsui/routes/controlpanelAddons.tsx',
          },
          {
            type: 'route',
            path: 'aliases',
            file: '@plone/cmsui/routes/controlpanelAliases.tsx',
          },
          {
            type: 'route',
            path: 'plone-upgrade',
            file: '@plone/cmsui/routes/controlpanelUpgrade.tsx',
          },
          {
            type: 'route',
            path: 'undo',
            file: '@plone/cmsui/routes/controlpanelUndo.tsx',
          },
          {
            type: 'route',
            path: ':id',
            file: '@plone/cmsui/routes/controlpanel.tsx',
          },
        ],
      },
    ],
  });

  config.registerRoute({
    type: 'prefix',
    path: '@search',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/search.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@breadcrumbs',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/breadcrumbs.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@objectBrowserWidget',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/objectBrowserWidget.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@queryStringOptions',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/queryStringOptions.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@lock',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/api/lock.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'route',
    path: '@login-renew',
    file: '@plone/cmsui/routes/api/login-renew.tsx',
  });
  config.registerRoute({
    type: 'route',
    path: '@more-menu',
    file: '@plone/cmsui/routes/api/more-menu.tsx',
  });
  config.registerRoute({
    type: 'prefix',
    path: '@vocabulary',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/vocabulary.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@querystringSearch',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/querystringSearch.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@content-types',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/api/contentTypes.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'route',
    path: '@transactions',
    file: '@plone/cmsui/routes/api/transactions.tsx',
  });
  config.registerRoute({
    type: 'prefix',
    path: '@content-rules',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/api/contentRules.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@users-groups',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/api/usersGroups.tsx',
      },
    ],
  });
  config.registerRoute({
    type: 'prefix',
    path: '@createContent',
    children: [
      {
        type: 'route',
        path: '*',
        file: '@plone/cmsui/routes/api/createContent.tsx',
      },
    ],
  });
  // The blocks of the site, with their docs and schemas, for agents.
  config.registerRoute({
    type: 'prefix',
    path: '@blocks-schema',
    children: [
      {
        type: 'index',
        file: '@plone/cmsui/routes/blocksSchema.tsx',
        options: {
          id: 'index-blocks-schema',
        },
      },
      {
        type: 'route',
        path: ':blockId',
        file: '@plone/cmsui/routes/blocksSchema.tsx',
      },
    ],
  });
  // `/<path>/@blocks-schema[/<blockId>]` is a `contentResource` utility,
  // registered in `config/server.ts`.

  return config;
}
