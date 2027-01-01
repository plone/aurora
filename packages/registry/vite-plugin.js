import fs from 'fs';
import path from 'path';
import { AddonRegistry } from '@plone/registry/addon-registry';
import { createAddonsLoader } from '@plone/registry/create-addons-loader';
import { createAddonsServerLoader } from '@plone/registry/create-addons-loader-server';
import { createThemeAddonsLoader } from '@plone/registry/create-theme-loader';
import { createAddonsStyleLoader } from '@plone/registry/create-addons-styles-loader';
import { createAddonsLocalesLoader } from '@plone/registry/create-addons-locales-loader';
import { createBlocksDocsLoader } from '@plone/registry/create-blocks-docs-loader';
import { createPlatePluginsLoaders } from '@plone/registry/create-plate-plugins-loader';
import { createAppInfoLoader } from '@plone/registry/create-app-info-loader';
import {
  createShadowing,
  describeUnusedShadows,
  findPackage,
  getCommonJSDependencies,
  getDependents,
} from '@plone/registry/shadowing';
import { runnerImport } from 'vite';

function getAddonViteExtenders(registry) {
  return registry
    .getAddons()
    .map((addon) => {
      const base = path.dirname(addon.packageJson);
      const viteExtendJs = path.resolve(`${base}/vite.extend.js`);
      const viteExtendTs = path.resolve(`${base}/vite.extend.ts`);

      if (fs.existsSync(viteExtendJs)) return viteExtendJs;
      if (fs.existsSync(viteExtendTs)) return viteExtendTs;
      return null;
    })
    .filter(Boolean);
}

/**
 * Loads the default export of an add-on's `vite.extend.js` or `vite.extend.ts`.
 * Vite's module runner transforms TypeScript, so both work.
 */
async function loadViteExtender(file) {
  const { module } = await runnerImport(file, {
    configFile: false,
    logLevel: 'error',
  });
  return module.default;
}

/**
 * Applies the add-ons' `vite.extend` files, in add-on order, to the Vite
 * config of the app. Each one is a function that takes the config and a
 * context (`command`, `mode`, `isSsrBuild`), and returns the new config.
 *
 * Vite lets a plugin's `config` hook change the config in place, so the result
 * replaces the contents of `config`. Plugins are already resolved by then, so a
 * `vite.extend` file can't add or remove plugins.
 */
export async function applyViteExtenders(
  config,
  env,
  files,
  load = loadViteExtender,
) {
  const context = {
    command: env.command,
    mode: env.mode,
    isSsrBuild: env.isSsrBuild,
  };
  let result = config;
  for (const file of files) {
    const extend = await load(file);
    if (typeof extend !== 'function') {
      throw new TypeError(
        `${file} must export a function that applies its Vite extension to the app configuration.`,
      );
    }
    const next = extend(result, context);
    if (typeof next === 'undefined') {
      throw new Error(
        `The Vite extension in ${file} doesn't return the config.`,
      );
    }
    result = next;
  }
  if (result === config) return config;

  if (result.plugins !== config.plugins) {
    console.warn(
      '[plone-registry] A vite.extend file changed the plugins of the Vite config. Vite has already resolved the plugins, so the change has no effect: add the plugin in the vite.config file of the app.',
    );
  }
  for (const key of Object.keys(config)) {
    if (!(key in result)) delete config[key];
  }
  Object.assign(config, result);
  return config;
}

const readPackageName = (dir) =>
  JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8')).name;

