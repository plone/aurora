const addons = [
  '@plone/theming',
  '@plone/plate',
  '@plone/blocks',
  '@plone/layout',
  '@plone/cmsui',
  '@plone/publicui',
  '@plone/contents',
  '@plone/controlpanels',
  // The theme. The acceptance tests also build the app without it
  // (`PLONE_NO_AGAVE`), and with a plain CSS theme in its place
  // (`PLONE_PLAIN_THEME`), to check the token contract of @plone/theming.
  ...(process.env.PLONE_NO_AGAVE || process.env.PLONE_PLAIN_THEME
    ? []
    : ['@plone/agave']),
  ...(process.env.PLONE_PLAIN_THEME ? ['@plone/test-theme'] : []),
  // A theme on top of Agave, with Tailwind and three skins
  // (`PLONE_XMAS_THEME`), to check a theme can build on Agave.
  ...(process.env.PLONE_XMAS_THEME ? ['@plone/xmas-theme'] : []),
  // Blocks and fields for the acceptance and visual regression tests only.
  ...(process.env.PLONE_TEST_ADDON ? ['@plone/test-addon'] : []),
];
const theme = '';

export { addons, theme };
