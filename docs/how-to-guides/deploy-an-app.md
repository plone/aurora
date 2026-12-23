---
myst:
  html_meta:
    "description": "How to build a Plone Aurora app for production, run it as a Node.js server or a container, and deploy it to platforms such as Vercel"
    "property=og:description": "How to build a Plone Aurora app for production, run it as a Node.js server or a container, and deploy it to platforms such as Vercel"
    "property=og:title": "Deploy a Plone Aurora app"
    "keywords": "Plone Aurora, deployment, production, React Router, Node.js, Docker, Vercel, serverless, environment variables"
---

# Deploy a Plone Aurora app

This guide explains how to build a Plone Aurora app for production and run it.
It applies to an app that depends on `@plone/aurora`, such as the frontend that {term}`Cookieplone` generates.

A Plone Aurora app is a standard React Router app with server-side rendering.
It builds with `react-router build`, and runs on a Node.js server.

## Build the app

From the app's folder, install the dependencies and build it.

```shell
pnpm install --frozen-lockfile
pnpm build
```

`pnpm build` runs `react-router build`, which writes two folders:

{file}`build/client`
:   The browser assets: the JavaScript and CSS bundles, the files of {file}`public`, and the translations of the add-ons in {file}`build/client/locales`, which the browser loads.

{file}`build/server`
:   The server build, {file}`build/server/index.js`, which renders the pages and runs the loaders, actions and middleware.
    It includes the translations of the add-ons, so it reads no file of {file}`build/client` at runtime.

## Run the production server

The production server is in `@plone/aurora`.
An app's {file}`server.js` imports it, and its `start:prod` script runs it with the server build.

```shell
pnpm start:prod
```

This is the same as `node server.js ./build/server/index.js`.
The server serves the files of {file}`build/client`, compresses the responses, logs the requests, and passes every other request to React Router.

To run it on another machine, copy the app's folder with {file}`build`, {file}`server.js`, {file}`package.json` and the production dependencies, which `pnpm install --prod` installs.
The server doesn't need the source files or the build tools.

(deploy-an-app-environment-variables)=

### Environment variables

Set these environment variables where the server runs.

`PLONE_API_PATH`
:   The URL of the Plone site that the app gets its content from, as the server reaches it, such as `http://backend:8080/Plone`.
    It defaults to `http://localhost:8080/Plone`.

`COOKIE_SECRET`
:   The secret that signs the app's cookies.
    Set it to a long random value, and keep it the same across restarts and across the servers of a deployment.
    Without it, the server uses a default value, and logs a warning: the app is insecure in production.

`PLONE_ROBOTSTXT`
:   The content of {file}`/robots.txt`, which replaces the one from the Plone site.
    See {ref}`deploy-an-app-robots-sitemaps`.

`PORT` and `HOST`
:   Where the server listens.
    They default to port `3000` on all interfaces.

`TRUST_PROXY` and `REACT_ROUTER_ALLOWED_ACTION_ORIGINS`
:   Which reverse proxies the server trusts, and which other sites may submit actions.
    The defaults work behind a proxy on the same machine or network.
    {doc}`deploy-behind-a-reverse-proxy` explains when to change them.

`NODE_ENV`
:   The server sets it to `production` when it's not set.

(deploy-an-app-robots-sitemaps)=

### `robots.txt` and the sitemaps

The app serves {file}`/robots.txt` and the XML sitemaps for search engines.
It builds them from the REST API of the Plone site, as Volto does, so they work with any backend that has the `@site` and `@search` endpoints, Plone and Nick alike.
It asks the backend as the anonymous user, so they never list what only a logged-in user can see, and it replaces the backend URLs with the public URL of the request.

{file}`/robots.txt`
:   The {guilabel}`robots.txt` setting of the {guilabel}`Site` control panel, from `@site`.
    Its `{portal_url}` placeholder becomes the public URL of the site, and a `Sitemap:` line that ends in {file}`/sitemap.xml.gz` points to {file}`/sitemap-index.xml` instead.
    When the setting is empty, the app serves Plone's default.
    When `PLONE_ROBOTSTXT` is set, the app serves its value instead, such as `User-agent: *` and `Disallow: /` for a staging site.

{file}`/sitemap-index.xml` and {file}`/sitemap.xml`
:   The index of the sitemaps.
    It lists {file}`/sitemap1.xml.gz`, {file}`/sitemap2.xml.gz`, and so on, one for each batch of 5000 items that `@search` finds with the search settings of the site.

{file}`/sitemap.xml.gz`
:   The same index, gzipped, for the sites that already point search engines to it.

{file}`/sitemap1.xml.gz`, {file}`/sitemap2.xml.gz`…
:   A batch of the sitemap, gzipped: the URL of each item, sorted by path, and its last modification date.
    The first one also has the root of the site.

