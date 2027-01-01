import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { stdin as input, stdout as output } from 'node:process';
import { globSync as glob } from 'glob';
import semver from 'semver';

const NEWS_GLOB = '**/news/*.{breaking,feature,bugfix,documentation,internal}';
const IGNORE_GLOBS = ['**/node_modules/**', '_build/**', 'docs/**'];

// npm validates a staged version for some minutes before it accepts its
// approval.
const VALIDATION_POLL_MS = 10 * 1000;
const VALIDATION_TIMEOUT_MS = 20 * 60 * 1000;

const RELEASE_GROUPS = [
  {
    label: '@plone/types',
    packages: ['@plone/types'],
  },
  {
    label: 'Icons (level 0)',
    packages: ['@plone/icons'],
  },
  {
    label: 'Core packages (level 1)',
    packages: [
      '@plone/client',
      '@plone/components',
      '@plone/devtools',
      '@plone/quanta',
      '@plone/registry',
    ],
  },
  {
    label: 'Utilities packages (level 2)',
    packages: ['@plone/helpers', '@plone/react-router'],
  },
  {
    label: 'Add-on packages (level 3)',
    packages: [
      '@plone/plate',
      '@plone/blocks',
      '@plone/layout',
      '@plone/theming',
      '@plone/agave',
      '@plone/skin-tuner',
      '@plone/cmsui',
      '@plone/publicui',
      '@plone/contents',
      '@plone/controlpanels',
    ],
  },
  {
    label: 'Framework',
    packages: ['@plone/aurora'],
  },
];

function readPackageJson(filename) {
  return JSON.parse(readFileSync(filename, 'utf8'));
}

function getPackageMetadata() {
  const packageFiles = [
    ...glob('packages/*/package.json'),
    ...glob('apps/*/package.json'),
  ];

  return packageFiles.reduce(
    (metadata, filename) => {
      const packageJson = readPackageJson(filename);
      const packageDir = path.dirname(filename);

      metadata.byDir.set(packageDir, {
        dir: packageDir,
        name: packageJson.name,
        version: packageJson.version,
        hasReleaseScript: Boolean(packageJson.scripts?.release),
        dependencies: Object.keys(packageJson.dependencies ?? {}),
      });
      metadata.byName.set(packageJson.name, packageDir);

      return metadata;
    },
    {
      byDir: new Map(),
      byName: new Map(),
    },
  );
}

function collectNewsFragments(packageMetadata) {
  const fragmentsByPackage = new Map();

  glob(NEWS_GLOB, { ignore: IGNORE_GLOBS }).forEach((filename) => {
    const packageDir = filename.split('/').slice(0, 2).join('/');
    const metadata = packageMetadata.byDir.get(packageDir);

    if (!metadata) {
      return;
    }

    const packageInfo = fragmentsByPackage.get(metadata.name) ?? {
      ...metadata,
      fragments: [],
    };

    packageInfo.fragments.push(filename);
    fragmentsByPackage.set(metadata.name, packageInfo);
  });

  return fragmentsByPackage;
}

function getPlannedReleases(fragmentsByPackage) {
  const planned = [];

  RELEASE_GROUPS.forEach((group) => {
    const packages = group.packages
      .map((packageName) => fragmentsByPackage.get(packageName))
      .filter(Boolean);

    if (packages.length > 0) {
      planned.push({
        label: group.label,
        packages,
      });
    }
  });

  return planned;
}

