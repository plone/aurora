// Builds `apps/aurora` for a runtime without Node.js, and serves pages from it
// in workerd, the runtime of Cloudflare Workers, to check that the server
// build needs nothing from Node.js but `process.env`.
//
// Runtimes such as Vercel's Edge runtime, Netlify Edge Functions, Deno and
// Cloudflare Workers have the web APIs (fetch, streams, Request and Response),
// but no Node.js modules or globals, and no file system. The check runs
// workerd without `nodejs_compat`, so it fails on all of them:
//
// 1. It builds the app with every dependency bundled, with the `workerd`,
//    `worker` and `browser` package entries, as the platforms' integrations
//    do. The build fails on an import that it can't bundle, such as `node:fs`.
// 2. It runs the server build in workerd, with the settings as `process.env`,
//    as the platforms give them, and nothing else from Node.js.
// 3. It requests pages, and fails on an unexpected status, a missing part of
//    the page, or an error that workerd logs.
//
// Usage, from the repository root, after `make build-deps`, with a Plone
// backend, such as the acceptance one (`make acceptance-backend-start`):
//
//   node packages/scripts/check-edge.js [<work-dir>]
//
// `PLONE_API_PATH` sets the backend, `http://localhost:55001/plone` by
// default. The work directory keeps the build, to look at when something
// fails.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { Log, LogLevel, Miniflare } from 'miniflare';

const repoRoot = process.cwd();
const appDir = path.join(repoRoot, 'apps/aurora');
const [workDirArg] = process.argv.slice(2);
const workDir = path.resolve(
  workDirArg || fs.mkdtempSync(path.join(os.tmpdir(), 'plone-aurora-edge-')),
);
const buildDir = path.join(workDir, 'build');
const apiPath = process.env.PLONE_API_PATH || 'http://localhost:55001/plone';

// The files of the check go into the app's folder, so the app's packages
// resolve from them. They are removed at the end.
const checkDir = path.join(appDir, '.check-edge');

// The package entries that the platforms' integrations pick for their
// runtimes, before the default ones.
const conditions = ['workerd', 'worker', 'browser'];

const viteConfig = `import { mergeConfig } from 'vite';
import appConfig from '../vite.config.ts';

export default async (env) => {
  const config =
    typeof appConfig === 'function' ? await appConfig(env) : appConfig;
  return mergeConfig(config, {
    ssr: {
      noExternal: true,
      resolve: {
        conditions: ${JSON.stringify(conditions)},
        externalConditions: ${JSON.stringify(conditions)},
      },
    },
    // The worker is the entry of the server build, so it shares the build's
    // modules, as with the platforms' integrations.
    environments: {
      ssr: {
        build: {
          rollupOptions: {
            input: ${JSON.stringify(path.join(checkDir, 'worker.js'))},
          },
        },
      },
    },
  });
};
`;

// The platforms give the settings as `process.env`, before the app loads:
// Cloudflare Workers with `nodejs_compat`, Vercel's Edge runtime and Netlify
// Edge Functions. This module does the same, and gives nothing else of
// `process`, so the app gets no other Node.js API. It stays out of the build,
// and the entry imports it first, so it runs before any module of the build.
const envModule = `import { env } from 'cloudflare:workers';

globalThis.process = { env: { ...env } };
`;

const entryModule = `import './check-edge-env.js';
import worker from './index.js';

export default worker;
`;

const workerModule = `import { createRequestHandler } from 'react-router';
import * as build from 'virtual:react-router/server-build';

const handler = createRequestHandler(build, 'production');

export default {
  fetch(request) {
    return handler(request);
  },
};
`;

// The pages to request, and what each response must have.
const pages = [
  {
    path: '/',
    status: 200,
    contains: ['<html lang="en"', '<title>', 'type="module"'],
  },
  {
    // Bots get the whole document at once, after all of it rendered.
    path: '/',
    headers: {
      'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)',
    },
    status: 200,
    contains: ['<title>', '</html>'],
  },
  { path: '/login', status: 200, contains: ['<form'] },
  { path: '/check-edge-missing-page', status: 404, contains: ['404'] },
];

function run(command, args, options) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { stdio: 'inherit', ...options });
}