const cleanUrl = (id) => id.replace(/[?#].*$/, '');

/**
 * A query such as `?url` stays, but not the version that Vite adds to the
 * files of a package: browsers would cache the shadow, and miss its changes.
 */
const withoutVersion = (query) =>
  query.replace(/([?&])v=[\w.-]+(&|$)/, (_, start, end) => (end ? start : ''));

/** Whether an `optimizeDeps.include` entry optimizes one of the packages. */
const optimizes = (entry, packages) => {
  const name = entry.split('>').pop().trim();
  return packages.some((pkg) => name === pkg || name.startsWith(`${pkg}/`));
};

/** The warnings already given: Vite creates the plugin several times. */
const givenWarnings = new Set();

/**
 * Applies the shadows in the add-ons' `customizations` folders. Vite resolves
 * each import first, and the file that it finds decides whether a shadow
 * replaces it, so the way the import is written doesn't matter.
 */
export function shadowingPlugin({ registry }) {
  const root = registry.projectRootPath;
  const readShadows = () => {
    const shadowing = createShadowing(registry);
    const { libraries } = shadowing;
    const names = libraries.map(({ name }) => name);
    return {
      shadowing,
      libraries,
      names,
      // Vite has to process the shadowed packages that aren't add-ons, and on
      // the server also the packages that import them.
      noExternal: names.length
        ? [
            ...names,
            ...getDependents(names, [root, ...registry.getDependencyPaths()]),
          ]
        : [],
      commonJS: libraries.flatMap(({ name, from }) => {
        const parent = from === root ? '' : `${readPackageName(from)} > `;
        return getCommonJSDependencies(findPackage(name, from)).map(
          (dependency) => `${parent}${name} > ${dependency}`,
        );
      }),
    };
  };
  let { shadowing, libraries, names, noExternal, commonJS } = readShadows();

  /**
   * An optimized package is a single file, where no shadow applies. This runs
   * after the other plugins have added their entries.
   */
  const optimizeDepsPlugin = {
    name: 'plone-registry:shadowing-optimize-deps',
    config: {
      order: 'post',
      handler(config) {
        for (const options of [config.optimizeDeps, config.ssr?.optimizeDeps]) {
          if (!options?.include) continue;
          options.include = options.include.filter(
            (entry) => !optimizes(entry, names),
          );
        }
      },
    },
  };

  const plugin = {
    name: 'plone-registry:shadowing',
    enforce: 'pre',

    config() {
      if (names.length === 0) return;
      return {
        ssr: { noExternal, optimizeDeps: { exclude: names } },
        optimizeDeps: { exclude: names, include: commonJS },
      };
    },

    configResolved({ logger }) {
      const warning = describeUnusedShadows(shadowing.unused, root);
      if (!warning || givenWarnings.has(warning)) return;
      givenWarnings.add(warning);
      logger.warn(warning);
    },

    configureServer(server) {
      const { folders } = shadowing;
      server.watcher.add(folders.filter((folder) => fs.existsSync(folder)));

      const update = (file) => {
        if (!folders.some((dir) => file.startsWith(dir + path.sep))) return;
        const before = { shadowing, names: names.join() };
        ({ shadowing, libraries, names, noExternal, commonJS } = readShadows());
        const warning = describeUnusedShadows(shadowing.unused, root);
        if (warning) server.config.logger.warn(warning, { timestamp: true });
        if (names.join() !== before.names) {
          // Another package has to be processed: that's in the config.
          server.restart();
          return;
        }
        for (const environment of Object.values(server.environments)) {
          // The modules that import the shadow, or the file it replaces, have
          // to find the right one again.
          const { moduleGraph } = environment;
          const files = new Set([
            file,
            ...before.shadowing.getChain(file),
            ...shadowing.getChain(file),
          ]);
          for (const [moduleFile, modules] of moduleGraph.fileToModulesMap) {
            if (
              !files.has(moduleFile) &&
              before.shadowing.resolve(moduleFile) ===
                shadowing.resolve(moduleFile)
            ) {
              continue;
            }
            for (const module of modules) {
              module.importers.forEach((importer) =>
                moduleGraph.invalidateModule(importer),
              );
            }
          }
          environment.hot.send({ type: 'full-reload' });
        }
      };
      server.watcher.on('add', update);
      server.watcher.on('unlink', update);
    },

    async resolveId(source, importer, options) {
      // The app's entries have no importer. React Router imports the route
      // modules on the server from a virtual module, but finds their browser
      // files by the original path, so a route module is never replaced.
      if (!importer || importer.includes('virtual:react-router/')) return;
      if (!shadowing.mayBeShadowed(source)) return;

      const resolveFrom = (from) =>
        this.resolve(source, from, { ...options, skipSelf: true });
      let resolved = await resolveFrom(importer);
      if (!resolved) {
        // The packages that Vite optimized import the library from the app's
        // folder, where it may not be installed.
        const library = libraries.find(
          ({ name }) => source === name || source.startsWith(`${name}/`),
        );
        if (library) {
          resolved = await resolveFrom(path.join(library.from, 'package.json'));
        }
      }
      if (!resolved || resolved.external) return resolved;

      const file = cleanUrl(resolved.id);
      const shadow = shadowing.resolve(file, cleanUrl(importer));
      if (!shadow) return resolved;
      return {
        id: shadow + withoutVersion(resolved.id.slice(file.length)),
        moduleSideEffects: resolved.moduleSideEffects,
      };
    },
  };

  return [plugin, optimizeDepsPlugin];
}

/**
 * The aliases of the `@plone/registry/styles/*.css` imports: each one resolves
 * to the stylesheet that the plugin generated in the app's `.plone` folder, so
 * an add-on can link the app's styles without knowing which app it is in.
 * The `find` is a regular expression, so a query such as `?url` is kept.
 */
export function stylesAliases(ploneDir) {
  return [
    {
      find: /^@plone\/registry\/styles\/(cmsui|publicui)\.css/,
      replacement: path.join(ploneDir, '$1.css'),
    },
  ];
}

const PUBLIC_FILE_TYPES = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
};

/** The files below `dir`, as paths relative to it with `/` separators. */
function listFiles(dir, prefix = '') {
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(absolute, relative);
    return entry.isFile() ? [relative] : [];
  });
}