function getUnplannedReleases(fragmentsByPackage) {
  const plannedPackageNames = new Set(
    RELEASE_GROUPS.flatMap((group) => group.packages),
  );

  return [...fragmentsByPackage.values()]
    .filter((pkg) => !plannedPackageNames.has(pkg.name))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function printPackageLine(pkg, index) {
  const prefix = index == null ? '-' : `${String(index).padStart(2, ' ')}.`;
  const fragmentLabel =
    pkg.fragments.length === 1
      ? '1 news fragment'
      : `${pkg.fragments.length} news fragments`;
  const releaseLabel = pkg.hasReleaseScript ? '' : ' - no release script';

  console.log(
    `${prefix} ${pkg.name} (${pkg.dir}) - ${fragmentLabel}${releaseLabel}`,
  );
}

function printSummary(plannedReleases, unplannedReleases) {
  if (plannedReleases.length === 0 && unplannedReleases.length === 0) {
    console.log('No releasable news fragments found.');
    return;
  }

  console.log('Release plan');
  console.log('============');

  let releaseIndex = 1;

  plannedReleases.forEach((group) => {
    console.log(`\n${group.label}`);
    group.packages.forEach((pkg) => {
      printPackageLine(pkg, releaseIndex);
      releaseIndex += 1;
    });
  });

  if (unplannedReleases.length > 0) {
    console.log('\nChanged packages outside the planned release chain');
    unplannedReleases.forEach((pkg) => {
      printPackageLine(pkg);
    });
  }
}

function runRelease(packageName) {
  const result = spawnSync('pnpm', ['--filter', packageName, 'release'], {
    stdio: 'inherit',
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `Release failed for ${packageName} with exit code ${result.status}. The packages released before it are staged: publish them with \`pnpm prereleaser --approve\`.`,
    );
  }
}

async function promptAndRelease(plannedReleases) {
  const packages = plannedReleases.flatMap((group) => group.packages);

  if (packages.length === 0) {
    console.log('\nNothing to release.');
    return;
  }

  const rl = readline.createInterface({ input, output });

  try {
    for (const pkg of packages) {
      const answer = await rl.question(`\nRelease ${pkg.name}? [Y/n/q] `);
      const normalized = answer.trim().toLowerCase();

      if (normalized === 'q') {
        console.log('Release sequence aborted.');
        return;
      }

      if (normalized === 'n') {
        console.log(`Skipped ${pkg.name}.`);
        continue;
      }

      runRelease(pkg.name);
    }
  } finally {
    rl.close();
  }
}

// The staged versions of the packages of the repository, at their current
// version. Reading them needs an npm login.
function getStagedVersions(packageMetadata) {
  const result = spawnSync('pnpm', ['stage', 'list', '--json'], {
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `Could not list the staged versions. Log in with \`npm login\`, then run \`pnpm prereleaser --approve\`.\n${(result.stderr || result.stdout).trim()}`,
    );
  }

  return JSON.parse(result.stdout.trim() || '[]').filter((item) => {
    const dir = packageMetadata.byName.get(item.packageName);
    return dir && packageMetadata.byDir.get(dir).version === item.version;
  });
}

// Waits until npm has validated all the staged versions, and returns them. An
// approval before that fails, and only after the two-factor challenge.
// `validating` is the only status that means "not yet": the registry can add
// others, and it decides on them when it gets the approval.
async function waitForValidation(packageMetadata) {
  const deadline = Date.now() + VALIDATION_TIMEOUT_MS;
  let lastPending;

  for (;;) {
    const staged = getStagedVersions(packageMetadata);
    const validating = staged.filter((item) => item.status === 'validating');
    if (validating.length === 0) return staged;

    const pending = validating.map((item) => item.packageName).join(', ');
    if (Date.now() >= deadline) {
      throw new Error(
        `npm is still validating ${pending}. Run \`pnpm prereleaser --approve\` later.`,
      );
    }
    if (pending !== lastPending) {
      console.log(
        `\nWaiting for npm to validate ${validating.length} of ${staged.length} staged versions: ${pending}`,
      );
      lastPending = pending;
    }
    await sleep(VALIDATION_POLL_MS);
  }
}

// npm removes a staged version that doesn't pass the validation. The packages
// that depend on it must not be published then, or nobody can install them.
function validateStagedDependencies(staged, packageMetadata) {
  const stagedNames = new Set(staged.map((item) => item.packageName));
  const dependencies = new Set(
    staged
      .flatMap(
        (item) =>
          packageMetadata.byDir.get(
            packageMetadata.byName.get(item.packageName),
          ).dependencies,
      )
      .filter(
        (name) => packageMetadata.byName.has(name) && !stagedNames.has(name),
      ),
  );
  const missing = [...dependencies]
    .map((name) => ({
      name,
      version: packageMetadata.byDir.get(packageMetadata.byName.get(name))
        .version,
    }))
    .filter(({ name, version }) => !getPublishedDependencies(name, version))
    .map(({ name, version }) => `${name}@${version}`);

  if (missing.length > 0) {
    throw new Error(
      `Nothing published. The staged versions depend on versions that are neither staged nor on npm: ${missing.join(', ')}. npm removes a staged version that fails its validation: check the package on npmjs.com.`,
    );
  }
}

// Publishes the staged versions. pnpm approves them in dependency order with
// a single two-factor challenge, and skips a package when the approval of one
// of its dependencies fails.
async function approveStagedVersions(packageMetadata) {
  const staged = await waitForValidation(packageMetadata);

  if (staged.length === 0) {
    console.log('\nNo staged versions to approve.');
    return;
  }

  validateStagedDependencies(staged, packageMetadata);

  console.log('\nStaged versions');
  console.log('===============\n');
  staged.forEach((item) => {
    console.log(
      `- ${item.packageName}@${item.version} (${item.tag}), staged by ${item.actor}`,
    );
  });

  const rl = readline.createInterface({ input, output });
  let answer;
  try {
    answer = await rl.question('\nPublish all of them to npm? [Y/n] ');
  } finally {
    rl.close();
  }
  if (!['', 'y', 'yes'].includes(answer.trim().toLowerCase())) {
    console.log(
      'Nothing published. Run `pnpm prereleaser --approve` to publish them later.',
    );
    return;
  }

  const approval = spawnSync(
    'pnpm',
    ['stage', 'approve', ...staged.map((item) => item.id)],
    { stdio: 'inherit' },
  );
  if (approval.error) throw approval.error;

  const pending = new Set(
    approval.status === 0
      ? []
      : getStagedVersions(packageMetadata).map((item) => item.id),
  );
  const failedTags = updatePrereleaseTags(
    staged.filter((item) => !pending.has(item.id)),
  );

  const problems = [];
  if (approval.status !== 0) {
    problems.push(
      'Not every staged version was published. Check the messages above, then run `pnpm prereleaser --approve` again.',
    );
  }
  if (failedTags.length > 0) {
    problems.push(
      `Some distribution tags were not updated. Run:\n${failedTags.join('\n')}`,
    );
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));
}

