---
myst:
  html_meta:
    'description': 'How the token contract of @plone/theming maps to Tailwind CSS utilities in Plone Aurora.'
    'property=og:description': 'How the token contract of @plone/theming maps to Tailwind CSS utilities in Plone Aurora.'
    'property=og:title': 'Theme tokens in Tailwind'
    'keywords': 'Plone Aurora, Tailwind CSS, tokens, theme, shadcn, Volto Light Theme'
---

# Theme tokens in Tailwind

This page lists the Tailwind CSS utilities that read the token contract of `@plone/theming`.
The contract's names and defaults are in {file}`packages/theming/styles/tokens.css`.
The mapping is in {file}`packages/theming/styles/tailwind.css`.

(theme-tokens-in-tailwind-colors-label)=

## Color utilities

Each token below is a Tailwind color.
Every color utility accepts it, such as `bg-`, `text-`, `border-`, `ring-`, `outline-`, `fill-`, and `stroke-`, with opacity modifiers such as `bg-primary/90`.

| Token                                       | Tailwind color                          | Example utilities                              |
| ------------------------------------------- | --------------------------------------- | ---------------------------------------------- |
| `--background`                              | `background`                            | `bg-background`                                |
| `--foreground`                              | `foreground`                            | `text-foreground`                              |
| `--card`, `--card-foreground`               | `card`, `card-foreground`               | `bg-card text-card-foreground`                 |
| `--popover`, `--popover-foreground`         | `popover`, `popover-foreground`         | `bg-popover text-popover-foreground`           |
| `--primary`, `--primary-foreground`         | `primary`, `primary-foreground`         | `bg-primary text-primary-foreground`           |
| `--secondary`, `--secondary-foreground`     | `secondary`, `secondary-foreground`     | `bg-secondary text-secondary-foreground`       |
| `--muted`, `--muted-foreground`             | `muted`, `muted-foreground`             | `bg-muted text-muted-foreground`               |
| `--accent`, `--accent-foreground`           | `accent`, `accent-foreground`           | `hover:bg-accent hover:text-accent-foreground` |
| `--destructive`, `--destructive-foreground` | `destructive`, `destructive-foreground` | `bg-destructive`                               |
| `--border`                                  | `border`                                | `border-border`                                |
| `--input`                                   | `input`                                 | `border-input`                                 |
| `--ring`                                    | `ring`                                  | `ring-ring`, `outline-ring`                    |
| `--brand`                                   | `brand`                                 | `text-brand`, `bg-brand`                       |

Every element gets `border-border` and `outline-ring/50` in the `base` layer.
The `body` gets `bg-background text-foreground`.

These tokens have no Tailwind color:

- `--brand-foreground`
- the mix knobs `--border-mix`, `--muted-mix`, and `--muted-foreground-mix`
- the layout tokens, such as `--default-container-width`, `--gutter`, and `--block-spacing`

Read them with an arbitrary value, such as `max-w-(--default-container-width)` or `px-(--gutter)`.

The `rounded-*` steps derive from the theme's `--radius`: `--radius-sm` is 0.5 times it, `--radius-md` 0.75, `--radius-lg` 1, and `--radius-xl` 1.5.
At the default `0.5rem` they equal Tailwind's own values.
`font-sans` and the preflight read `--font-body`, through `--font-sans`.
`--font-heading` is not mapped: the base sets it on the headings.

(theme-tokens-in-tailwind-resolve-label)=

## Where a utility reads its value

The mapping uses `@theme inline`.
A utility then reads the token on the element where it renders.
For example, `bg-primary` compiles to `background-color: var(--primary)`.

The value depends on where the component is:

| Where the component renders                                              | Value it reads                                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| The page and the content, in the Public UI and the editor                | the theme's value, set on `.app-slot, .content-area`         |
| The header or the footer                                                 | the region's own value                                       |
| A block with a block theme, and what is inside it                        | the theme's value                                            |
| An overlay in the Public UI, such as a popover, dialog, menu, or tooltip | the page's value, because overlays render inside `.app-slot` |
| The CMSUI's own interface                                                | the CMSUI's values                                           |

The derived tokens, `--border`, `--input`, `--muted`, and `--muted-foreground`, are recomputed on every surface from its `--background` and `--foreground`, a block theme's element included.
The role tokens, such as `--primary`, `--accent`, and `--ring`, have the value the theme gives the header and the footer.
Inside a block theme, they follow the theme's colors.

Overlays render inside `.app-slot`.
A theme must not make `.app-slot` a containing block or a clip box.
Do not set `transform`, `filter`, `contain`, or `overflow: hidden` on it.

(theme-tokens-in-tailwind-names-label)=

## Names that Tailwind owns

Tailwind reads custom properties in these namespaces to build its utilities.
Do not declare custom properties with a name that one of these utilities reads outside a Tailwind `@theme` block, such as `--radius-lg`, `--tracking-tight`, or `--font-sans`.
Other names in a namespace that no utility reads, such as `--radius` and `--font-body`, are safe.

| Namespace                                                  | Utilities that read it                        |
| ---------------------------------------------------------- | --------------------------------------------- |
| `--color-*`                                                | every color utility                           |
| `--font-*`                                                 | `font-*` family and weight utilities          |
| `--text-*`                                                 | `text-*` size utilities                       |
| `--tracking-*`                                             | `tracking-*`                                  |
| `--leading-*`                                              | `leading-*`                                   |
| `--radius-*`                                               | `rounded-*`                                   |
| `--shadow-*`, `--inset-shadow-*`, `--drop-shadow-*`        | `shadow-*`, `inset-shadow-*`, `drop-shadow-*` |
| `--blur-*`                                                 | `blur-*`, `backdrop-blur-*`                   |
| `--spacing`                                                | spacing, sizing, and gap utilities            |
| `--container-*`                                            | `max-w-*` container sizes, `@container` sizes |
| `--breakpoint-*`                                           | responsive variants such as `md:`             |
| `--ease-*`, `--animate-*`, `--perspective-*`, `--aspect-*` | the matching utilities                        |

A theme value with one of these names changes every utility that reads it inside the element.
For example, `--radius-lg: 22px` on `.app-slot` makes every `rounded-lg` 22 pixels wide on the page.

(theme-tokens-in-tailwind-vlt-label)=

## Coming from Volto Light Theme

Volto Light Theme names its colors by where they appear.
The contract follows shadcn, which names colors by what they do.
The same word can mean a different color.
For example, Aurora's `--primary` is the fill of the main action, such as a button.

| Volto Light Theme color | Aurora token                                                                                | Tailwind utility         |
| ----------------------- | ------------------------------------------------------------------------------------------- | ------------------------ |
| primary                 | `--brand`                                                                                   | `text-brand`, `bg-brand` |
| secondary               | region tokens of the theme, such as Agave's `--header-background` and `--footer-background` | none                     |
| accent                  | `--brand`, or a block token such as `--block-callout-background`                            | `text-brand`, `bg-brand` |

A theme may point `--primary` at `--brand`.
Primary buttons then take the brand color.
