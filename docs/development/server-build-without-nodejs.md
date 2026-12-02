---
myst:
  html_meta:
    "description": "How to keep the server build of Plone Aurora working on runtimes without Node.js, and what to do when pnpm check:edge fails"
    "property=og:description": "How to keep the server build of Plone Aurora working on runtimes without Node.js, and what to do when pnpm check:edge fails"
    "property=og:title": "The server build without Node.js"
    "keywords": "Plone Aurora, server build, edge, Cloudflare Workers, workerd, Vercel, check:edge"
---

(server-build-without-nodejs-label)=

# The server build without Node.js

The server build of a Plone Aurora app runs on Node.js, with the production server of `@plone/aurora`, and on runtimes that have the web APIs only, such as Cloudflare Workers, Vercel's Edge runtime or Netlify Edge Functions.
{ref}`deploy-an-app-runtimes-without-nodejs` describes how to deploy to them.

This guide is for the developers of Plone Aurora and its add-ons.
It explains the rules that keep the server build working there, how `pnpm check:edge` checks them, and what to do when it fails.


## The rules

Code that runs on the server, including the dependencies it imports, follows these rules:

- It uses the web APIs, such as `fetch`, `Request`, `Response`, `URL` and web streams, and nothing from Node.js but `process.env`.
  No Node.js modules, such as `node:fs`, `node:path` or `node:crypto`, and no Node.js globals, such as `global`, `Buffer` or `setImmediate`.
- It reads no files at runtime.
  Files that the server needs, such as the translations, are bundled into the server build with Vite, for example with `import.meta.glob`.
- It reads its settings from `process.env` when it runs, not when it's built.

Most dependencies follow these rules, or have an entry for each runtime in their {file}`package.json`, such as `browser` or `worker`, besides the one for Node.js.
The platforms' integrations pick the entry for their runtime.

A dependency that the browser needs, but that needs Node.js when it loads on the server, gets a stub in the server build.
`SERVER_STUBS` in {file}`packages/aurora/src/vite.ts` lists them, with the source of each stub:

- `juice`, which the Plate editor uses to paste from Word, brings cheerio, undici and Node.js modules.
  Its stub returns the HTML as it is.
- `raf`, which the Plate editor uses to scroll while dragging blocks, reads `global` when it loads.
  Its stub is a timer.

A stub replaces the package in the server build only, for every package that imports it.
Stub a package only if the server never needs what it does.


## Run the check

`pnpm check:edge` builds {file}`apps/aurora` for a runtime without Node.js, and serves pages from it in workerd, the runtime of Cloudflare Workers.
The continuous integration runs it on every change, in the "Aurora without Node.js" job of the acceptance tests.

To run it on your computer, build the packages, and start the acceptance backend:

```shell
make build-deps
make acceptance-backend-start
```

Then, in another terminal, from the root of the repository:

```shell
pnpm check:edge
```

`PLONE_API_PATH` sets another backend, `http://localhost:55001/plone` by default.

The check works in three steps:

1. It builds the app with every dependency bundled, and with the `workerd`, `worker` and `browser` entries of the packages first, as the platforms' integrations do.
2. It fails if a file of the build imports or requires a module that the build doesn't include, such as a Node.js module.
3. It runs the build in workerd, without `nodejs_compat`, with the settings in `process.env` and nothing else from Node.js.
   It requests a few pages, and fails on an unexpected status, a missing part of the page, or an error that workerd logs.

When it fails, it prints the folder of the build, so you can look at it.


## When the check fails

### A module the build doesn't include

```console
The server build imports modules that it doesn't include, such as the ones of Node.js:
- fs, required by @platejs/juice/dist/index.js
- path, required by web-resource-inliner/src/util.js
```

Each line names a module, and the package of the build that imports or requires it.
That package is often a dependency of a dependency.
To find who brings it in, run:

```shell
pnpm why <package> -r
```

Then fix it:

- If the package has an entry for runtimes without Node.js, check that the code imports the package itself, not a file of its Node.js entry.
- If only the browser needs the package, add a stub of it to `SERVER_STUBS`, as for `juice`.
- If the server needs it, replace it with a package that uses the web APIs, as `@plone/client` did when it replaced axios with `fetch`.

A line such as `node:module, imported by assets/jsx-runtime-….js` comes from the bundler: it turns the `require()` calls of CommonJS packages into imports of `node:module`.
Look at the other lines to find the package that needs it.


### An error at startup

```console
service core:user:: Uncaught ReferenceError: global is not defined
  at index.js:99374:78
The server build doesn't start without Node.js (workerd's error is above).
- index.js:99374 is in raf/index.js
- index.js:100226 is in @platejs/dnd/dist/index.js
```

workerd failed to load the build, because a module uses something that runtimes without Node.js don't have, here the Node.js global `global`.
The check names the package of each line in workerd's stack trace: the first one has the error, and the next ones import it.
Fix it as for a missing module.


### An unexpected page

```console
GET /login: 500 (expected 200)
```

The build loaded, but a page failed.
workerd logs the error above the report.
The page may need something from Node.js only when it renders, or the backend may be down: check that `PLONE_API_PATH` answers.


## Add a stub

Add the package to `SERVER_STUBS` in {file}`packages/aurora/src/vite.ts`, with a comment that says which feature uses it, and why the server doesn't need it.
The stub is the source of an ES module, with the same exports as the package, or the ones the code uses:

```ts
export const SERVER_STUBS: Record<string, string> = {
  // …
  'some-browser-package': 'export default function noop() {}',
};
```

Then add a unit test for the stub in {file}`packages/aurora/src/vite.test.ts`, build `@plone/aurora`, and run the check again:

```shell
pnpm --filter @plone/aurora build
pnpm check:edge
```

The app builds with the `dist` folder of `@plone/aurora`, so build it after every change to {file}`src/vite.ts`.
