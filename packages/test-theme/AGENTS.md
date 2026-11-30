# AGENTS.md

This file applies only to `packages/test-theme`.

- `@plone/test-theme` is a theme in plain CSS, without Tailwind, that replaces `@plone/agave`. Only the acceptance tests load it, when `PLONE_PLAIN_THEME` is set at build time (see `apps/aurora/registry.config.ts`).
- It is the first consumer of the token contract in `@plone/theming/styles/tokens.css`: `styles/content.css` only sets token values on `:where(.app-slot, .content-area)`, and `styles/publicui.css` opts into the theming reset and overrides one frame rule in `custom`.
- The specs in `packages/publicui/acceptance/plain-theme/` assert these exact values. Change both together.
- Keep it Tailwind-free: don't add `tailwindcss` to its dependencies.
