// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { RouterContextProvider } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import {
  action,
  aliasesSearchParams,
  loader,
  parseAliasesSearch,
} from './controlpanelAliases';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
}));

const apiPath = 'http://example.com/Plone';
const pageURL = 'http://example.com/@@controlpanel/aliases';

const aliases = {
  '@id': `${apiPath}/@aliases`,
  items_total: 2,
  items: [
    {
      path: '/old-page',
      'redirect-to': '/new-page',
      datetime: '2026-12-02T12:03:11+00:00',
      manual: true,
    },
    {
      path: '/home',
      'redirect-to': '',
      datetime: '2026-12-01T10:00:00+00:00',
      manual: false,
    },
  ],
};

function makeClient({
  features = { filter_aliases_by_date: true } as Record<string, unknown> | null,
  ...overrides
}: Record<string, any> = {}) {
  return {
    config: { apiPath, token: 'fake-token' },
    getSite: vi.fn().mockResolvedValue({ data: { features } }),
    getAllAliases: vi.fn().mockResolvedValue({ data: aliases }),
    createAliases: vi.fn().mockResolvedValue({ status: 204 }),
    deleteAliases: vi.fn().mockResolvedValue({ status: 204 }),
    uploadAliases: vi.fn().mockResolvedValue({ status: 204 }),
    ...overrides,
  } as any;
}

function makeContext(client: any) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, client);
  return context;
}

function callLoader(client: any, search = '') {
  const request = new Request(`${pageURL}${search}`);
  return loader({
    request,
    params: {},
    context: makeContext(client),
    unstable_pattern: '/@@controlpanel/aliases',
    unstable_url: new URL(request.url),
  } as any);
}

async function callAction(client: any, fields: [string, string | Blob][]) {
  const body = new FormData();
  for (const [name, value] of fields) body.append(name, value);
  const request = new Request(pageURL, { method: 'POST', body });
  const result = await action({
    request,
    params: {},
    context: makeContext(client),
    unstable_pattern: '/@@controlpanel/aliases',
    unstable_url: new URL(request.url),
  } as any);
  return 'data' in (result as object)
    ? { status: (result as any).init?.status, ...(result as any).data }
    : result;
}

