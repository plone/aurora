import fs from 'fs';
import path from 'path';
import { globSync as glob } from 'glob';
import type { AddonRegistry } from './addon-registry';

/**
 * Shadowing by file: the bundler finds the file of an import first, and this
 * module then says which file replaces it. It knows nothing about the bundler:
 * see `shadowingPlugin` in `vite-plugin.js` for Vite's adapter, and
 * `webpack-plugin.ts` for webpack's.
 */

const SHADOW_FILES =
  '**/*.{js,jsx,ts,tsx,mjs,cjs,json,less,svg,png,jpg,jpeg,gif,ico,webp,avif}';
const SCRIPT_EXTENSIONS = ['tsx', 'ts', 'jsx', 'js', 'mjs', 'cjs'];
const SCRIPT = new RegExp(`\\.(${SCRIPT_EXTENSIONS.join('|')})$`);
const VOLTO = '@plone/volto';
const COMPILED_FOLDER = /^(dist|build|lib|esm|cjs)\//;

export type UnusedShadowReason =
  'not-installed' | 'no-file' | 'compiled' | 'commonjs';

export type UnusedShadow = {
  /** The file in the add-on's `customizations` folder. */
  shadow: string;
  /** The package it is for, as named in the `customizations` folder. */
  package: string;
  reason: UnusedShadowReason;
};

type PackageJson = {
  name?: string;
  type?: string;
  main?: string | false;
  module?: string | false;
  exports?: unknown;
  customizationPaths?: string[];
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

/** A package that is installed at `dir`. */
type Installed = { name: string; dir: string; sources: string[] };

export type Library = { name: string; from: string };

export type ShadowingOptions = {
  /**
   * Whether the app is Volto, or a project that uses it. Then the project and
   * the add-ons in the `ADDONS` environment variable can have shadows too, and
   * a `customizations` folder without a `volto` folder is for Volto itself.
   */
  volto?: boolean;
};

export type Shadowing = {
  /** The packages with shadows, without the app itself (`@root`). */
  packages: string[];
  /**
   * The packages with shadows that aren't registered add-ons, and the folder
   * they are found from: the add-on, the app, or a dependency of the app.
   */
  libraries: Library[];
  /** The `customizations` folders of the add-ons. */
  folders: string[];
  /** The shadows without effect. */
  unused: UnusedShadow[];
  /**
   * Whether an import could lead to a shadowed file, judging by its text only.
   * It's cheap, and saves resolving the other imports.
   */
  mayBeShadowed: (source: string) => boolean;
  /**
   * The file to use instead of `file`, if any. When a shadow imports the file
   * it replaces, it gets the shadow of the add-on before it, or the original.
   */
  resolve: (file: string, importer?: string) => string | undefined;
  /** All the shadows of the file that `shadow` replaces, itself included. */
  getChain: (shadow: string) => string[];
};

function readPackageJson(dir: string): PackageJson | undefined {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'),
    ) as PackageJson;
  } catch {
    return undefined;
  }
}

function realPath(file: string) {
  try {
    return fs.realpathSync(file);
  } catch {
    return path.normalize(file);
  }
}

const isFile = (file: string) =>
  fs.statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;

const toPosix = (file: string) => file.split(path.sep).join('/');

const isInside = (file: string, dir: string) =>
  file.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);

/** The folder of an installed package, looked up as Node.js does. */
export function findPackage(name: string, from: string): string | undefined {
  let dir = from;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return realPath(candidate);
    }
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/** The file that the `import` condition of an `exports` field leads to. */
function getImportCondition(exports: unknown): string | undefined {
  if (typeof exports === 'string') return exports;
  if (!exports || typeof exports !== 'object') return undefined;
  const conditions = exports as Record<string, unknown>;
  for (const key of ['.', 'import', 'module', 'default']) {
    const target = getImportCondition(conditions[key]);
    if (target) return target;
  }
  return undefined;
}

/** A package can have `false` here, to say that it has no such entry. */
const asPath = (value: unknown) =>
  typeof value === 'string' ? value : undefined;

function getEntry(pkg: PackageJson) {
  return path.posix.normalize(
    getImportCondition(pkg.exports) ??
      asPath(pkg.module) ??
      asPath(pkg.main) ??
      'index.js',
  );
}

