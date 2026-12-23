---
myst:
  html_meta:
    "description": "How to create a route in Plone Aurora"
    "property=og:description": "How to create a route in Plone Aurora"
    "property=og:title": "How to create a route in Plone Aurora"
    "keywords": "Plone Aurora, frontend, Plone, routes"
---


# Create a route in Plone Aurora

In Plone Aurora, you register routes in the configuration registry via your add-on.

## Conventions

To promote clarity and modularity, **place all route components for your add-on in a {file}`routes` directory** at the root of your add-on.

The `file` property in each route must be a **fully qualified module path**—for example, `@my-addon/routes/MyView.tsx`—so that the application can resolve and load the component correctly at runtime.

Name the route paths after their kind, following the Plone conventions.

-   Views, the routes that render a page, use a `@@` prefix, like `@@edit`, `@@add`, or `@@contents`.
-   Resources, the routes that only return data or handle an action for the UI, use a single `@` prefix, like the Plone REST API endpoints.
    Examples are `@search`, `@objectBrowserWidget`, or the `@delete` action of the Contents view.
    Resources that belong to one view can be nested in its path, like `/@@contents/@delete`, so they don't collide with the resources of other add-ons.
-   Resources on well-known paths keep their conventional names: the health check `ok`, `robots.txt`, `sitemap-index.xml`, `sitemap.xml`, and `sitemap.xml.gz`, which `@plone/aurora` provides.

The root middleware doesn't load the Plone content, site, and user for resource routes, the routes whose path has a segment that starts with a single `@`, and for the routes on well-known paths, since they don't render a page.
Their loaders and actions must not read `ploneContentContext`, `ploneSiteContext`, or `ploneUserContext`, because these are not set.
Use the Plone client from `ploneClientContext` to request what they need.
Import these contexts from `@plone/react-router/context`.

## Route definition

This section describes the parts that comprise and define a route.
See the {ref}`route-registration-api-reference` for the complete API reference.

`type`
:   The type of route to create.
    It can be one of `route`, `index`, `layout`, or `prefix`.
    It is required.

`path`
:   The path for the route.
    It is a string that defines the URL pattern for the route.
    Either `path` or `file`, or both, is required.

`file`
:   The fully qualified path to the component file that will be rendered for this route.
    It is a string that specifies the location of the component file.
    It must be a valid module path that can be resolved at runtime.
    Either `path` or `file`, or both, is required.

`options`
:   An optional object that can contain additional properties for the route.
    It can have properties, such as `id`, `index`, or `caseSensitive`.

`children`
:   An optional array of child routes.
    It is an array of route definitions that can be nested within the parent route.

### `route` – standard route

Use the route type `route` to define a route for a specific path.
The following code example will create a `/login` route that renders the component from `@plone/cmsui/routes/login.tsx`.
Specify an `id` for the route, which identifies the route in the application.
Normally, React Router will assign an `id` based on the path, but you can override it with this option.

```ts
config.registerRoute({
  type: 'route',
  path: '/login',
  file: '@plone/cmsui/routes/login.tsx',
  options: {
    id: 'login',
  },
});
```

### `layout` – layout with children

Use the route type `layout` to define shared page layouts for a set of routes.
The following code example will create two routes—`/home` and `/settings`—both of which will be rendered inside the layout component from `@my-addon/routes/layouts/DashboardLayout.tsx`.
They do not add a new segment to the URL.

```ts
config.registerRoute({
  type: 'layout',
  file: '@my-addon/routes/layouts/DashboardLayout.tsx',
  children: [
    {
      type: 'route',
      path: 'home',
      file: '@my-addon/routes/DashboardHome.tsx',
    },
    {
      type: 'route',
      path: 'settings',
      file: '@my-addon/routes/DashboardSettings.tsx',
    },
  ],
});
```

### `index` – default route in a context

The `index` route type is rendered when no sub-route is matched.
It must be nested as a child inside a parent route type of `layout` or `prefix`.
This will create a default route for the `/blog` path, rendering the component from `@my-addon/routes/BlogHomePage.tsx`.
It will be the default route when the user accesses `/blog` without specifying a subpath.

```ts
config.registerRoute({
  type: 'prefix',
  path: '/blog',
  children: [
    {
      type: 'index',
      file: '@my-addon/routes/BlogHomePage.tsx',
    },
    {
      type: 'route',
      path: ':id',
      file: '@my-addon/routes/BlogPost.tsx',
    },
    {
      type: 'route',
      path: 'archive',
      file: '@my-addon/routes/BlogArchive.tsx',
    },
  ],
});
```

### `prefix` – structural grouping without layout

Use the type `prefix` to group routes under a common path prefix without introducing a layout component.

```ts
config.registerRoute({
  type: 'prefix',
  path: '/blog',
  children: [
    {
      type: 'route',
      path: ':id',
      file: '@my-addon/routes/BlogPost.tsx',
    },
    {
      type: 'route',
      path: 'archive',
      file: '@my-addon/routes/BlogArchive.tsx',
    },
  ],
});
```

