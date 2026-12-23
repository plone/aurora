import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import type { AddonRegistry } from './addon-registry';

// Block content styles shared by the Public UI and the CMSUI. Every add-on's
// `styles/content.css` is aggregated into `.plone/content.css`, which both
// UI loaders import first, inside the `plone-content` cascade layer.
export const CONTENT_STYLESHEET = 'styles/content.css';
export const CONTENT_LAYER = 'plone-content';

// Token values shared by the Public UI and the CMSUI. Every add-on's
// `styles/tokens.css` is aggregated into `.plone/tokens.css`, which both UI
// loaders import before the content styles, inside the `theme` cascade layer.
// `@plone/theming` ships the token contract there, so it comes first, and
// the themes after it set the values.
export const TOKENS_STYLESHEET = 'styles/tokens.css';
export const TOKENS_LAYER = 'theme';

function getAddonInfo(addon: string, registry: AddonRegistry) {
  return registry.getAddons().find((a) => a.name === addon);
}

type PackageJson = {
  name?: string;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

function readPackageJson(file: string): PackageJson | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return undefined;
  }
}

// A package uses Tailwind when it has `tailwindcss` as a dependency, or as a
// peer dependency, as packages that also ship compiled CSS do. Tailwind's own
// packages and plugins are not scanned.
function usesTailwind(packageJson: PackageJson | undefined) {
  if (!packageJson) return false;
  const name = packageJson.name ?? '';
  if (/^(tailwind|@tailwindcss\/)/.test(name)) return false;
  return Boolean(
    packageJson.dependencies?.['tailwindcss'] ||
    packageJson.peerDependencies?.['tailwindcss'],
  );
}

function hasTailwind(addon: string, registry: AddonRegistry) {
  const addonInfo = getAddonInfo(addon, registry);
  return Boolean(
    addonInfo?.packageJson &&
    usesTailwind(readPackageJson(addonInfo.packageJson)),
  );
}

const IMPORT_RE =
  /@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)|"([^"]*)"|'([^']*)')/g;

function isTailwindSpecifier(specifier: string) {
  return specifier === 'tailwindcss' || specifier.startsWith('tailwindcss/');
}

// The target of an `exports` entry for CSS: a string, or the first matching
// of the `style` and `default` conditions, as Tailwind and Vite read CSS.
function exportsTarget(target: unknown): string | undefined {
  if (typeof target === 'string') return target;
  if (target && typeof target === 'object' && !Array.isArray(target)) {
    for (const condition of ['style', 'default']) {
      const resolved = exportsTarget(
        (target as Record<string, unknown>)[condition],
      );
      if (resolved) return resolved;
    }
  }
  return undefined;
}