/** Whether a package is written, or compiled, as ES modules. */
export function isESModule(dir: string): boolean {
  const pkg = readPackageJson(dir);
  if (!pkg) return false;
  const entry = getEntry(pkg);
  if (/\.(mjs|mts|ts|tsx|jsx)$/.test(entry)) return true;
  if (/\.cjs$/.test(entry)) return false;
  if (pkg.type === 'module') return true;
  const file = path.join(dir, entry);
  // Without a type, the entry file tells.
  return (
    isFile(file) &&
    /^\s*(import\s*["'{*\w]|export\s*[{*\w])/m.test(
      fs.readFileSync(file, 'utf-8'),
    )
  );
}

/**
 * The folders that a path in `customizations` can be relative to, by
 * preference: the folder of the package's entry, its `src`, and its root.
 */
function getSources(dir: string, entry: unknown) {
  const entryDir = path.dirname(path.join(dir, asPath(entry) ?? 'index.js'));
  return [...new Set([entryDir, path.join(dir, 'src'), dir])];
}

/** The file that a path in `customizations` stands for, in a package. */
function findTarget(sources: string[], file: string) {
  const extension = file.match(SCRIPT)?.[1];
  const candidates = extension
    ? // The shadow of a script can be written in another flavor of it.
      [extension, ...SCRIPT_EXTENSIONS.filter((e) => e !== extension)].map(
        (e) => file.replace(SCRIPT, `.${e}`),
      )
    : [file];
  for (const source of sources) {
    for (const candidate of candidates) {
      const target = path.join(source, candidate);
      if (isFile(target)) return target;
    }
  }
  return undefined;
}

/** The last part of an import path, without the extension of a script. */
const getImportName = (source: string) =>
  path.posix.basename(source.replace(/[?#].*$/, '')).replace(SCRIPT, '');

/**
 * Whether a file in `customizations` is a helper of a shadow next to it, and
 * not a shadow itself.
 */
function isImportedByShadow(file: string, others: string[]) {
  const module = file.replace(SCRIPT, '');
  return others.some((other) => {
    if (other === file || !SCRIPT.test(other)) return false;
    const imports = fs
      .readFileSync(other, 'utf-8')
      .matchAll(/["'](\.{1,2}\/[^"'\n?]+)/g);
    return [...imports].some(
      ([, source]) =>
        path.resolve(path.dirname(other), source!).replace(SCRIPT, '') ===
        module,
    );
  });
}

/** The folders with shadows, in the order in which they are applied. */
function getCustomizers(registry: AddonRegistry, volto: boolean) {
  const addons = registry
    .getAddons()
    .flatMap((addon) => (addon ? [path.dirname(addon.packageJson)] : []));
  if (!volto) return addons;
  const fromEnvVar = (process.env.ADDONS ?? '')
    .split(';')
    .filter(Boolean)
    .map((name) =>
      path.join(registry.projectRootPath, 'packages', name.split(':')[0]!),
    )
    .filter((dir) => isFile(path.join(dir, 'package.json')));
  return [...addons, ...fromEnvVar, registry.projectRootPath];
}

/** Splits `@scope/name/path/to/file` in the package and the path in it. */
function splitPackage(file: string): [string, string] {
  const parts = file.split('/');
  const length = parts[0]!.startsWith('@') && parts[0] !== '@root' ? 2 : 1;
  const name = parts.slice(0, length).join('/');
  return [name === 'volto' ? VOLTO : name, parts.slice(length).join('/')];
}

export function createShadowing(
  registry: AddonRegistry,
  { volto = false }: ShadowingOptions = {},
): Shadowing {
  const root = realPath(registry.projectRootPath);
  const voltoDir = volto ? realPath(registry.voltoPath) : undefined;
  /** The name of the app. Volto can be the app itself. */
  const rootName = root === voltoDir ? VOLTO : '@root';
  /** For each package, its shadows by path in the package, in add-on order. */
  const wanted = new Map<string, Array<{ file: string; shadow: string }>>();
  const unused: UnusedShadow[] = [];
  const folders: string[] = [];

  const getInstalled = (name: string, dir: string): Installed => {
    if (name === '@root' || (volto && name === VOLTO))
      return { name, dir, sources: [path.join(dir, 'src')] };
    const registered = registry.packages[name];
    const isRegisteredCopy =
      registered && realPath(path.dirname(registered.packageJson)) === dir;
    const sources = getSources(dir, readPackageJson(dir)?.main);
    return {
      name,
      dir,
      sources: isRegisteredCopy
        ? [...new Set([realPath(registered.modulePath), ...sources])]
        : sources,
    };
  };

  const libraries = new Map<string, Library>();
  const findInstalled = (name: string, addonDir: string) => {
    if (name === '@root') return getInstalled(name, root);
    if (name === VOLTO && voltoDir) return getInstalled(name, voltoDir);
    const registered = registry.packages[name];
    if (registered) {
      return getInstalled(name, realPath(path.dirname(registered.packageJson)));
    }
    for (const from of [root, addonDir, ...registry.getDependencyPaths()]) {
      const dir = findPackage(name, from);
      if (!dir) continue;
      if (!libraries.has(name)) libraries.set(name, { name, from });
      return getInstalled(name, dir);
    }
    return undefined;
  };

  /**
   * The package and the path that a file in `customizations` is for. Without a
   * `volto` folder, what isn't for another package is for Volto.
   */
  const splitShadow = (
    file: string,
    folder: string,
    addonDir: string,
  ): [string, string] => {
    const [name, rest] = splitPackage(file);
    if (name === '@root') return [rootName, rest];
    if (
      !voltoDir ||
      name.startsWith('@') ||
      registry.packages[name] ||
      fs.existsSync(path.join(folder, 'volto'))
    ) {
      return [name, rest];
    }
    return findTarget([path.join(voltoDir, 'src')], file) ||
      !rest ||
      !findInstalled(name, addonDir)
      ? [VOLTO, file]
      : [name, rest];
  };

  for (const customizer of getCustomizers(registry, volto)) {
    const addonDir = realPath(customizer);
    const { customizationPaths = ['src/customizations', 'customizations'] } =
      readPackageJson(addonDir) ?? {};

    for (const customizationPath of customizationPaths) {
      const folder = path.join(addonDir, customizationPath);
      folders.push(folder);
      const shadows = glob(SHADOW_FILES, {
        cwd: folder,
        absolute: true,
        nodir: true,
        ignore: '**/node_modules/**',
      }).sort();

      for (const shadow of shadows) {
        const [name, file] = splitShadow(
          toPosix(path.relative(folder, shadow)),
          folder,
          addonDir,
        );
        if (!file) continue;
        const installed = findInstalled(name, addonDir);
        if (!installed) {
          // An add-on for both apps can bring shadows for Volto.
          if (name !== VOLTO) {
            unused.push({ shadow, package: name, reason: 'not-installed' });
          }
          continue;
        }

        const target = findTarget(installed.sources, file);
        const reason = getUnusedReason(installed, target, libraries.has(name));
        if (reason) {
          if (reason !== 'no-file' || !isImportedByShadow(shadow, shadows)) {
            unused.push({ shadow, package: name, reason });
          }
          continue;
        }
        if (!wanted.has(name)) wanted.set(name, []);
        wanted.get(name)!.push({ file, shadow: realPath(shadow) });
      }
    }
  }

  /** The installed package that a folder belongs to. */
  const owners = new Map<string, Installed | undefined>();
  const getOwner = (dir: string): Installed | undefined => {
    if (owners.has(dir)) return owners.get(dir);
    // A nested `package.json` that only sets the type has no name.
    const name = readPackageJson(dir)?.name;
    const parent = path.dirname(dir);
    const owner =
      dir === root
        ? getInstalled(rootName, dir)
        : name
          ? getInstalled(name, dir)
          : parent === dir
            ? undefined
            : getOwner(parent);
    owners.set(dir, owner);
    return owner;
  };

  /**
   * The shadows of each file of an installed package. A package can be
   * installed in several versions, and each one has its own files.
   */
  const chains = new Map<string, Map<string, string[]>>();
  const getChains = ({ name, dir, sources }: Installed) => {
    let result = chains.get(dir);
    if (!result) {
      result = new Map();
      for (const { file, shadow } of wanted.get(name) ?? []) {
        const target = findTarget(sources, file);
        if (!target) continue;
        const key = realPath(target);
        result.set(key, [...(result.get(key) ?? []), shadow]);
      }
      chains.set(dir, result);
    }
    return result;
  };

  const packages = [...wanted.keys()].filter((name) => name !== rootName);

  /** The last part of the imports that can lead to a shadowed file. */
  const names = new Set<string>();
  for (const { file } of [...wanted.values()].flat()) {
    const name = getImportName(file);
    names.add(name);
    if (name === 'index') {
      // `./components/Foo`, `.` and `..` lead to an index file too.
      names.add(path.posix.basename(path.posix.dirname(file)));
      names.add('.').add('..');
    }
  }

  return {
    packages,
    libraries: packages.flatMap((name) => libraries.get(name) ?? []),
    folders,
    unused,

    mayBeShadowed: (source) =>
      names.size > 0 &&
      (names.has(getImportName(source)) ||
        // The `imports` and `exports` fields can give a file another name.
        source.startsWith('#') ||
        packages.some(
          (name) => source === name || source.startsWith(`${name}/`),
        )),

    getChain(shadow) {
      const module = (file: string) => file.replace(SCRIPT, '');
      for (const shadows of wanted.values()) {
        const own = shadows.find((entry) => entry.shadow === shadow);
        if (!own) continue;
        return shadows
          .filter(({ file }) => module(file) === module(own.file))
          .map((entry) => entry.shadow);
      }
      return [];
    },

    resolve(file, importer) {
      if (wanted.size === 0) return undefined;
      const target = realPath(file);
      const owner = getOwner(path.dirname(target));
      const chain = owner && getChains(owner).get(target);
      if (!chain) return undefined;
      const from = importer && realPath(importer);
      // A file that imports itself, such as a route module in React Router,
      // means itself.
      if (from === target) return undefined;
      const position = from ? chain.indexOf(from) : -1;
      return position === -1 ? chain.at(-1) : chain[position - 1];
    },
  };
}

function getUnusedReason(
  { name, dir }: Installed,
  target: string | undefined,
  isLibrary: boolean,
): UnusedShadowReason | undefined {
  if (!target) return 'no-file';
  if (name === '@root' || name === VOLTO) return undefined;
  const entry = getEntry(readPackageJson(dir) ?? {});
  const compiledFolder = entry.match(COMPILED_FOLDER)?.[0];
  // The app uses the compiled files, so replacing the source has no effect.
  if (compiledFolder && !isInside(target, path.join(dir, compiledFolder))) {
    return 'compiled';
  }
  // The bundlers always process the add-ons, however they are written.
  return isLibrary && !isESModule(dir) ? 'commonjs' : undefined;
}

const REASONS: Record<UnusedShadowReason, (name: string) => string> = {
  'not-installed': (name) => `${name} isn't installed`,
  'no-file': (name) => `${name} has no such file`,
  compiled: (name) =>
    `${name} is compiled, and compiled packages can't be shadowed`,
  commonjs: (name) => `${name} is a CommonJS package, which can't be shadowed`,
};

/** One message about all the shadows without effect, or nothing. */
export function describeUnusedShadows(unused: UnusedShadow[], root: string) {
  if (unused.length === 0) return undefined;
  const lines = unused.map(
    ({ shadow, package: name, reason }) =>
      `  - ${toPosix(path.relative(root, shadow))}: ${REASONS[reason](name)}.`,
  );
  return [
    '[plone-registry] These files in `customizations` have no effect:',
    ...lines,
  ].join('\n');
}

/**
 * The packages that import one of `names`, directly or not. A server that
 * loads them with Node.js, without the bundler, would give them the original
 * files, so the bundler has to process them too. CommonJS packages are left
 * out by default: Vite can't process them in development, but webpack can.
 */
export function getDependents(
  names: string[],
  from: string[],
  { commonJS = false } = {},
): string[] {
  const dependents = new Set<string>();
  const visited = new Map<string, boolean>();

  const visit = (dir: string): boolean => {
    const known = visited.get(dir);
    if (known !== undefined) return known;
    visited.set(dir, false);
    const pkg = readPackageJson(dir);
    if (!pkg) return false;
    let isDependent = false;
    for (const name of Object.keys({
      ...pkg.dependencies,
      ...pkg.peerDependencies,
    })) {
      const dependency = findPackage(name, dir);
      if (!dependency) continue;
      if (visit(dependency)) {
        isDependent = true;
        if (commonJS || isESModule(dependency)) dependents.add(name);
      }
      if (names.includes(name)) isDependent = true;
    }
    visited.set(dir, isDependent);
    return isDependent;
  };

  from.forEach(visit);
  return [...dependents].filter((name) => !names.includes(name));
}

/**
 * The CommonJS dependencies of a package, by name. Vite has to convert them in
 * development when it doesn't optimize the package itself.
 */
export function getCommonJSDependencies(dir: string): string[] {
  return Object.keys(readPackageJson(dir)?.dependencies ?? {}).filter(
    (name) => {
      const dependency = findPackage(name, dir);
      if (!dependency) return false;
      const pkg = readPackageJson(dependency);
      return (
        /\.c?js$/.test(getEntry(pkg ?? {})) &&
        isFile(path.join(dependency, getEntry(pkg ?? {}))) &&
        !isESModule(dependency)
      );
    },
  );
}
