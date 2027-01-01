---
myst:
  html_meta:
    "description": "How to make a Plone Aurora release"
    "property=og:description": "How to make a Plone Aurora release"
    "property=og:title": "How to make a Plone Aurora release"
    "keywords": "Plone Aurora, Plone, frontend, release, release-it, towncrier, prereleaser, npm, GitHub"
---

(how-to-make-a-release)=

# How to make a Plone Aurora release

This page describes how maintainers release the Plone Aurora packages, including the `@plone/aurora` framework.
The app in {file}`apps/aurora`, `@plone/aurora-dev`, is only for developing Plone Aurora, and is never released.

The release process uses the following tools.

-   [`release-it`](https://www.npmjs.com/package/release-it) bumps the version, commits, tags, pushes, creates the GitHub release, and stages the package on npm.
-   [`towncrier`](https://towncrier.readthedocs.io/en/stable/) builds the change log of each package from its news fragments.
-   The `prereleaser` convenience script lists the packages that have pending changes, releases them in the correct order, and publishes the staged versions.


## Requirements

To make a release, you must fulfill the following requirements.

-   Have permission to push to the `main` branch of the [`plone/aurora`](https://github.com/plone/aurora) repository.
-   Have permission to publish in the [`@plone` organization on npm](https://www.npmjs.com/org/plone), be logged in to npm, and have two-factor authentication enabled in your npm account.
-   Have the [GitHub CLI](https://cli.github.com/) (`gh`) installed and logged in with an account that can create releases in the [Plone Aurora releases page](https://github.com/plone/aurora/releases).
-   Have [`uv`](https://docs.astral.sh/uv/) installed.

To request these permissions, on GitHub tag `@plone/release-team`, or in Discord post to the [`release-team` channel](https://discord.com/channels/786421998426521600/897549410521714760).


### Permission to push to the `main` branch

The release process commits the version bump and the change log, tags the release, and pushes directly to the `main` branch.
The `main` branch is protected, so you need permission to push to it.


### Permission to publish to the npm registry

The packages are published to the npm registry under the `@plone` organization.
Only the current owners of the organization can grant you permission to publish.

The release process uses npm's [staged publishing](https://docs.npmjs.com/staged-publishing/).
It uploads each version to npm without publishing it, which doesn't need two-factor authentication.
You then approve all the staged versions together, with two-factor authentication, and npm publishes them.

Neither the `@plone` organization nor its packages need any configuration for staged publishing.
You need to prepare only your own npm account, once.

1.  [Enable two-factor authentication](https://docs.npmjs.com/configuring-two-factor-authentication/) in your npm account.
    Without it, you can't approve a staged version.
2.  If your {file}`~/.npmrc` has an access token, replace it with a login.
    A release needs only the login.
    npm is [ending direct publishing with tokens that bypass two-factor authentication](https://github.blog/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/).
3.  Delete the tokens that you used only for releases, in the {guilabel}`Access Tokens` page of your npm account.

Log in at the start of each release, because the login expires after a few hours.

```shell
npm login
```

`npm login` replaces the token for the npm registry in {file}`~/.npmrc`.
If it expires during a release, log in again, and continue with `pnpm prereleaser --release` or `pnpm prereleaser --approve`.


### Log in with the GitHub CLI

`release-it` creates a GitHub release for each package release, and it needs a GitHub token to do so.
The `release` scripts of each package take this token from the GitHub CLI.
They run `release-it` as follows.

```shell
GITHUB_TOKEN=${GITHUB_TOKEN:-$(gh auth token)} release-it
```

Install the GitHub CLI, then log in once.

```shell
gh auth login
```

You can check your login with the following command.

```shell
gh auth status
```

You don't need to create a GitHub personal access token or export `GITHUB_TOKEN` in your shell.
If the variable `GITHUB_TOKEN` is set, the release scripts use it instead of the GitHub CLI token.

```{warning}
Don't export `GITHUB_TOKEN` in your shell profile.
The GitHub CLI and other tools that rely on it, such as AI assistant integrations, give priority to `GITHUB_TOKEN` over your `gh auth login` credentials.
If `gh auth status` shows `(GITHUB_TOKEN)` instead of `(keyring)`, find and remove the line that exports it in your shell startup files.
```


### Install `uv`

The release process calls `towncrier` through `uvx`, the command that comes with `uv`.
`uvx` runs Python applications without installing them in your system first, similar to `npx` for Node.js.

Install `uv` with the following command, or with any of the other methods described in the [`uv` installation documentation](https://docs.astral.sh/uv/getting-started/installation/).

```shell
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Make sure `uvx` is on your `$PATH`.

```shell
uvx --version
```


## Before you start

Make sure your local `main` branch is up to date, and install the dependencies from the root of the repository.

```shell
git switch main
git pull
pnpm install
```


## Release with the `prereleaser` script

The `prereleaser` script is the recommended way to make a release.
Run it from the root of the repository.

It looks for the news fragments of each package, in other words, the changes that haven't been released yet.
It then prints a release plan with the packages that need a release, in the order in which they must be released.


### Check the release plan

To see the release plan without releasing anything, run the following command.

```shell
pnpm prereleaser
```

The following is sample output.

```console
Release plan
============

Core packages (level 1)
 1. @plone/client (packages/client) - 2 news fragments
 2. @plone/registry (packages/registry) - 1 news fragment

Add-on packages (level 3)
 3. @plone/plate (packages/plate) - 3 news fragments
 4. @plone/cmsui (packages/cmsui) - 1 news fragment

Framework
 5. @plone/aurora (packages/aurora) - 1 news fragment
```

The packages are released in dependency order, so each package is released after the packages it depends on.

1.  `@plone/types`, and the icons: `@plone/icons`
2.  Core packages: `@plone/client`, `@plone/components`, `@plone/devtools`, `@plone/quanta`, and `@plone/registry`
3.  Utilities packages: `@plone/helpers` and `@plone/react-router`
4.  Add-on packages: `@plone/plate`, `@plone/blocks`, `@plone/layout`, `@plone/theming`, `@plone/agave`, `@plone/cmsui`, `@plone/publicui`, `@plone/contents`, and `@plone/controlpanels`
5.  The framework: `@plone/aurora`

`@plone/aurora` also publishes the pnpm catalog that projects load from it: the versions of {file}`catalog.json`, and the current versions of the `@plone/*` packages.
Release it after the other packages, so its catalog has their new versions.

This order is defined in `RELEASE_GROUPS` in {file}`packages/scripts/prereleaser.js`.
If you add a new releasable package, add it to the right group in that list.
The script refuses to run when `@plone/aurora` depends on a package of the repository that isn't in the list.


### Release the packages that depend on a new version

A package that isn't in the release plan keeps the dependencies of its last published version.
When one of them doesn't accept the version that the release publishes, a project gets two copies of that dependency.
Two copies of `@plone/registry` are two configuration registries, and the app breaks.

The packages declare their `@plone/*` dependencies with `workspace:^`, which pnpm publishes as a caret range, such as `^4.0.0-alpha.11`.
A caret range accepts the later prereleases and minor versions, so usually no other package needs a release.

Before it prints the plan, the `prereleaser` script reads the dependencies of the published version of each package that isn't in the plan from npm.
If one of them rejects the version that a package of the plan is about to publish, for example after a new major version, the script lists the package and stops.
Add a news fragment to it, or let the script write an `internal` one.

```shell
pnpm prereleaser --add-fragments
```


### Run the releases

To release the packages in the plan, run the following command.

```shell
pnpm prereleaser --release
```

The script asks you for each package in the plan, one at a time.

```console
Release @plone/client? [Y/n/q]
```

-   Press {kbd}`Enter` or {kbd}`Y` to release the package.
-   Press {kbd}`n` to skip the package and continue with the next one.
-   Press {kbd}`q` to stop the release sequence.

For each package that you release, the script runs `pnpm --filter <package> release`.
This starts `release-it` for that package, which does the following steps, asking for confirmation along the way.

1.  Asks you for the new version number.
2.  Builds the change log of the package with `towncrier`, and removes the released news fragments.
3.  Builds the package, for the packages that need a build step.
4.  Commits the changes, and tags the release.
5.  Pushes the commit and the tag to the `main` branch.
6.  Creates the GitHub release, with the change log of this version as release notes.

Before it commits, `release-it` stages the package on npm, so a problem with npm stops the release before anything is pushed.

A prerelease gets its identifier, such as `alpha`, as its npm distribution tag.
The prereleases of `@plone/aurora` and `@plone/client` get the `latest` tag instead.


### Publish the staged versions

A staged version isn't available on npm until you approve it.
npm validates each staged version first, which takes some minutes, and doesn't accept an approval before that.
After the last package, the script waits for the validation of all the staged versions.
It then lists them, and asks you whether to publish them.
Confirm, and enter your one-time password or authenticate in the browser.

pnpm publishes the versions in dependency order.
If one fails, pnpm skips the packages that depend on it.

The script then moves the `alpha` tag of `@plone/aurora` and `@plone/client` to the new version.
npm may ask you to authenticate again for each of them.

To publish the staged versions later, or to try again after a failure, run the following command.

```shell
pnpm prereleaser --approve
```

You can stop the script while it waits for the validation, and run this command later.

npm removes a staged version that doesn't pass the validation.
If another staged version depends on it, the script stops without publishing anything.

When you release a new package for the first time, npm publishes a placeholder version `0.0.0-stage` until you approve the staged version.

The Git tags and the GitHub releases already exist at this point, so don't leave versions staged for long.
The `prereleaser` script refuses to start another release if a version that it needs to check isn't on npm.


### If a release fails

If a release fails, the script stops.
The packages that were released before it are staged.

1.  Publish them with `pnpm prereleaser --approve`.
2.  Fix the problem, then run `pnpm prereleaser --release` again.

The packages that were already released no longer have news fragments, so they don't appear in the plan.

If the release failed after `release-it` staged the package, npm doesn't accept the same version again.
Reject the staged version before you repeat the release of that package.

```shell
pnpm stage list <package>
pnpm stage reject <stage-id>
```


### Packages outside the release plan

The `prereleaser` script also lists the packages that have news fragments, but aren't part of the release plan, under {guilabel}`Changed packages outside the planned release chain`.
The script doesn't release these packages.
Release them manually, as described in the next section.


## Release a single package manually

You can release any package without the `prereleaser` script.
Run the following commands from the root of the repository.

To release a package, use the `release` script.

```shell
pnpm --filter <package> release
```

This stages the package.
To publish it, approve the staged version.

```shell
pnpm prereleaser --approve
```

To preview a release without actually making one, use the `dry-release` script.

```shell
pnpm --filter <package> dry-release
```

To release an alpha version, use the `release-alpha` script.

```shell
pnpm --filter <package> release-alpha
```

To release an alpha version of the next major version, use the `release-major-alpha` script.

```shell
pnpm --filter <package> release-major-alpha
```

```{note}
The `@plone/aurora` framework only has the `release`, `release-alpha` and `dry-release` scripts.
```

For example, to make a dry run of the release of `@plone/client`, use the following command.

```shell
pnpm --filter @plone/client dry-release
```
