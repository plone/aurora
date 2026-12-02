# AGENTS.md

This file applies to the entire monorepo root and all of its packages.
Each package also has its own `AGENTS.md` with more specific guidance — always prefer the package-level file when working inside a specific package.

## Repository Overview

This is a **pnpm monorepo** (`pnpm-workspace.yaml`) containing:

- `apps/aurora` — `@plone/aurora-dev`, the private app for developing Plone Aurora itself, never published
- `packages/aurora` — `@plone/aurora`, the framework that Plone Aurora apps install
- `packages/*` — shared libraries that make up the Plone Aurora stack and tooling

The package manager is **pnpm**. Do not use `npm` or `yarn`.

## Two Stacks in This Repo

### Plone Aurora — the active stack

Every package except `volto` and `volto-slate` belongs to the **Plone Aurora** stack, an API-first, React-based frontend for Plone RESTAPI contract (`plone.restapi`).
Plone Aurora is composed of focused packages that the `@plone/aurora` framework assembles, and that `apps/aurora` runs:

| Layer                      | Packages                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Framework                  | `@plone/aurora`                                                                                                              |
| App shell                  | `apps/aurora` (`@plone/aurora-dev`)                                                                                          |
| Public UI (visitor-facing) | `@plone/publicui`, `@plone/layout`, `@plone/blocks`                                                                          |
| CMS UI (editor-facing)     | `@plone/cmsui`, `@plone/contents`, `@plone/controlpanels`, `@plone/plate`, `@plone/blocks`, `@plone/layout`, `@plone/quanta` |
| Shared infrastructure      | `@plone/client`, `@plone/registry`, `@plone/react-router`                                                                    |
| Utilities and types        | `@plone/helpers`, `@plone/types`                                                                                             |
| Theming                    | `@plone/theming`, `@plone/agave`, `@plone/components`, `@plone/quanta`, `@plone/icons`                                       |
| Tooling                    | `@plone/tooling`, `@plone/scripts`, `@plone/devtools`, `tsconfig`                                                            |

### Volto (Plone 6) — reference only

`packages/volto` and `packages/volto-slate` are the stable Plone 6 frontend.
They are present **for reference only** during Plone Aurora development and will be deleted once they are no longer useful.
Do not make significant changes to these packages.

## Working in a Package

Always scope your commands to the package you are working in using pnpm's `--filter` flag:

```sh
pnpm --filter @plone/<package> test --run
pnpm --filter @plone/<package> build
pnpm --filter @plone/<package> check:ts
```

Each package has its own `AGENTS.md` describing its purpose, architecture, and the exact validation commands to run.

## Global Commands

Run these from the repo root when working across multiple packages or on the full app:

```sh
# Install dependencies
pnpm install

# Build the packages that need a build (registry, client, icons, quanta, components,
# react-router, helpers, devtools, and the CSS of controlpanels)
pnpm build:deps

# Lint the entire repo
pnpm lint

# Run all package tests
pnpm test:ci

# Format all TypeScript/JavaScript files
pnpm prettier:fix

# Lint and auto-fix CSS
pnpm stylelint:fix

# Run Playwright acceptance tests
pnpm acceptance-test

# Run Playwright visual regression tests (baselines are generated in CI only)
pnpm visual-test

# Check typings
pnpm check:ts

# Check the packed packages with publint (build them first: make build-deps)
pnpm check:packages

# Build and serve apps/aurora outside the workspace, with the packed packages
pnpm check:thin-app

# Build apps/aurora for a runtime without Node.js, and serve it in workerd
# (with the acceptance backend: make acceptance-backend-start)
pnpm check:edge
```

## General Conventions

- **TypeScript** is the default for all new code. Avoid adding plain `.js` files to Plone Aurora packages.
- **Vitest** is the test runner across all Plone Aurora packages (not Jest).
- **Vite** is the bundler for application code; **tsup** is used for library packages.
- Keep changes **package-local** unless there is a clear cross-cutting reason.
- When adding a new package dependency, check whether it already exists in a sibling package or the workspace root before adding it.
- Declare every import in the `package.json` of its package: the `import/no-extraneous-dependencies` lint rule enforces it. An undeclared import often resolves in the monorepo anyway, but fails in an app that installs the package from npm.
- The root `catalog.json` is the pnpm catalog of the workspace, and `@plone/aurora` publishes it to projects, with the versions of the `@plone/*` packages. A version there is the one that projects get: change it with care.
- A package whose components use Tailwind classes declares `tailwindcss` in its `dependencies`, or as an optional peer dependency if it also ships compiled CSS. `@plone/registry` then adds it to the Tailwind sources. Never write `@source` paths into `node_modules`: they only work in the workspace. `pnpm check:thin-app` fails on classes that a build outside the workspace misses.
- Do not commit secrets, credentials, or environment-specific values.

## Packages for Volto and Plone Aurora

Some packages run unchanged in both Plone Aurora and Volto: `@plone/plate` (in Volto through volto-plate) and `@plone/controlpanels` (in Volto core).
Before changing one, or creating a new one, read `docs/conceptual-guides/packages-for-volto-and-aurora.md`. In short:

- No framework imports: no `react-router`, i18n library, `@plone/client`, `@plone/cmsui`, `@plone/components` or Volto modules. Enforce it with a lint rule and a test.
- App services (navigation, translations, notifications, navigation blocking) come from a provider; backend data from a driver with capability flags.
- Translations: the app passes an i18next-shaped `t`, messages use `{{placeholder}}`s, and the catalogs ship in `locales/<language>/common.json`. Aurora loads them with the registered add-on; Volto adapts react-intl and keeps the messages in its catalogs.
- Styles: Aurora compiles Tailwind from the source, found through an optional `tailwindcss` peer dependency; Volto loads compiled CSS, scoped with `:where()` and without cascade layers.
- `@plone/registry` is a peer dependency only (`^3.0.0 || ^4.0.0-alpha.0`), so each app keeps a single registry.

## Editing Rules

- Read the package-level `AGENTS.md` before touching code in any package.
- Prefer targeted, package-scoped validation over global runs when iterating.
- Do not modify `volto` or `volto-slate` unless explicitly instructed — they are reference code.