{file}`/robots.txt` and the sitemaps answer with a cache lifetime of one hour.
To keep search engines from a site's sitemaps, remove the `Sitemap:` line from its {guilabel}`robots.txt` setting.

## Run it in a container

The frontend that Cookieplone generates has a {file}`Dockerfile`, built on two Plone Aurora images with the same version as `@plone/aurora`.

`plone/aurora-builder`
:   A Plone Aurora app with its dependencies installed, and the pnpm store that has them.
    The {file}`Dockerfile` copies the app over it, installs its dependencies, builds it, and removes the development dependencies.
    pnpm only downloads the packages that the app adds to those of `@plone/aurora`.

`plone/aurora-prod-config`
:   The runtime: Node.js.
    It runs the production server with `node server.js ./build/server/index.js`, on port `3000`, as the `node` user, and checks that the server listens.

Pass the version of `@plone/aurora`, from the `configDependencies` of {file}`pnpm-workspace.yaml`, as the `AURORA_VERSION` build argument.
`make build-image` and the CI of a Cookieplone project do it for you.

```shell
docker build --build-arg AURORA_VERSION=1.0.0-alpha.29 -t my-site-frontend .
docker run --rm -p 3000:3000 \
  -e PLONE_API_PATH=http://backend:8080/Plone \
  -e COOKIE_SECRET=change-me \
  my-site-frontend
```

The [`plone/container-aurora`](https://github.com/plone/container-aurora) repository builds these images, and `plone/aurora`, the image of the Plone Aurora app without add-ons.

## Deploy to a platform

A platform that builds an app and runs a Node.js server, such as a container platform or a platform as a service, runs a Plone Aurora app with these settings:

- install command: `pnpm install --frozen-lockfile`
- build command: `pnpm build`
- start command: `pnpm start:prod`
- the {ref}`environment variables <deploy-an-app-environment-variables>`

If the frontend is in a subfolder of your repository, such as {file}`frontend` in a project that Cookieplone generates, set it as the root folder of the app on the platform.
It's the pnpm workspace root, with the lock file.

(deploy-an-app-serverless)=

## Vercel and serverless platforms

Platforms such as Vercel and Netlify detect a React Router app and build it with `react-router build`.
They serve {file}`build/client` from their content delivery network, and run the server build in functions, without the production server of `@plone/aurora`.

A Plone Aurora app runs in their Node.js functions:

- The server build includes the translations of the add-ons, so it needs no files besides itself.
- The server entry renders to a web `ReadableStream`, and answers the web `Request` that the platform passes to it.

Add the platform's React Router integration to the app, as its documentation describes.
On Vercel, add the preset of `@vercel/react-router` to {file}`react-router.config.ts`, after the preset of Plone Aurora.

```ts
import type { Config } from '@react-router/dev/config';
import { ploneAurora } from '@plone/aurora/preset';
import { vercelPreset } from '@vercel/react-router/vite';

export default {
  ssr: true,
  presets: [ploneAurora(), vercelPreset()],
} satisfies Config;
```

Then set the {ref}`environment variables <deploy-an-app-environment-variables>` in the platform's settings: `PLONE_API_PATH`, `COOKIE_SECRET`, and `PLONE_ROBOTSTXT` if you use it.
`PORT`, `HOST`, `TRUST_PROXY` and `REACT_ROUTER_ALLOWED_ACTION_ORIGINS` are settings of the production server, which doesn't run there.

(deploy-an-app-runtimes-without-nodejs)=

### Runtimes without Node.js

Some platforms run the server build in a runtime that has the web APIs, but no Node.js modules, globals or file system, such as Cloudflare Workers, Vercel's Edge runtime or Netlify Edge Functions.
The server build of Plone Aurora works there:

- It needs nothing from Node.js but `process.env`, for its environment variables.
  Vercel's Edge runtime and Netlify Edge Functions provide it.
  On Cloudflare Workers, enable the `nodejs_compat` compatibility flag, with a compatibility date of 2025-04-01 or later, so the variables of the Worker are in `process.env`.
- A few of its dependencies have an entry for Node.js and another one for the other runtimes.
  Build it with the platform's integration, which picks the entries for its runtime, and bundles every dependency into the server build.
- The server build is about 2 MB gzipped.
  Check it against the size limit of the platform's plan.

`pnpm check:edge`, in the repository of Plone Aurora, builds the app that way and serves pages from it in workerd, the runtime of Cloudflare Workers, without `nodejs_compat`.
The continuous integration runs it on every change.
The integrations of the platforms themselves haven't been tested yet.
{doc}`/development/server-build-without-nodejs` explains the rules that keep the server build working there, for the developers of Plone Aurora and its add-ons.
