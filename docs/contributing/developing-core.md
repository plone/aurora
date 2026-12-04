---
myst:
  html_meta:
    "description": "Learn how to set up an environment to develop Plone Aurora core and the basics of the Plone Aurora monorepo."
    "property=og:description": "Learn how to set up an environment to develop Plone Aurora core and the basics of the Plone Aurora monorepo."
    "property=og:title": "Develop Plone Aurora core"
    "keywords": "pnpm, monorepo, develop, core, Plone Aurora, Plone, frontend, typescript"
---

# Develop Plone Aurora core

This chapter describes how to develop the latest version of Plone Aurora core and its libraries, packages, and apps as open source software contributions.

```{seealso}
To create a full Plone project with both frontend and backend, see {doc}`plone:install/create-project-cookieplone` instead.
```


(developing-core-monorepo-structure-label)=

## Monorepo structure

The Plone Aurora core repository has the shape of a monorepo, where "mono" means "single" and "repo" is short for "repository".
This means that several apps and libraries related to each other are stored in the same repository.
They are managed together but released individually.
This allows the code to be shared effectively, and unifies tracking of changes across all of the apps and libraries.

This monorepo uses pnpm as a package manager, extensively using its {term}`workspace` feature.
It's organized in two folders, depending on whether it's a library (package) or an app.
The workspaces are located in the `packages` or `apps` folder.


### Folder layout

Plone Aurora has the following folder structure.
The app `aurora` is the core app of Plone Aurora.

```text
/
├─ apps/
│  └─ aurora
├─ ...
├─ packages/
│  ├─ agave
│  ├─ blocks
│  ├─ client
│  ├─ cmasui
│  ├─ components
│  ├─ contents
│  ├─ helpers
│  ├─ layout
│  ├─ plate
│  ├─ publicui
│  ├─ react-router
│  ├─ registry
│  ├─ scripts
│  ├─ theming
│  ├─ tooling
│  ├─ tsconfig
│  └─ types
├─ ...
```


## Development prerequisites

To set up a Plone Aurora core development environment, your system must satisfy the following prerequisites.

```{include} ../_inc/_install-operating-system.md
```

-   {term}`nvm`
-   {term}`Node.js` LTS 24.x or 26.x
-   {term}`pnpm`
-   {term}`GNU make`
-   {term}`Docker`
-   {term}`Git`

```{note}
When developing Plone Aurora core, pnpm is required.
When developing a project using Plone, Yarn or other package managers may be used.
```


### nvm

```{include} ../_inc/_install-nvm.md
```


### Node.js

```{include} ../_inc/_install-nodejs.md
```


### pnpm

Corepack installs and activates the pnpm version pinned by the repository's `packageManager` field. Verify the active version.

```shell
pnpm --version
```

The output should match the `packageManager` version in the repository's root `package.json`.

```{seealso}
[pnpm installation](https://pnpm.io/installation).
```


### Make

```{include} ../_inc/_install-make.md
```


### Docker

```{include} ../_inc/_install-docker.md
```


### Git

```{include} ../_inc/_install-git.md
```


## Set up the environment

You need to perform the steps in this section only once to set up your environment.

Clone the Plone Aurora repo, and change your working directory to the cloned repository:

```shell
git clone https://github.com/plone/aurora.git
cd aurora
```

Install the frontend dependencies.

```shell
make install
```


(develop-volto-start-plone-label)=

## Start Plone

Every time you want to run Plone Aurora for core development, you will need to create two terminal sessions, one for the {ref}`backend <develop-volto-start-the-backend-label>` and one for the {ref}`frontend <develop-volto-start-the-frontend-label>`.
For both sessions, change your working directory to the root of your Plone Aurora clone.

To stop either the backend or frontend, use {kbd}`ctrl-c`.


(develop-volto-start-the-backend-label)=

### Start the backend

`````{versionadded} 18.0.0-alpha.42
Persist backend data across Docker sessions.

````{warning}
Do not use this method of persistence in a production environment.
It is intended only for development.

```{seealso}
{doc}`training:plone-deployment/index`
```
````
`````

In the first session, start the backend.
You can browse to the backend running at http://localhost:8080.

```shell
make backend-docker-start
```

When you run this command for the first time, it will download Docker images, configure the backend, create a Docker volume to persist the data named `volto-backend-data`, and start the backend.