/**
 * The files of the add-ons' `public` folders, as a map from their URL path
 * (`favicon.ico`) to the file to serve. The add-ons come in load order, so a
 * later add-on overrides the file of an earlier one, as in Volto. The files of
 * the app's own public folder, which Vite serves, override them all, so they
 * are left out.
 *
 * @param {string[]} addonPublicDirs - The add-ons' `public` folders, in order.
 * @param {string | false | undefined} appPublicDir - The app's public folder.
 * @returns {Map<string, string>}
 */
export function getAddonPublicFiles(addonPublicDirs, appPublicDir) {
  const appFiles = new Set(appPublicDir ? listFiles(appPublicDir) : []);
  const files = new Map();
  for (const dir of addonPublicDirs) {
    for (const file of listFiles(dir)) {
      if (!appFiles.has(file)) files.set(file, path.join(dir, file));
    }
  }
  return files;
}

/**
 * Serves the files of the add-ons' `public` folders in development, and adds
 * them to the client build, next to the files of the app's public folder.
 *
 * @param {string[]} addonPublicDirs - The add-ons' `public` folders, in order.
 */
export function addonPublicFilesPlugin(addonPublicDirs) {
  let appPublicDir;
  return [
    {
      name: 'plone-registry:addon-public-files',
      configResolved(config) {
        appPublicDir = config.publicDir;
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.method !== 'GET' && req.method !== 'HEAD') return next();
          let pathname;
          try {
            pathname = decodeURIComponent(
              new URL(req.url ?? '/', 'http://localhost').pathname,
            ).replace(/^\/+/, '');
          } catch {
            return next();
          }
          // Looked up on each request, so that new files are served without a
          // restart.
          const file = getAddonPublicFiles(addonPublicDirs, appPublicDir).get(
            pathname,
          );
          if (!file) return next();
          res.setHeader(
            'Content-Type',
            PUBLIC_FILE_TYPES[path.extname(file).toLowerCase()] ??
              'application/octet-stream',
          );
          res.setHeader('Cache-Control', 'no-cache');
          if (req.method === 'HEAD') return res.end();
          fs.createReadStream(file).pipe(res);
        });
      },
    },
    {
      name: 'plone-registry:addon-public-files-build',
      apply: 'build',
      applyToEnvironment(environment) {
        return environment.config.consumer === 'client';
      },
      generateBundle() {
        for (const [fileName, file] of getAddonPublicFiles(
          addonPublicDirs,
          appPublicDir,
        )) {
          this.emitFile({
            type: 'asset',
            fileName,
            source: fs.readFileSync(file),
          });
        }
      },
    },
  ];
}

