# @plone/test-theme

A Plone Aurora theme in plain CSS, without Tailwind, that only sets token contract values. Only the acceptance tests load it, in place of `@plone/agave`, when `PLONE_PLAIN_THEME` is set at build time. It is also the worked example for writing a theme that replaces Agave without Tailwind.

## Run the theme contract tests

CI runs these tests in the `Aurora (<project>)` jobs of the acceptance workflow. To run them locally, use the same variable for the build and for Playwright.
Start the acceptance backend with `make ci-acceptance-backend-start`, then for the plain theme:

```sh
PLONE_PLAIN_THEME=1 make acceptance-frontend-prod-start
PLONE_PLAIN_THEME=1 pnpm exec playwright test --project=plain-theme
```

For the Public UI without Agave, use `PLONE_NO_AGAVE=1` and `--project=no-agave` instead.