Subsequently, when you run `make backend-docker-start`, it will only start the backend using the existing configuration and Docker image and volume.

````{note}
If you would like to start the backend with a clean data volume, you can run the following command.

```shell
docker volume rm volto-backend-data
```

Then run `make backend-docker-start` again to start the backend with a clean data volume.
````


(develop-volto-configure-backend-language-label)=

#### Configure backend language

If you use the Docker image [`plone-backend`](https://github.com/plone/container-backend), you can set its `SITE_DEFAULT_LANGUAGE` environment variable, overriding the default of `en`, when you start it.

This variable is applied only when the Plone site is created.
If you persist data through restarts, you only need to do this once.
Conversely, if you create a Plone site in the wrong language, you can delete the data volume, and recreate it with the correct language.

You can either pass an environment variable into the make command to start the backend, or export an environment variable in your shell session and start the backend.

```shell
# pass method
SITE_DEFAULT_LANGUAGE=pt-br make backend-docker-start

# export method
export SITE_DEFAULT_LANGUAGE=pt-br
make backend-docker-start
```


(develop-volto-start-the-frontend-label)=

## Start the frontend

In the second session, start the frontend, Plone Aurora.

```shell
pnpm start
```

Browse to the frontend running at http://localhost:3000.


(developing-core-run-commands-for-pnpm-workspaces-label)=

## Run commands for pnpm workspaces

As mentioned in {ref}`developing-core-monorepo-structure-label`, pnpm has the concept of {term}`workspace`.
Every package or app located in the `packages` or `apps` folders is declared as a pnpm workspace.

When developing Plone Aurora, you can run pnpm commands from either the repository root or inside the package's or app's workspace in `packages/<package_name>` or `apps/<app_name>`.

pnpm commands will apply in the context from which they are run.
That means when you run a pnpm command from the repository root, it will apply to all workspaces.
It also means when you run a pnpm command from inside a workspace, it will apply only to that workspace.

You can also use the pnpm `--filter` feature from the repository root to apply to only the specified workspaces, as shown in the following examples.

```shell
pnpm --filter @plone/aurora-dev start
```

The above command when run from the repository root will start Plone Aurora.

```shell
pnpm --filter @plone/registry build
```

The above command when run from the repository root will build the Plone Aurora registry.

```{seealso}
For more information about pnpm workspaces, read the [documentation of pnpm workspaces](https://pnpm.io/workspaces).
```


## Developing Plone Aurora

The Plone Aurora app code is located in the `apps/aurora` folder.


You can also run commands for a specific workspace using the `--filter` feature as shown in the previous section, {ref}`developing-core-run-commands-for-pnpm-workspaces-label`.


## Develop other libraries in a workspace

If a package is a dependency of another package in the monorepo, and it's declared as a workspace, declare it in the {file}`package.json` with the `workspace:^` protocol:

```json
"dependencies": {
  "@plone/types": "workspace:^"
}
```

When pnpm publishes the package, it replaces `workspace:^` with a caret range of the current version, such as `^3.0.0-alpha.13`.
A package that isn't released again then still accepts the later versions of its dependencies, and a project installs a single copy of each.
With `workspace:*`, pnpm writes the exact version instead, and a project that installs a newer release of the dependency gets two copies of it.
Two copies of `@plone/registry` mean two configuration registries, and the app breaks.
`pnpm check:workspace-ranges` fails on a published package that uses `workspace:*` for a dependency.

```{seealso}
[Documentation of pnpm workspaces](https://pnpm.io/workspaces).
```


## TypeScript

By default, the use of TypeScript is required in Plone frontend libraries, including Plone Aurora.

```{seealso}
{ref}`typescript-policy-in-core-label`.
```

## Core libraries

The monorepository consists of several core libraries.

### Registry

`@plone/registry` provides support for building an add-on registry and infrastructure for JavaScript and TypeScript-based apps.
Used by Plone Aurora, you can also use it in other JavaScript frameworks and environments to help create an add-on driven extensiblility story.

### Scripts

`@plone/scripts` is the placeholder of tools used by Plone Aurora and its add-ons, such as the `i18n` internationalization scripts.

### Types

`@plone/types` is the package that contains the TypeScript types in used in Plone.

