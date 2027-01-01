---
myst:
  html_meta:
    "description": "Plone Aurora vs. Plone Volto: key differences"
    "property=og:description": "Plone Aurora vs. Plone Volto: key differences"
    "property=og:title": "Plone Aurora vs. Plone Volto: key differences"
    "keywords": "Plone Aurora, Plone Volto, differences, comparison"
---

# Plone Aurora vs Plone Volto: key differences

This guide highlights the main conceptual and design differences between Plone Aurora and Plone Volto.
It helps Plone Volto developers move to Plone Aurora by explaining the design decisions behind Plone Aurora and the alternative tooling it offers.

## No Redux

One of the most visible differences between Plone Aurora and Plone Volto is that Plone Aurora ships without Redux.
Plone Volto relies on Redux to mediate almost every interaction with the backend; actions and reducers orchestrate data fetching and client state.
Plone Aurora instead leans on React Router's framework loaders and actions to retrieve data and coordinate state.
The result is a smaller surface area, fewer custom abstractions, and a code base that is easier to trace because it stays within well-known React patterns.

When Plone Aurora needs shared state outside of loaders and actions, it turns to Jotai, a lightweight state management library for React.


## Modern React SSR

Plone Aurora embraces modern React Server-Side Rendering (SSR) techniques, leveraging the latest advances in the React ecosystem.
This leads to smaller bundles, faster initial renders, improved SEO, and a smoother overall user experience.

Plone Volto, by contrast, keeps a traditional isomorphic setup powered by Razzle.
That approach carries extra build complexity, requires the client to know how to reach the Plone API directly, and tends to ship larger bundles that slow down the first paint.
After the initial HTML render, the Plone Volto client keeps reaching the backend via direct API calls.

Plone Aurora relies on React Router's built-in SSR pipeline, keeping server and client responsibilities aligned with modern React guidance.
The server sends ready-to-hydrate HTML, while framework loaders and actions own subsequent data access.
Because this work happens on the server, the browser does not need to know where the backend lives.

React Router 8 framework also has the concept of middlewares, which allow Plone Aurora to run code before or after every request.
This is useful for tasks like authentication, logging, and error handling.
It replaces Volto's custom Express server configuration and middleware stack.

## No backend API exposed

Plone Aurora keeps the backend API hidden behind the application server.
React Router loaders and actions own the data layer, so UI code does not fetch the API directly.
Components interact with server-rendered routes and never have to know how to authenticate or where the backend lives.
Under the hood, Plone Aurora uses `@plone/client` to talk to Plone, providing a clean abstraction around the API.

## TypeScript-first

Plone Aurora is written in TypeScript from the start, ensuring type safety and a consistent developer experience.
Types improve confidence during refactors, make contracts explicit, and encourage shared patterns across the code base.
Plone Volto supports TypeScript, but much of its core remains JavaScript.

## Initial blocks

Both Plone Volto and Plone Aurora let you set the blocks that a new item of a content type starts with, in `config.blocks.initialBlocks`, and both prefer the default that the backend gives in the content type's schema.
The shape differs.
Plone Volto takes a list of block types or of block data, while Plone Aurora takes a Plate document, the nodes that its editor stores, with Plone blocks as `ploneBlock` nodes.
Plone Aurora ignores an entry in Plone Volto's shape, and a schema default without a `main` region, such as the layout editor of Plone Volto saves.
Plone Aurora also uses the initial blocks when you edit an item that has no document yet.
{doc}`/how-to-guides/set-initial-blocks` shows how to move your configuration.

## Add and edit forms

Plone Volto lets you replace the view of a content type in `config.views.contentTypesViews`.
It has no such setting for the add and edit forms.
To change them, you shadow its `Add` or `Edit` component, which serves every content type.
Plone Aurora looks up the add, edit, and translate forms per content type in the component registry, under the names `AddForm`, `EditForm`, and `TranslateForm`.
A registered form receives the data of the route's loader, and can render the default form with other props.
{doc}`/how-to-guides/replace-the-forms-of-a-content-type` shows how.

## Locking

Both Plone Volto and Plone Aurora lock an item while someone edits it.
Plone Volto sets the lock once, so it ends after 10 minutes, and shows an unlock button in the toolbar in place of the edit button.
Plone Aurora renews the lock while the editor is open, and keeps the edit button: the edit view tells who has the lock, and offers to unlock the item.
{doc}`/how-to-guides/lock-edited-content` explains how.

## Sessions

Plone Volto stores the login token in a cookie that scripts can read, and renews it in the browser when 90% of its time has passed.
When the token has expired, it leaves the page for the logout view.
Plone Aurora keeps the token in an HTTP-only cookie, and renews it on the server, when half of its time has passed.
When the session ends, an open form stays open with its changes.
{doc}`/how-to-guides/keep-users-logged-in` explains how.

## Styling

Plone Aurora uses standards-based CSS for styling.
Modern CSS has evolved quickly, and features like custom properties cover many use cases that previously required preprocessors.
Although Vite can compile Sass, LESS, and other syntaxes, Plone Aurora favors plain CSS to keep the pipeline simple.
The selectors of the page frame and of the default theme have zero specificity, because they are wrapped in `:where()`, and the framework's styles sit in cascade layers.
A theme overrides them with any selector, in the `custom` layer, and doesn't need to win a specificity contest.
{doc}`theming` explains how.

(aurora-vs-volto-block-themes-label)=

## Block themes

If your Plone Volto site uses the block themes of volto-light-theme, its content keeps them in Plone Aurora.
Both read the themes from `config.blocks.themes`, store the name of the chosen one in the block's `theme` field, and use the same `--theme-*` custom properties.
Check the following when you move your configuration:

- Every block offers a theme, unless its config sets `blockThemes: false`.
  You don't need to add the field to each block with `defaultStylingSchema`.
- Code and description blocks lose their theme when Plone Aurora converts them.
  See {doc}`../upgrade-guide/volto-blocks-migration`.
- The older `backgroundColor` style, which volto-light-theme 6 replaced with the `theme` field, isn't converted.
- All blocks share the themes of `config.blocks.themes`.
  Plone Aurora ignores the `themes` and `defaultTheme` of a block's config.
- The `default` theme has no colors of its own, so it follows the page and its color mode, instead of setting white.
- A block inside a grid or an accordion always takes the container's theme, even if it stores another one.
- Consecutive blocks with the same theme look like one band, and a change of theme gets the same room as in volto-light-theme: `80px`, or `60px` on small screens.
  Plone Aurora doesn't wrap them in a group. It marks each block with `data-theme-previous` and `data-theme-next`, whose value is `same` or `different`.
  It doesn't add the `has--background-color--<name>` classes either, so CSS that relies on them needs `data-style-theme="<name>"` instead.

{ref}`configure-style-fields-block-themes-label` explains how to configure them.

## Tailwind CSS

Plone Aurora ships with optional Tailwind CSS integration.
Plone Aurora {term}`CMSUI` uses Tailwind to deliver a cohesive design system out of the box.
Add-ons and projects can opt in to Tailwind, but it is never mandatory.
The default theme `@plone/agave` is built with Tailwind, and you are free to replace it with plain CSS or any other approach.
Without a theme, the token contract of `@plone/theming` and the frame of `@plone/layout` render a readable page without Tailwind.
