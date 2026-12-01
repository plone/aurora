import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import type { AddonRegistry } from './addon-registry';

// Block content styles shared by the Public UI and the CMSUI. Every add-on's
// `styles/content.css` is aggregated into `.plone/content.css`, which both
// UI loaders import first, inside the `plone-content` cascade layer.
export const CONTENT_STYLESHEET = 'styles/content.css';
export const CONTENT_LAYER = 'plone-content';

function getAddonInfo(addon: string, registry: AddonRegistry) {
  return registry.getAddons().find((a) => a.name === addon);
}

function hasTailwind(addon: string, registry: AddonRegistry) {
  const addonInfo = getAddonInfo(addon, registry);
  if (addonInfo && addonInfo.packageJson) {
    const packageJson = JSON.parse(
      fs.readFileSync(addonInfo.packageJson, 'utf-8'),
    );
    return Boolean(
      packageJson.dependencies?.['tailwindcss'] ||
      packageJson.peerDependencies?.['tailwindcss'],
    );
  }
  return false;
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
  imports += `@import './content.css' layer(${CONTENT_LAYER});\n`;
  let sources = '';

  addonsStylesInfo.forEach((addon) => {
    imports += `@import '${addon}/${styleSheetPath}';\n`;

    // Creates the `@source` entries for each addon that has tailwindcss as
    // a dependency or peer dependency
    const addonInfo = getAddonInfo(addon, registry);
    if (hasTailwind(addon, registry)) {
      sources += buildSources(addonInfo!.basePath!);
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

// Block content CSS is plain CSS by contract, so no `@source` entries are
// emitted, and the files don't declare a layer: the UI loaders assign it.
function buildContentLoaderCode(registry: AddonRegistry) {
  const addonsStylesInfo = registry.getAddonStyles(CONTENT_STYLESHEET);

  let buf = header(CONTENT_STYLESHEET);
  addonsStylesInfo.forEach((addon) => {
    buf += `@import '${addon}/${CONTENT_STYLESHEET}';\n`;
  });

  return buf;
}

export function createAddonsStyleLoader(registry: AddonRegistry) {
  const ploneDir = path.join(registry.projectRootPath, '.plone');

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

export { buildLoaderCode, buildContentLoaderCode };