(content-resources)=

## Answer a resource below a content path

Some resources take the path of a content item in front of them, like the Plone REST API endpoints do, for example `/news/@blocks-schema`.
React Router only allows a wildcard (`*`) at the end of a route path, so you can't register such a route.
Instead, register a `contentResource` utility named after the resource.

The root middleware checks every request for a path segment that starts with a single `@` and names a registered `contentResource` utility.
The segment must come after at least one segment of content path.
The first segment that matches is the resource.
The middleware calls its utility with the following arguments, and answers the request with the `Response` that the utility returns, before it fetches the content.

`request`
:   The request.

`path`
:   The content path in front of the resource, for example `/news`.

`subpath`
:   What follows the resource, without its leading slash, for example `teaser` for `/news/@blocks-schema/teaser`.
    It is `undefined` when nothing follows the resource.

Requests that don't match continue as usual.

Register the utility in your add-on's server configuration, {file}`config/server.ts`, so that its code isn't included in the browser bundle.

```{code-block} ts
:caption: packages/\<add-on-name>/config/server.ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.registerUtility({
    type: 'contentResource',
    name: '@related-items',
    method: async ({ request, path, subpath }) => {
      // Fetch what the resource needs for the content at `path`.
      return Response.json({ path, subpath });
    },
  });

  return config;
}
```

The middleware only handles the resource below a content path.
For the resource without a content path, like `/@related-items`, register a regular resource route that calls the same code.
The `@blocks-schema` endpoint of `@plone/cmsui` follows this pattern.
It registers routes for `/@blocks-schema` and `/@blocks-schema/:blockId` in {file}`config/routes.ts`, and a `contentResource` utility for `/<path>/@blocks-schema` in {file}`config/server.ts`.

The utility runs before the content is fetched, so the content, site, and user contexts are not set.
The utility must authenticate the request and request what it needs itself.

## Define a Plone Aurora core add-on route

The following example comes from the `@plone/cmsui` add-on.
Its route registration defines the `/edit` interface in Plone Aurora.
It demonstrates how to nest a `prefix` route under a `layout`, and use both `index` and wildcard routes within the same branch.

```ts
config.registerRoute({
  type: 'layout',
  file: '@plone/cmsui/routes/layout.tsx',
  children: [
    {
      type: 'prefix',
      path: 'edit',
      children: [
        {
          type: 'index',
          file: '@plone/cmsui/routes/edit.tsx',
          options: {
            id: 'index-edit',
          },
        },
        {
          type: 'route',
          path: '*',
          file: '@plone/cmsui/routes/edit.tsx',
        },
      ],
    },
  ],
});
```

The above code defines the following.

-   a top-level `layout` route type using the component from {file}`@plone/cmsui/routes/layout.tsx`
-   a `prefix` route type whose path is `edit`; is a child of the `layout` route type; and is a parent, grouping all `/edit/*` paths, of two children route types
-   an `index` route type as a child of `/edit`
-   a `route` route type as a child of `/edit`, where, by virtue of its wildcard path (`*`), resolves all non-index subpaths of `/edit/*`

```{note}
In the above example, both the `index` and `route` route types use the same file.
It's a convenient pattern, but one that might not always be useful.
```

### File structure of `@plone/cmsui` edit route

The following diagram illustrates the file structure of the `@plone/cmsui` edit route.

```text
@plone/cmsui/
├── routes/
│   ├── layout.tsx
│   └── edit.tsx
└── index.ts
```

In `@plone/cmsui/`, each of the files shown in the above diagram performs a specific function.

-   {file}`routes/layout.tsx` serves as a shared layout used as a base for CMSUI views.
-   {file}`routes/edit.tsx` is the component used for `/edit` and all its subpaths.
-   {file}`index.ts` is where the default configuration loader of the add-on calls `config.registerRoute()`.

(route-registration-api-reference)=

## Route registration API reference

The following type describes the API of route registration.

```ts
export type ReactRouterRouteEntry =
  | {
      type: 'route';
      path: string;
      file: string;
      options?: {
        id?: string;
        index?: boolean;
        caseSensitive?: boolean;
      };
      children?: ReactRouterRouteEntry[];
    }
  | {
      type: 'index';
      file: string;
      options?: {
        id?: string;
        index?: boolean;
        caseSensitive?: boolean;
      };
    }
  | {
      type: 'layout';
      file: string;
      options?: {
        id?: string;
        index?: boolean;
        caseSensitive?: boolean;
      };
      children: ReactRouterRouteEntry[];
    }
  | {
      type: 'prefix';
      path: string;
      children: ReactRouterRouteEntry[];
    };

registerRoute(options: ReactRouterRouteEntry): void;
```

```{note}
All route modules must be resolvable at runtime using fully qualified paths.
```
