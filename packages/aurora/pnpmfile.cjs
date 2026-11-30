// The pnpm catalog of Plone Aurora, for the projects that add `@plone/aurora`
// to the `configDependencies` of their `pnpm-workspace.yaml`. pnpm installs
// config dependencies before it loads the hooks, so a project's `.pnpmfile.cjs`
// can load this file:
//
//   module.exports = require('./node_modules/.pnpm-config/@plone/aurora/pnpmfile.cjs');
//
// The project then uses `catalog:` for the packages that it shares with Plone
// Aurora. A version in the project's own `catalog` wins over this one.
const catalog = require('./dist/catalog.json');

module.exports = {
  hooks: {
    updateConfig(config) {
      config.catalogs ??= {};
      config.catalogs.default = { ...catalog, ...config.catalogs.default };
      return config;
    },
  },
};
