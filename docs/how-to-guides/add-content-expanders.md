---
myst:
  html_meta:
    "description": "How to add expandable components to the content request"
    "property=og:description": "How to add expandable components to the content request"
    "property=og:title": "Add expanders to the content request"
    "keywords": "Plone Aurora, plone.restapi, expanders, apiExpanders, components, content"
---

# Add expanders to the content request

Plone Aurora fetches the content of the current page once per request, and asks `plone.restapi` to expand components along with it.
They are declared in `config.settings.apiExpanders`, which by default expands `navroot`, `breadcrumbs`, `navigation`, and `actions`, and, for signed-in users, `types`:

```ts
config.settings.apiExpanders = [
  { match: '', expand: ['navroot', 'breadcrumbs', 'navigation', 'actions'] },
  { match: '', expand: ['types'], authenticated: true },
];
```

If your add-on needs a component that the backend publishes as expandable, add it to that request instead of making one of your own.
Append it to `config.settings.apiExpanders`, in your add-on's {file}`packages/<add-on-name>/config/server.ts` file:

```{code-block} ts
:caption: packages/\<add-on-name>/config/server.ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.settings.apiExpanders = [
    ...(config.settings.apiExpanders ?? []),
    { match: '', expand: ['my-profile'], authenticated: true },
  ];

  return config;
}
```

Each expander has the following keys.

`match`
:   The path the expander applies to, and every path below it.
    `''` or `'/'` matches every page.
    `'/news'` matches `/news` and `/news/item`, but not `/newsletter`.

`expand`
:   The names of the components to expand, as in the `expand` parameter of `plone.restapi`.
    Each name is added once, even when several expanders declare it.

`params`
:   Optional.
    The parameters of the expanded components, by name.
    See {ref}`expander-parameters`.

`authenticated`
:   Optional.
    When `true`, the expander applies to signed-in users only, so anonymous requests, and their cache keys, stay unchanged.
    It is also dropped when Plone Aurora retries a request anonymously after an expired token.

(expander-parameters)=

## Send parameters to an expander

Some `plone.restapi` components take parameters.
For example, `inherit` returns the data of behaviors from the page or its closest parent that has them, and needs to know which behaviors.
Set them in the `params` key of the expander:

```{code-block} ts
:caption: packages/\<add-on-name>/config/server.ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.settings.apiExpanders = [
    ...(config.settings.apiExpanders ?? []),
    {
      match: '',
      expand: ['inherit'],
      params: { 'expand.inherit.behaviors': ['my.addon.header'] },
    },
  ];

  return config;
}
```

The name of a parameter must start with `expand.`, and the content request fails with any other name.
A value is a string, a number, `true`, `false`, or a list of strings, which is sent as one value, separated by commas.

Several expanders can set the same parameter:

-   Lists are merged without duplicates, so each add-on declares only the behaviors that it needs.
-   For any other value, the last expander wins.

`match` and `authenticated` apply to the parameters too.

## Change the default expanders

Since the defaults are part of the same setting, an add-on can also change or remove them, for example to drop `navigation` on a site that does not render it.
The Plone Aurora UI relies on the default components, so remove them only if you replace what uses them.

## Use the expanded components

The expanded components are available in the content, as the default ones are:

```ts
const profile = content['@components']['my-profile'];
```

Expanders apply to the main content request only.
To expand components in a request that your add-on makes itself, pass `expand`, and `expandParams` for the parameters, to the Plone client method directly.

```{note}
Volto's expanders use the `GET_CONTENT` key, named after a Redux action, and an optional `querystring` key.
Plone Aurora ignores them.
To port a Volto expander, rename `GET_CONTENT` to `expand`, and `querystring` to `params`.
If `querystring` is a function that adds to the values of other add-ons, replace it with an object that has only your own values, as a list instead of a string separated by commas.
Plone Aurora merges the lists.
```
