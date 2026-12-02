import { addons as auroraAddons, theme } from '@plone/aurora/registry.config';

const addons = [
  // The acceptance tests also build the app without Agave (`PLONE_NO_AGAVE`),
  // to check the token contract of @plone/theming. They inject the CSS of a
  // plain theme there instead of building one.
  ...auroraAddons.filter(
    (addon) => !(process.env.PLONE_NO_AGAVE && addon === '@plone/agave'),
  ),
  // A theme on top of Agave, with Tailwind and three skins
  // (`PLONE_XMAS_THEME`), to check a theme can build on Agave.
  ...(process.env.PLONE_XMAS_THEME ? ['@plone/xmas-theme'] : []),
  // The skin tuner of `@plone/theming-demo`, for demo sites only
  // (`PLONE_THEMING_DEMO`). The acceptance builds never load it.
  ...(process.env.PLONE_THEMING_DEMO ? ['@plone/theming-demo'] : []),
  // Blocks and fields for the acceptance and visual regression tests only.
  ...(process.env.PLONE_TEST_ADDON ? ['@plone/test-addon'] : []),
];

export { addons, theme };