describe('URL Management control panel route', () => {
  beforeEach(() => {
    config.settings.apiPath = apiPath;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    config.settings = {};
  });

  describe('search params', () => {
    it('reads the filters and the page from the URL', () => {
      expect(
        parseAliasesSearch(
          new URLSearchParams(
            'q=/news&manual=yes&after=2026-01-01&before=2026-02-01&page=3&size=25',
          ),
        ),
      ).toEqual({
        query: '/news',
        manual: 'yes',
        createdAfter: '2026-01-01',
        createdBefore: '2026-02-01',
        page: 2,
        pageSize: 25,
      });
    });

    it('ignores the values that are not valid', () => {
      expect(
        parseAliasesSearch(
          new URLSearchParams('manual=maybe&after=yesterday&page=-1&size=7'),
        ),
      ).toEqual({
        query: '',
        manual: '',
        createdAfter: '',
        createdBefore: '',
        page: 0,
        pageSize: 10,
      });
    });

    it('writes back the same search params it reads', () => {
      const params = 'q=%2Fnews&manual=no&after=2026-01-01&size=all&page=2';
      expect(
        aliasesSearchParams(
          parseAliasesSearch(new URLSearchParams(params)),
        ).toString(),
      ).toBe(params);
    });
  });

  describe('loader', () => {
    it('returns the first page of the aliases', async () => {
      const client = makeClient();
      const result = await callLoader(client);

      expect(client.getAllAliases).toHaveBeenCalledWith({
        query: undefined,
        manual: undefined,
        start: undefined,
        end: undefined,
        batchStart: 0,
        batchSize: 10,
      });
      expect(result).toMatchObject({
        aliases: aliases.items,
        total: 2,
        filterByDateRange: true,
        canUpload: true,
      });
    });

    it('passes the filters and the page to the backend', async () => {
      const client = makeClient();
      await callLoader(
        client,
        '?q=news&manual=no&after=2026-01-01&before=2026-02-01&page=2&size=25',
      );

      expect(client.getAllAliases).toHaveBeenCalledWith({
        query: '/news',
        manual: false,
        start: '2026-01-01',
        end: '2026-02-01',
        batchStart: 25,
        batchSize: 25,
      });
    });

    it('only filters by "created before" when the backend has no date range', async () => {
      const client = makeClient({
        features: { filter_aliases_by_date: false },
      });
      const result = await callLoader(
        client,
        '?after=2026-01-01&before=2026-02-01',
      );

      expect(client.getAllAliases).toHaveBeenCalledWith(
        expect.objectContaining({ datetime: '2026-02-01' }),
      );
      expect(client.getAllAliases.mock.calls[0][0]).not.toHaveProperty('start');
      expect(result).toMatchObject({
        filterByDateRange: false,
        canUpload: true,
      });
    });

    it('hides the upload when the backend is too old for it', async () => {
      const result = await callLoader(makeClient({ features: {} }));

      expect(result).toMatchObject({
        filterByDateRange: false,
        canUpload: false,
      });
    });

    it('goes to the last page when the page is past it', async () => {
      const client = makeClient({
        getAllAliases: vi.fn().mockResolvedValue({
          data: { ...aliases, items: [], items_total: 12 },
        }),
      });

      await expect(callLoader(client, '?page=5&manual=yes')).rejects.toSatisfy(
        (response: Response) =>
          response.status === 302 &&
          response.headers.get('Location') ===
            '/@@controlpanel/aliases?manual=yes&page=2',
      );
    });
  });

  describe('action', () => {
    it('adds an alias', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'add'],
        ['path', '/old'],
        ['target', '/new'],
      ]);

      expect(client.createAliases).toHaveBeenCalledWith({
        data: { items: [{ path: '/old', 'redirect-to': '/new' }] },
      });
      expect(result).toEqual({ ok: true, intent: 'add' });
    });

    it('refuses a path that does not start with a slash', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'add'],
        ['path', 'old'],
        ['target', '/new'],
      ]);

      expect(client.createAliases).not.toHaveBeenCalled();
      expect(result).toMatchObject({ ok: false, intent: 'add', status: 400 });
    });

    it('returns the error of the backend', async () => {
      const client = makeClient({
        createAliases: vi.fn().mockRejectedValue({
          status: 400,
          data: { message: 'The provided target object does not exist.' },
        }),
      });
      const result = await callAction(client, [
        ['intent', 'add'],
        ['path', '/old'],
        ['target', '/missing'],
      ]);

      expect(result).toMatchObject({
        ok: false,
        intent: 'add',
        error: 'The provided target object does not exist.',
      });
    });

    it.each(['new', '//example.com', 'ftp://example.com', 'https://'])(
      'refuses the target %s',
      async (target) => {
        const client = makeClient();
        const result = await callAction(client, [
          ['intent', 'add'],
          ['path', '/old'],
          ['target', target],
        ]);

        expect(client.createAliases).not.toHaveBeenCalled();
        expect(result).toMatchObject({ ok: false, status: 400 });
      },
    );

    it('adds an alias to another site', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'add'],
        ['path', '/old'],
        ['target', 'https://plone.org/news'],
      ]);

      expect(client.createAliases).toHaveBeenCalledWith({
        data: {
          items: [{ path: '/old', 'redirect-to': 'https://plone.org/news' }],
        },
      });
      expect(result).toEqual({ ok: true, intent: 'add' });
    });

    it('adds the new alias before it removes the old one', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'edit'],
        ['oldPath', '/old'],
        ['oldTarget', '/'],
        ['datetime', '2019-01-27T10:00:00'],
        ['path', '/renamed'],
        ['target', '/new'],
      ]);

      expect(client.createAliases).toHaveBeenCalledWith({
        data: {
          items: [
            {
              path: '/renamed',
              'redirect-to': '/new',
              datetime: '2019-01-27T10:00:00',
            },
          ],
        },
      });
      expect(client.deleteAliases).toHaveBeenCalledWith({
        path: '',
        data: { items: [{ path: '/old' }] },
      });
      expect(client.createAliases.mock.invocationCallOrder[0]).toBeLessThan(
        client.deleteAliases.mock.invocationCallOrder[0],
      );
      expect(result).toEqual({ ok: true, intent: 'edit' });
    });

    it('keeps the old alias when the renamed one is refused', async () => {
      const client = makeClient({
        createAliases: vi
          .fn()
          .mockRejectedValue({ status: 400, data: { message: 'No target' } }),
      });
      const result = await callAction(client, [
        ['intent', 'edit'],
        ['oldPath', '/old'],
        ['oldTarget', 'https://plone.org'],
        ['path', '/renamed'],
        ['target', '/missing'],
      ]);

      expect(client.deleteAliases).not.toHaveBeenCalled();
      expect(result).toMatchObject({ ok: false, error: 'No target' });
    });

    it('puts the old alias back when its new target is refused', async () => {
      const createAliases = vi
        .fn()
        .mockRejectedValueOnce({ status: 400, data: { message: 'No target' } })
        .mockResolvedValueOnce({ status: 204 });
      const client = makeClient({ createAliases });
      const result = await callAction(client, [
        ['intent', 'edit'],
        ['oldPath', '/old'],
        ['oldTarget', '/page'],
        ['datetime', '2019-01-27T10:00:00'],
        ['path', '/old'],
        ['target', '/missing'],
      ]);

      expect(createAliases).toHaveBeenLastCalledWith({
        data: {
          items: [
            {
              path: '/old',
              'redirect-to': '/page',
              datetime: '2019-01-27T10:00:00',
            },
          ],
        },
      });
      expect(result).toMatchObject({ ok: false, error: 'No target' });
    });

    it('says so when the old alias cannot be put back', async () => {
      const client = makeClient({
        createAliases: vi
          .fn()
          .mockRejectedValue({ status: 400, data: { message: 'No target.' } }),
      });
      const result = await callAction(client, [
        ['intent', 'edit'],
        ['oldPath', '/old'],
        ['oldTarget', '/gone'],
        ['path', '/old'],
        ['target', '/missing'],
      ]);

      expect(result).toMatchObject({
        ok: false,
        error: expect.stringMatching(/^No target\. .*\/old could not be/),
      });
    });

    it('does nothing when an edit changes nothing', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'edit'],
        ['oldPath', '/old'],
        ['oldTarget', '/page'],
        ['path', '/old'],
        ['target', '/page'],
      ]);

      expect(client.deleteAliases).not.toHaveBeenCalled();
      expect(client.createAliases).not.toHaveBeenCalled();
      expect(result).toEqual({ ok: true, intent: 'edit' });
    });

    it('reports the aliases that could not be removed', async () => {
      const client = makeClient({
        deleteAliases: vi.fn().mockResolvedValue({
          status: 200,
          data: { type: 'error', failed: ['/home'] },
        }),
      });
      const result = await callAction(client, [
        ['intent', 'remove'],
        ['path', '/old-page'],
        ['path', '/home'],
      ]);

      expect(result).toMatchObject({
        ok: false,
        intent: 'remove',
        error: '/home',
      });
    });

    it('removes the selected aliases', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'remove'],
        ['path', '/old-page'],
        ['path', '/home'],
      ]);

      expect(client.deleteAliases).toHaveBeenCalledWith({
        path: '',
        data: { items: [{ path: '/old-page' }, { path: '/home' }] },
      });
      expect(result).toEqual({ ok: true, intent: 'remove', count: 2 });
    });

    it('uploads a CSV file', async () => {
      const client = makeClient();
      const result = await callAction(client, [
        ['intent', 'upload'],
        [
          'file',
          new File(['/old,/new\n'], 'aliases.csv', { type: 'text/csv' }),
        ],
      ]);

      expect(client.uploadAliases).toHaveBeenCalledOnce();
      const { file } = client.uploadAliases.mock.calls[0][0];
      expect(file.name).toBe('aliases.csv');
      expect(await file.text()).toBe('/old,/new\n');
      expect(result).toEqual({ ok: true, intent: 'upload' });
    });

    it('returns the lines of the CSV file that are not valid', async () => {
      const csvErrors = [
        {
          line_number: 2,
          line: 'badline',
          message: 'Each line must have 2 or more columns.',
        },
      ];
      const client = makeClient({
        uploadAliases: vi.fn().mockRejectedValue({
          status: 400,
          data: {
            message: 'Found 1 errors in CSV file.',
            csv_errors: csvErrors,
          },
        }),
      });
      const result = await callAction(client, [
        ['intent', 'upload'],
        ['file', new File(['badline\n'], 'aliases.csv', { type: 'text/csv' })],
      ]);

      expect(result).toMatchObject({
        ok: false,
        intent: 'upload',
        error: 'Found 1 errors in CSV file.',
        csvErrors,
      });
    });
  });
});