// A prerelease staged as `latest` doesn't move the tag of its prerelease
// identifier, such as `alpha`, which would keep pointing to an older version.
// Returns the commands that failed.
function updatePrereleaseTags(items) {
  const failed = [];
  for (const { packageName, version, tag } of items) {
    const identifier = semver.prerelease(version)?.[0];
    if (tag !== 'latest' || typeof identifier !== 'string') continue;
    const args = ['dist-tag', 'add', `${packageName}@${version}`, identifier];
    const result = spawnSync('pnpm', args, { stdio: 'inherit' });
    if (result.status !== 0) failed.push(`pnpm ${args.join(' ')}`);
  }
  return failed;
}

function validateReleasePlan(packageMetadata) {
  const missing = [];
  const withoutReleaseScript = [];

  RELEASE_GROUPS.forEach((group) => {
    group.packages.forEach((packageName) => {
      const packageDir = packageMetadata.byName.get(packageName);

      if (!packageDir) {
        missing.push(packageName);
        return;
      }

      const metadata = packageMetadata.byDir.get(packageDir);

      if (!metadata?.hasReleaseScript) {
        withoutReleaseScript.push(packageName);
      }
    });
  });

  if (missing.length > 0) {
    throw new Error(
      `Release plan references unknown packages: ${missing.join(', ')}`,
    );
  }

  // A package that `@plone/aurora` depends on must be released before it, or
  // `@plone/aurora` can't be installed.
  const planned = new Set(RELEASE_GROUPS.flatMap((group) => group.packages));
  const auroraDir = packageMetadata.byName.get('@plone/aurora');
  const unplannedDependencies = packageMetadata.byDir
    .get(auroraDir)
    .dependencies.filter(
      (name) => packageMetadata.byName.has(name) && !planned.has(name),
    );

  if (unplannedDependencies.length > 0) {
    throw new Error(
      `@plone/aurora depends on packages that are not in the release plan: ${unplannedDependencies.join(', ')}`,
    );
  }

  if (withoutReleaseScript.length > 0) {
    throw new Error(
      `Release plan references packages without a release script: ${withoutReleaseScript.join(', ')}`,
    );
  }
}

// The version that the release of a package publishes. The packages publish
// prereleases (`release-alpha`), where release-it bumps the prerelease number;
// for a final version, the news fragments give the smallest possible bump.
function getNextVersion(pkg) {
  if (semver.prerelease(pkg.version)) {
    return semver.inc(pkg.version, 'prerelease');
  }
  const types = new Set(pkg.fragments.map((file) => path.extname(file)));
  if (types.has('.breaking')) return semver.inc(pkg.version, 'major');
  if (types.has('.feature')) return semver.inc(pkg.version, 'minor');
  return semver.inc(pkg.version, 'patch');
}

// The `@plone/*` dependencies of the version of a package on npm, or null if
// that version isn't published.
function getPublishedDependencies(name, version) {
  const result = spawnSync(
    'npm',
    [
      'view',
      `${name}@${version}`,
      'dependencies',
      'peerDependencies',
      '--json',
    ],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) {
    if (/E404/.test(result.stderr)) return null;
    throw new Error(
      `Could not read ${name}@${version} from npm: ${result.stderr.trim()}`,
    );
  }
  const data = result.stdout.trim() ? JSON.parse(result.stdout) : {};
  return { ...(data.peerDependencies ?? {}), ...(data.dependencies ?? {}) };
}

