import type { EntryContext, RouterContextProvider } from 'react-router';
import { ServerRouter } from 'react-router';
import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import { getInstance } from './i18next.server';
import { I18nextProvider } from 'react-i18next';

// The server entry renders to a web `ReadableStream`, not to a Node.js stream,
// so the same build runs on Node.js, with `server.js` or a platform's Node.js
// functions, and on runtimes with web APIs only, such as Cloudflare Workers.

export const streamTimeout = 5_000;

// The Plone devtools, in development only (see `@plone/devtools/vite`).
export const instrumentations =
  import.meta.env.DEV && import.meta.env.PLONE_DEVTOOLS
    ? // eslint-disable-next-line import/no-extraneous-dependencies -- development only, removed from production builds
      [(await import('@plone/devtools/server')).serverInstrumentation]
    : [];

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
) {
  const instance = getInstance(loadContext);

  // Abort the rendering after the `streamTimeout`, so the rejected boundaries
  // have time to flush down.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), streamTimeout + 1000);

  let shellRendered = false;
  // Rejects when the shell fails to render: React Router logs the error and
  // renders the error boundary.
  const body = await renderToReadableStream(
    <I18nextProvider i18n={instance}>
      <ServerRouter context={routerContext} url={request.url} />
    </I18nextProvider>,
    {
      signal: controller.signal,
      onError(error: unknown) {
        responseStatusCode = 500;
        // Log the streaming errors from inside the shell. The errors of the
        // shell itself reject, and React Router logs them.
        if (shellRendered) {
          // eslint-disable-next-line no-console
          console.error(error);
        }
      },
    },
  );
  shellRendered = true;
  body.allReady.then(
    () => clearTimeout(timeout),
    () => clearTimeout(timeout),
  );

  // Bots and SPA mode renders get the whole document at once.
  // https://react.dev/reference/react-dom/server/renderToReadableStream#waiting-for-all-content-to-load-for-crawlers-and-static-generation
  const userAgent = request.headers.get('user-agent');
  if ((userAgent && isbot(userAgent)) || routerContext.isSpaMode) {
    await body.allReady;
  }

  responseHeaders.set('Content-Type', 'text/html');
  return new Response(body, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}
