import fs from 'fs';
import path from 'path';
import type { Compiler, ResolvePluginInstance } from 'webpack';
import type { AddonRegistry } from './addon-registry';
import {
  createShadowing,
  describeUnusedShadows,
  getDependents,
  type Shadowing,
} from './shadowing';

/** The imports that lead to Volto's own files, without the shadows. */
const ORIGINAL = /^@plone\/volto-original(\/|$)/;

type PackageJson = {
  name?: string;
  main?: unknown;
  module?: unknown;
  exports?: unknown;
};

/** The parts of a request in webpack's resolver that are used here. */
type ResolveRequest = {
  path: string | false;
  request?: string;
  query?: string;
  fragment?: string;
  context?: { issuer?: string };
  /** The `package.json` that the file belongs to, and its folder. */
  descriptionFileData?: PackageJson;
  descriptionFileRoot?: string;
  /** Set here, and kept by the resolver until the request is resolved. */
  ploneKeepsFile?: boolean;
};

/** The warnings already given: Volto creates the plugin once per bundle. */
const givenWarnings = new Set<string>();

/** In a request, `#` starts a fragment, unless it follows a null character. */
const escapeFragment = (file: string) => file.replace(/#/g, '\0#');

/**
 * Many libraries have two builds: Volto's server uses the `main` one, and the
 * browser the `module` one. A shadow replaces a file of one of them, so it
 * would only apply on one side. This finds the file that the browser uses, when
 * `file` is the entry of the other build.
 */
function getModuleEntry(file: string, request: ResolveRequest) {
  const { descriptionFileData: pkg, descriptionFileRoot: dir } = request;
  // With `exports`, both sides already use the same file.
  if (!pkg || !dir || pkg.exports || typeof pkg.module !== 'string')
    return file;
  const root = fs.realpathSync(dir);
  const main = path.join(
    root,
    typeof pkg.main === 'string' ? pkg.main : 'index.js',
  );
  const isMain = [main, `${main}.js`, path.join(main, 'index.js')].includes(
    file,
  );
  const entry = path.join(root, pkg.module);
  return isMain && fs.existsSync(entry) ? entry : file;
}

function createResolverPlugin(
  shadowing: Shadowing,
  serverPackages: string[],
): ResolvePluginInstance {
  return {
    apply(resolver) {
      const target = resolver.ensureHook('resolve');

      resolver
        .getHook('resolve')
        .tapAsync(
          { name: 'ShadowingPlugin', stage: -100 },
          (webpackRequest, _context, callback) => {
            const request = webpackRequest as ResolveRequest;
            if (ORIGINAL.test(request.request ?? '')) {
              request.ploneKeepsFile = true;
            }
            callback();
          },
        );

      resolver
        .getHook('resolved')
        .tapAsync(
          { name: 'ShadowingPlugin', stage: -100 },
          (webpackRequest, context, callback) => {
            const request = webpackRequest as ResolveRequest;
            if (!request.path || request.ploneKeepsFile) return callback();
            const file = serverPackages.includes(
              request.descriptionFileData?.name ?? '',
            )
              ? getModuleEntry(request.path, request)
              : request.path;
            const replacement =
              shadowing.resolve(file, request.context?.issuer || undefined) ??
              file;
            if (replacement === request.path) return callback();
            // Resolve it from the start, to get the `package.json` that the
            // file belongs to: it says how webpack has to process the file.
            const next = {
              ...request,
              path: path.dirname(replacement),
              request:
                escapeFragment(replacement) +
                (request.query ?? '') +
                (request.fragment ?? ''),
              query: undefined,
              fragment: undefined,
              ploneKeepsFile: true,
            };
            resolver.doResolve(
              target,
              next as Parameters<typeof resolver.doResolve>[1],
              `replaced by ${replacement}`,
              context,
              callback,
            );
          },
        );
    },
  };
}

/**
 * Applies the shadows in the `customizations` folders of the add-ons and the
 * project, in Volto. Webpack resolves each import first, and the file that it
 * finds decides whether a shadow replaces it, so the way the import is written
 * doesn't matter.
 *
 * Webpack reads the shadows when it starts: after adding or removing one, it
 * has to be restarted.
 */
export class ShadowingPlugin {
  /**
   * The packages that the server has to bundle, because they are shadowed or
   * import a shadowed one. Node.js would load the original otherwise.
   */
  readonly serverPackages: string[];
  /** The folders with shadows, which have to be compiled as the add-ons. */
  readonly folders: string[];
  private readonly shadowing: Shadowing;
  private readonly warning: string | undefined;

  constructor({ registry }: { registry: AddonRegistry }) {
    const root = registry.projectRootPath;
    this.shadowing = createShadowing(registry, { volto: true });
    const names = this.shadowing.libraries.map(({ name }) => name);
    this.serverPackages = names.length
      ? [
          ...names,
          ...getDependents(names, [root, ...registry.getDependencyPaths()], {
            commonJS: true,
          }),
        ]
      : [];
    this.folders = this.shadowing.folders
      .filter((folder) => fs.existsSync(folder))
      .map((folder) => fs.realpathSync(folder));
    this.warning = describeUnusedShadows(this.shadowing.unused, root);
  }

  apply(compiler: Compiler) {
    const { resolve } = compiler.options;
    resolve.plugins = [
      ...(resolve.plugins ?? []),
      createResolverPlugin(
        this.shadowing,
        [compiler.options.target].flat().some((name) => /^node/.test(`${name}`))
          ? this.serverPackages
          : [],
      ),
    ];
    // A shadow that imports the file it replaces gets another file than the
    // rest of the app, so the importer has to be part of the cache's key.
    resolve.cacheWithContext = true;

    // Not one of webpack's own warnings: they make a build fail in CI.
    if (this.warning && !givenWarnings.has(this.warning)) {
      givenWarnings.add(this.warning);
      // eslint-disable-next-line no-console
      console.warn(this.warning);
    }
  }
}
