import { describe, expect, it, vi } from 'vitest';
import { detectRestApi as contentTypesDetectRestApi } from '../../content-types/restapi/createRestApiDriver';
import { detectRestApi } from './detectRestApi';
import type { RestApiRequest } from './request';

const ALL = {
  contentTypes: true,
  behaviors: true,
  workflows: true,
  directRoles: false,
};

/** A request that answers from `routes`, by method and path. */
function fakeRequest(routes: Record<string, unknown>) {
  return vi.fn(async (method: string, path: string) => {
    const key = `${method} ${path}`;
    if (!(key in routes)) {
      throw { status: 404, data: { message: `No ${key}` } };
    }
    const answer = routes[key];
    if (answer instanceof Error) throw answer;
    return answer;
  }) as unknown as RestApiRequest & ReturnType<typeof vi.fn>;
}

describe('detectRestApi', () => {
  it('tells which services the backend has', async () => {
    const request = fakeRequest({
      'get /': { '@type': 'Plone Site' },
      'get /@content-types/Plone%20Site': {},
      'get /@workflows': {},
    });
    expect(await detectRestApi(request)).toEqual({
      backend: {
        siteType: 'Plone Site',
        contentTypes: true,
        behaviors: false,
        workflows: true,
        directRoles: false,
      },
      clear: true,
    });
  });

  it("finds @content-types under the site's own type, such as Nick's", async () => {
    const request = fakeRequest({
      'get /': { '@type': 'Site' },
      'get /@content-types/Site': {},
      'get /@behaviors': {},
      'get /@workflows': {},
    });
    expect(await detectRestApi(request)).toEqual({
      backend: { siteType: 'Site', ...ALL },
      clear: true,
    });
  });

  it("doesn't keep the answer without the site's type", async () => {
    const request = fakeRequest({
      'get /@content-types/Plone%20Site': {},
    });
    const { backend, clear } = await detectRestApi(request);
    expect(backend.siteType).toBe('Plone Site');
    expect(clear).toBe(false);
  });

  it("doesn't trust an answer it can't tell", async () => {
    const request = vi.fn(async () => {
      throw { status: 401 };
    }) as unknown as RestApiRequest;
    expect((await detectRestApi(request)).clear).toBe(false);
  });

  it('is the same function the content types module exports', () => {
    expect(contentTypesDetectRestApi).toBe(detectRestApi);
  });
});
