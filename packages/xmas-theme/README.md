# @plone/xmas-theme

A Plone Aurora theme on top of `@plone/agave`, with Tailwind, shadcn components and three skins.
Only the acceptance tests load it, after Agave, when `PLONE_XMAS_THEME` is set at build time.
It is the worked example for writing your own theme on top of Agave.

It brings:

- Three skins, `noel` (the default), `neve` and `dourado`, which only set token values in `styles/content.css`.
- A Plone block, `christmasBanner`, and a Plate block, `alert`, styled with the block contract's classnames.
- A greeting above the content, built with Tailwind utilities and shadcn components, with a skin picker.
- The page frame's decoration in `styles/publicui.css`, in the `custom` layer.

The skin picker sets `data-skin` on `<html>` in the Public UI only, so the editor always shows the default skin.
It's temporary. Agave's skin tuner now lives in `@plone/theming-demo`, for demo sites only, and how a site picks its skin is still open: the picker stays until then.

## Run the theme tests

CI runs these tests in the `Aurora (<project>)` jobs of the acceptance workflow. To run them locally, use the same variable for the build and for Playwright.
Start the acceptance backend with `make ci-acceptance-backend-start`, then:

```sh
PLONE_XMAS_THEME=1 make acceptance-frontend-prod-start
PLONE_XMAS_THEME=1 pnpm exec playwright test --project=xmas-theme
```