// Resolves a subpath through the `style` condition of the package's
// `exports`, in the `node_modules` folders up the tree. Only a `style` entry
// is handled here: anything else goes through the other resolutions.
function resolveStyleExport(specifier: string, fromFile: string) {
  const match = specifier.match(/^(@[^/]+\/[^/]+|[^@/][^/]*)\/(.+)$/);
  if (!match) return undefined;
  const [, name, rest] = match;
  const subpath = `./${rest}`;
  let dir = path.dirname(fromFile);
  for (;;) {
    const packageDir = path.join(dir, 'node_modules', name);
    try {
      const { exports } = JSON.parse(
        fs.readFileSync(path.join(packageDir, 'package.json'), 'utf-8'),
      );
      if (exports && typeof exports === 'object') {
        for (const [key, value] of Object.entries(exports)) {
          const star = key.indexOf('*');
          const captured =
            star === -1
              ? key === subpath
                ? ''
                : undefined
              : subpath.startsWith(key.slice(0, star)) &&
                  subpath.endsWith(key.slice(star + 1)) &&
                  subpath.length >= key.length - 1
                ? subpath.slice(star, subpath.length - (key.length - star - 1))
                : undefined;
          if (
            captured === undefined ||
            !value ||
            typeof value !== 'object' ||
            !('style' in value)
          ) {
            continue;
          }
          const target = exportsTarget(value);
          if (!target) continue;
          const file = path.join(packageDir, target.replace('*', captured));
          if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
        }
      }
      return undefined;
    } catch {
      // no package here: keep looking up the tree
    }
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

// Resolves a bare specifier from a file's directory, like a bundler would:
// first through a `style` export condition, then as a Node module, then by
// looking in the `node_modules` folders up the tree (CSS-only packages often
// have no `require` export condition).
function resolveBare(specifier: string, fromFile: string) {
  const styled = resolveStyleExport(specifier, fromFile);
  if (styled) return styled;
  try {
    return createRequire(fromFile).resolve(specifier);
  } catch {
    // fall through
  }
  let dir = path.dirname(fromFile);
  for (;;) {
    const candidate = path.join(dir, 'node_modules', specifier);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

function resolveImport(specifier: string, fromFile: string) {
  if (/^(https?:)?\/\/|^data:/.test(specifier)) return undefined;
  const relative = path.resolve(path.dirname(fromFile), specifier);
  if (/^\.{1,2}\//.test(specifier) || path.isAbsolute(specifier)) {
    return path.isAbsolute(specifier) ? specifier : relative;
  }
  return (
    resolveBare(specifier, fromFile) ??
    (fs.existsSync(relative) ? relative : undefined)
  );
}

/**
 * Whether any of the stylesheets, or a file they `@import` (recursively),
 * imports `tailwindcss`. Unresolvable imports are ignored.
 */
function chainImportsTailwind(files: string[]) {
  const visited = new Set<string>();
  const queue = [...files];
  while (queue.length) {
    const file = queue.pop()!;
    if (visited.has(file)) continue;
    visited.add(file);
    let css: string;
    try {
      css = fs.readFileSync(file, 'utf-8');
    } catch {
      continue;
    }
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of css.matchAll(IMPORT_RE)) {
      const specifier = (
        match[1] ??
        match[2] ??
        match[3] ??
        match[4] ??
        match[5] ??
        ''
      ).trim();
      if (!specifier) continue;
      if (isTailwindSpecifier(specifier)) return true;
      const resolved = resolveImport(specifier, file);
      if (resolved) queue.push(resolved);
    }
  }
  return false;
}

// The real folder of the package `name`, as Node finds it from `fromDir`.
function findPackageDir(name: string, fromDir: string) {
  let dir = fromDir;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return fs.realpathSync(candidate);
    }
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

// The folders of the packages that an add-on using Tailwind depends on, and
// that use Tailwind too, such as `@plone/quanta`: their classes must be
// generated as well. It follows the dependencies of these packages in turn.
// They are resolved from the add-on's real folder, so they are found wherever
// the package manager put them, in the workspace or in `node_modules`.
function tailwindDependencies(addonDir: string, seen: Set<string>) {
  const found: Array<string> = [];
  const visit = (dir: string, packageJson: PackageJson | undefined) => {
    const names = Object.keys({
      ...packageJson?.dependencies,
      ...packageJson?.peerDependencies,
    });
    for (const name of names) {
      const dependencyDir = findPackageDir(name, dir);
      if (!dependencyDir || seen.has(dependencyDir)) continue;
      const dependencyPackageJson = readPackageJson(
        path.join(dependencyDir, 'package.json'),
      );
      if (!usesTailwind(dependencyPackageJson)) continue;
      seen.add(dependencyDir);
      found.push(dependencyDir);
      visit(dependencyDir, dependencyPackageJson);
    }
  };
  visit(addonDir, readPackageJson(path.join(addonDir, 'package.json')));
  return found;
}

// The stylesheet of an add-on, by the path the registry resolved it to. An app
// may not be able to resolve the add-on by name, when it comes with one of the
// app's dependencies, and neither could the tools that read these files, such
// as the Tailwind plugin of ESLint.
function addonStyleSheet(
  addon: string,
  styleSheetPath: string,
  registry: AddonRegistry,
) {
  const addonInfo = getAddonInfo(addon, registry);
  const addonPath = addonInfo?.modulePath ?? addonInfo?.basePath;
  return addonPath
    ? path.join(addonPath, styleSheetPath)
    : `${addon}/${styleSheetPath}`;
}

function header(styleSheetPath: string) {
  return `/*
  Don't change this file manually.
  It is autogenerated by @plone/registry.
  Add a ./${styleSheetPath} in your add-on to load your add-on styles in the app.
  */

`;
}

// Tailwind scans code files only: scanning the whole package would also read
// README, CHANGELOG, news fragments, tests and stories, so editing a doc could
// add or remove utilities in the production CSS.
const SOURCE_EXTENSIONS = '{js,jsx,mjs,cjs,ts,tsx,html}';
const IGNORED_SOURCES = [
  '**/*.{test,spec,stories}.{js,jsx,ts,tsx}',
  '**/acceptance/**',
];

function buildSources(basePath: string) {
  // Globs always use forward slashes, also on Windows.
  const base = basePath.split(path.sep).join('/').replace(/\/+$/, '');
  let buf = `@source '${base}/**/*.${SOURCE_EXTENSIONS}';\n`;
  for (const pattern of IGNORED_SOURCES) {
    buf += `@source not '${base}/${pattern}';\n`;
  }
  return buf;
}

function buildLoaderCode(registry: AddonRegistry, styleSheetPath: string) {
  const addonsStylesInfo = registry.getAddonStyles(styleSheetPath);

  // Every `@import` comes before the first `@source`. CSS only allows
  // `@import` before any other statement, so an import after a `@source`
  // is invalid and dropped. Tailwind, when one of the files imports it,
  // inlines everything whatever the order, which hides that; without
  // Tailwind (an app without a Tailwind theme) the stylesheets would be lost.
  let imports = header(styleSheetPath);
  imports += `@import './tokens.css' layer(${TOKENS_LAYER});\n`;
  imports += `@import './content.css' layer(${CONTENT_LAYER});\n`;
  let sources = '';

  // Each folder is scanned once per loader.
  const seen = new Set<string>();

  addonsStylesInfo.forEach((addon) => {
    imports += `@import '${addonStyleSheet(addon, styleSheetPath, registry)}';\n`;

    // Creates the `@source` entries for each add-on that has tailwindcss as
    // a dependency or peer dependency, and for each of its dependencies that
    // uses Tailwind too.
    const addonInfo = getAddonInfo(addon, registry);
    if (hasTailwind(addon, registry)) {
      sources += buildSources(addonInfo!.basePath!);
      const addonDir = fs.realpathSync(path.dirname(addonInfo!.packageJson!));
      seen.add(addonDir);
      for (const dir of tailwindDependencies(addonDir, seen)) {
        sources += buildSources(dir);
      }
    }
  });

  // `@source` only means something to Tailwind. Without it in the chain of
  // this UI's stylesheets the file isn't compiled and passes through to the
  // production CSS, which would ship build-machine paths. So emit the
  // sources only when the chain reaches Tailwind.
  const stylesheets = addonsStylesInfo.flatMap((addon) => {
    const addonInfo = getAddonInfo(addon, registry);
    const root = addonInfo?.modulePath ?? addonInfo?.basePath;
    return root ? [path.join(root, styleSheetPath)] : [];
  });
  if (!sources || !chainImportsTailwind(stylesheets)) {
    return imports;
  }

  return imports + sources;
}

// Token and block content CSS are plain CSS by contract, so no `@source`
// entries are emitted, and the files don't declare a layer: the UI loaders
// assign it.
function buildSharedLoaderCode(
  registry: AddonRegistry,
  styleSheetPath: string,
) {
  const addonsStylesInfo = registry.getAddonStyles(styleSheetPath);

  let buf = header(styleSheetPath);
  addonsStylesInfo.forEach((addon) => {
    buf += `@import '${addonStyleSheet(addon, styleSheetPath, registry)}';\n`;
  });

  return buf;
}

function buildContentLoaderCode(registry: AddonRegistry) {
  return buildSharedLoaderCode(registry, CONTENT_STYLESHEET);
}

function buildTokensLoaderCode(registry: AddonRegistry) {
  return buildSharedLoaderCode(registry, TOKENS_STYLESHEET);
}

export function createAddonsStyleLoader(registry: AddonRegistry) {
  const ploneDir = path.join(registry.projectRootPath, '.plone');

  fs.writeFileSync(
    path.join(ploneDir, 'tokens.css'),
    buildTokensLoaderCode(registry),
  );
  fs.writeFileSync(
    path.join(ploneDir, 'content.css'),
    buildContentLoaderCode(registry),
  );
  fs.writeFileSync(
    path.join(ploneDir, 'publicui.css'),
    buildLoaderCode(registry, 'styles/publicui.css'),
  );
  fs.writeFileSync(
    path.join(ploneDir, 'cmsui.css'),
    buildLoaderCode(registry, 'styles/cmsui.css'),
  );
}

export { buildLoaderCode, buildContentLoaderCode, buildTokensLoaderCode };