// The modules that a file of the build imports or requires, other than its
// own chunks: in a build for a runtime without Node.js, there are none. Rolldown
// turns the `require()` calls of CommonJS packages into `__require()`, and
// marks the package of each part of the build with a `//#region` comment.
function findImports(file, serverDir) {
  const name = path.relative(serverDir, file);
  const found = new Set();
  let region = name;
  for (const line of fs.readFileSync(file, 'utf-8').split('\n')) {
    const start = line.match(/^\/\/#region (.+)/);
    if (start) {
      region = start[1].split('node_modules/').at(-1);
      continue;
    }
    const imported = line.match(/^import\b.*?["']([^"']+)["'];?$/);
    if (imported && !imported[1].startsWith('.')) {
      found.add(`${imported[1]}, imported by ${name}`);
    }
    for (const [, id] of line.matchAll(
      /\b__require\(\s*["']([^"']+)["']\s*\)/g,
    )) {
      found.add(`${id}, required by ${region}`);
    }
  }
  return [...found];
}

// The package of a line of the build, from the `//#region` comment above it.
function regionAt(file, lineNumber) {
  const lines = fs.readFileSync(file, 'utf-8').split('\n');
  for (let index = lineNumber - 1; index >= 0; index--) {
    const start = lines[index]?.match(/^\/\/#region (.+)/);
    if (start) return start[1].split('node_modules/').at(-1);
  }
}

// The packages of the lines that workerd names in an error, such as
// `at index.js:99374:78`, so the report says where the error comes from.
function explain(log, serverDir) {
  const places = new Set();
  for (const [, file, line] of log.matchAll(/\bat (\S+\.js):(\d+):\d+/g)) {
    const region = regionAt(path.join(serverDir, file), Number(line));
    if (region) places.add(`${file}:${line} is in ${region}`);
  }
  return [...places];
}

function listFiles(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
}

async function main() {
  fs.rmSync(checkDir, { recursive: true, force: true });
  fs.mkdirSync(checkDir);
  fs.writeFileSync(path.join(checkDir, 'vite.config.mjs'), viteConfig);
  fs.writeFileSync(path.join(checkDir, 'worker.js'), workerModule);

  try {
    run(
      'pnpm',
      [
        'exec',
        'react-router',
        'build',
        appDir,
        '--config',
        path.join(checkDir, 'vite.config.mjs'),
      ],
      {
        cwd: appDir,
        env: { ...process.env, REACT_ROUTER_BUILD_DIR: buildDir },
      },
    );
  } finally {
    fs.rmSync(checkDir, { recursive: true, force: true });
  }

  const serverDir = path.join(buildDir, 'server');
  const files = listFiles(serverDir).filter((file) => file.endsWith('.js'));
  const entry = path.join(serverDir, 'check-edge-entry.js');
  fs.writeFileSync(entry, entryModule);
  fs.writeFileSync(path.join(serverDir, 'check-edge-env.js'), envModule);
  const size = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  const gzipped = files.reduce(
    (sum, file) => sum + gzipSync(fs.readFileSync(file)).length,
    0,
  );
  console.log(
    `\nServer build: ${files.length} modules, ${(size / 1e6).toFixed(1)} MB, ${(gzipped / 1e6).toFixed(1)} MB gzipped`,
  );

  const imports = files.flatMap((file) => findImports(file, serverDir));
  if (imports.length) {
    console.error(
      `\nThe server build imports modules that it doesn't include, such as the ones of Node.js:\n- ${imports.join('\n- ')}\n\nThe build is in ${buildDir}.`,
    );
    process.exit(1);
  }

  const errors = [];
  const mf = new Miniflare({
    // The first module is the worker's entry.
    modules: [entry, path.join(serverDir, 'check-edge-env.js'), ...files].map(
      (file) => ({ type: 'ESModule', path: file }),
    ),
    modulesRoot: serverDir,
    // No `nodejs_compat`: the runtime has the web APIs only.
    compatibilityDate: '2025-09-01',
    compatibilityFlags: [],
    bindings: {
      PLONE_API_PATH: apiPath,
      COOKIE_SECRET: 'check-edge',
    },
    log: new Log(LogLevel.WARN),
    handleRuntimeStdio(stdout, stderr) {
      stdout.on('data', (chunk) => process.stdout.write(chunk));
      stderr.on('data', (chunk) => {
        process.stderr.write(chunk);
        errors.push(String(chunk));
      });
    },
  });

  const failures = [];
  try {
    // Miniflare rejects a promise of its own when workerd fails to start, so
    // the failure also comes as an unhandled rejection.
    await new Promise((resolve, reject) => {
      process.once('unhandledRejection', reject);
      mf.ready.then(resolve, reject);
    });
  } catch {
    const places = explain(errors.join(''), serverDir);
    console.error(
      `\nThe server build doesn't start without Node.js (workerd's error is above).${places.length ? `\n- ${places.join('\n- ')}` : ''}\n\nThe build is in ${buildDir}.`,
    );
    process.exit(1);
  }
  try {
    for (const page of pages) {
      const label = `GET ${page.path}${page.headers ? ' (bot)' : ''}`;
      let response;
      try {
        response = await mf.dispatchFetch(`http://localhost${page.path}`, {
          headers: page.headers,
        });
      } catch (error) {
        failures.push(`${label}: ${error.message}`);
        continue;
      }
      const html = await response.text();
      const missing = page.contains.filter((text) => !html.includes(text));
      const ok = response.status === page.status && missing.length === 0;
      console.log(
        `${label}: ${response.status}${ok ? '' : ` (expected ${page.status})`}${missing.length ? `, missing ${missing.join(', ')}` : ''}`,
      );
      if (!ok) failures.push(label);
    }
  } finally {
    await mf.dispose();
  }

  if (errors.length) {
    failures.push(
      'workerd logged errors (above)',
      ...explain(errors.join(''), serverDir),
    );
  }
  if (failures.length) {
    console.error(
      `\nThe server build doesn't work without Node.js:\n- ${failures.join('\n- ')}\n\nThe build is in ${buildDir}.`,
    );
    process.exit(1);
  }
  console.log(`\nThe server build works without Node.js (${buildDir}).`);
}

await main();
