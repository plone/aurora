import type { RestApiRequest } from './request';
import { statusOf } from './request';

/**
 * The site root's type id in Plone, which can't be deleted or added
 * anywhere. Other backends name it differently, such as Nick's `Site`: see
 * `RestApiBackend.siteType`.
 */
export const SITE_TYPE = 'Plone Site';

/**
 * What a plone.restapi backend has, detected once by `detectRestApi` and shared
 * by every control panel: each derives its capabilities from it (content types:
 * `toCapabilities`).
 */
export interface RestApiBackend {
  /** The site root's type id: `Plone Site` (the default) in Plone, `Site` in Nick. */
  siteType?: string;
  /** `@content-types` (plone/plone.restapi#2061). */
  contentTypes: boolean;
  /** `@behaviors`, on top of `@content-types`. */
  behaviors: boolean;
  /** `@workflows`, on top of `@content-types`. */
  workflows: boolean;
  /** plone.restapi tells a user's direct roles apart from inherited ones (not released yet: always false until there's something to probe). */
  directRoles: boolean;
}

/** `true` when there, `false` when not (404), `null` when it can't tell. */
const exists = (request: RestApiRequest, path: string) =>
  request('get', path).then(
    () => true,
    (error) => (statusOf(error) === 404 ? false : null),
  );

/**
 * Which of the services of plone/plone.restapi#2061 the backend has, and the
 * type of its site root. `clear` is false when an answer was unclear (e.g.
 * the user may not see it), so it shouldn't be kept. The app keeps the answer
 * when `clear`: Aurora for a minute per backend, Volto for the session.
 */
export async function detectRestApi(
  request: RestApiRequest,
): Promise<{ backend: RestApiBackend; clear: boolean }> {
  // Plone's site root is a `Plone Site`, and Nick's a `Site`. Asking for that
  // type is a small request, and works on both.
  const site = await request<{ '@type'?: string }>('get', '/').catch(
    () => null,
  );
  const siteType = site?.['@type'] || SITE_TYPE;
  const answers = await Promise.all([
    exists(request, `/@content-types/${encodeURIComponent(siteType)}`),
    exists(request, '/@behaviors'),
    exists(request, '/@workflows'),
  ]);
  const [contentTypes, behaviors, workflows] = answers.map(Boolean);
  return {
    backend: {
      siteType,
      contentTypes,
      // The ordered behaviors and the preview come with `@behaviors`, on top
      // of `@content-types`.
      behaviors: contentTypes && behaviors,
      workflows: contentTypes && workflows,
      directRoles: false,
    },
    clear: site !== null && !answers.includes(null),
  };
}