// A package that this release leaves out keeps the dependency ranges of its
// published version. When one of them doesn't accept the version that a
// dependency is about to publish, a project gets two copies of that
// dependency, such as two configuration registries of @plone/registry, and
// the app breaks. Such a package has to be released too, with a news
// fragment. Adding it to the release can leave out another one, so repeat
// until nothing changes.
function findStaleDependents(packageMetadata, fragmentsByPackage) {
  const releasable = RELEASE_GROUPS.flatMap((group) => group.packages);
  const published = new Map();
  const stale = new Map();
  const unpublished = new Set();

  let changed = true;
  while (changed) {
    changed = false;
    const releasing = new Map(
      releasable
        .filter((name) => fragmentsByPackage.has(name) || stale.has(name))
        .map((name) => {
          const pkg = fragmentsByPackage.get(name) ?? {
            ...packageMetadata.byDir.get(packageMetadata.byName.get(name)),
            fragments: [],
          };
          return [name, getNextVersion(pkg)];
        }),
    );

    for (const name of releasable) {
      if (releasing.has(name)) continue;
      const { version } = packageMetadata.byDir.get(
        packageMetadata.byName.get(name),
      );
      if (!published.has(name)) {
        published.set(name, getPublishedDependencies(name, version));
        if (!published.get(name)) unpublished.add(`${name}@${version}`);
      }
      const dependencies = published.get(name) ?? {};
      const reasons = Object.entries(dependencies)
        .filter(([dependency]) => releasing.has(dependency))
        .filter(
          ([dependency, range]) =>
            !semver.satisfies(releasing.get(dependency), range, {
              includePrerelease: true,
            }),
        )
        .map(
          ([dependency, range]) =>
            `${dependency} ${releasing.get(dependency)} is outside "${range}"`,
        );
      if (reasons.length > 0) {
        stale.set(name, { version, reasons });
        changed = true;
      }
    }
  }

  return { stale, unpublished };
}

function addDependencyFragments(stale, packageMetadata) {
  for (const [name, { reasons }] of stale) {
    const dir = packageMetadata.byName.get(name);
    const file = path.join(dir, 'news', '+dependencies.internal');
    writeFileSync(
      file,
      `Released with the new versions of its \`@plone/*\` dependencies, which the previous release doesn't accept: ${reasons.join('; ')}.\n`,
    );
    console.log(`Wrote ${file}`);
  }
}

async function main() {
  const shouldRelease = process.argv.includes('--release');
  const shouldApprove = process.argv.includes('--approve');
  const shouldAddFragments = process.argv.includes('--add-fragments');
  const packageMetadata = getPackageMetadata();

  validateReleasePlan(packageMetadata);

  if (shouldApprove) {
    await approveStagedVersions(packageMetadata);
    return;
  }

  let fragmentsByPackage = collectNewsFragments(packageMetadata);
  const { stale, unpublished } = findStaleDependents(
    packageMetadata,
    fragmentsByPackage,
  );
  // Without the published version there are no dependency ranges to check, so
  // a stale dependent would go unnoticed.
  if (unpublished.size > 0) {
    const message = `These versions are not on npm, probably because they are staged and wait for approval: ${[...unpublished].join(', ')}. Publish them with \`pnpm prereleaser --approve\`.`;
    if (shouldRelease) throw new Error(message);
    console.warn(`${message}\n`);
  }
  if (stale.size > 0) {
    console.log(
      'These packages must be released too: the dependency ranges of their published version reject a version that this release publishes.',
    );
    for (const [name, { version, reasons }] of stale) {
      console.log(`- ${name}@${version}: ${reasons.join('; ')}`);
    }
    if (!shouldAddFragments) {
      throw new Error(
        'Add a news fragment to each of them, or run the prereleaser with --add-fragments to write one.',
      );
    }
    addDependencyFragments(stale, packageMetadata);
    fragmentsByPackage = collectNewsFragments(packageMetadata);
    console.log('');
  }
  const plannedReleases = getPlannedReleases(fragmentsByPackage);
  const unplannedReleases = getUnplannedReleases(fragmentsByPackage);

  printSummary(plannedReleases, unplannedReleases);

  if (shouldRelease) {
    await promptAndRelease(plannedReleases);
    // `promptAndRelease` changed the versions, so read them again.
    await approveStagedVersions(getPackageMetadata());
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