export const PloneRegistryVitePlugin = () => {
  const projectRootPath = path.resolve('.');
  const { registry } = AddonRegistry.init(projectRootPath);

  const ploneDir = path.join(projectRootPath, '.plone');
  if (!fs.existsSync(ploneDir)) {
    fs.mkdirSync(ploneDir, { recursive: true });
  }

  const addonsLoaderPath = createAddonsLoader(
    registry.getAddonDependencies(),
    registry.getAddons(),
    { tempInProject: true },
  );
  const addonsServerLoaderPath = createAddonsServerLoader(
    registry.getAddonDependencies(),
    registry.getAddons(),
  );
  const viteExtenders = getAddonViteExtenders(registry);
  createAddonsStyleLoader(registry);
  createAddonsLocalesLoader(registry);
  // The *.block.md files of the add-ons, in load order, so that an add-on
  // loaded later replaces the docs of an earlier one. Only server code
  // imports this module, for the @blocks-schema endpoint.
  const blocksDocsLoaderPath = createBlocksDocsLoader(
    registry.getAddons().map((addon) => addon.basePath ?? addon.modulePath),
    { tempInProject: true },
  );

  // The `config/plate-editor` and `config/plate-renderer` modules of the
  // add-ons, in add-on order. Only the page editor and renderer presets
  // import these loaders.
  const platePluginsLoaders = createPlatePluginsLoaders(registry);

  // The name and version of the app and of its add-ons, without any path,
  // so that the client can show them.
  const appInfoLoaderPath = createAppInfoLoader(registry);

  const [addonsThemeLoaderVariablesPath, addonsThemeLoaderMainPath] =
    createThemeAddonsLoader(registry.getCustomThemeAddons());

  const addOns = Object.keys(registry.packages);

  // The `public` folders of the add-ons, in load order. A folder that doesn't
  // exist (yet) is skipped when the files are listed.
  const addonPublicDirs = registry
    .getAddons()
    .map((addon) => path.join(path.dirname(addon.packageJson), 'public'));

  const addonAliases = Object.values(registry.packages).map((pkg) => ({
    find: pkg.name,
    replacement: path.resolve(pkg.basePath),
  }));

  // The config that the plugin adds to the app's config, new on each call.
  const getPluginConfig = () => ({
    ssr: {
      external: ['bcrypt', 'node-gyp-build'],
      optimizeDeps: {
        exclude: addOns,
      },
    },
    oxc: {},
    optimizeDeps: {
      exclude: addOns,
    },
    resolve: {
      alias: [
        // The add-ons that the app doesn't depend on itself are found here
        ...addonAliases,
        // ToDo: Deprecate `theme` feature in Plone Aurora
        ...(registry.theme
          ? // Load the theme aliases from the theme config
            [
              {
                find: 'addonsThemeCustomizationsVariables',
                replacement: addonsThemeLoaderVariablesPath,
              },
              {
                find: 'addonsThemeCustomizationsMain',
                replacement: addonsThemeLoaderMainPath,
              },
            ]
          : []),
        {
          find: '@plone/registry/addons-loader-server',
          replacement: addonsServerLoaderPath,
        },
        {
          find: '@plone/registry/addons-loader',
          replacement: addonsLoaderPath,
        },
        {
          find: '@plone/registry/app-info',
          replacement: appInfoLoaderPath,
        },
        {
          find: '@plone/registry/blocks-docs',
          replacement: blocksDocsLoaderPath,
        },
        {
          find: '@plone/registry/plate-editor',
          replacement: platePluginsLoaders.editor,
        },
        {
          find: '@plone/registry/plate-renderer',
          replacement: platePluginsLoaders.renderer,
        },
        ...stylesAliases(ploneDir),
      ],
    },
  });

  return [
    ...shadowingPlugin({ registry }),
    {
      name: 'plone-registry',
      enforce: 'pre',
      async config(userConfig, env) {
        await applyViteExtenders(userConfig, env, viteExtenders);
        return getPluginConfig();
      },
    },
    ...addonPublicFilesPlugin(addonPublicDirs),
  ];
};
