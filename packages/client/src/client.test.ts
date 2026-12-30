import { describe, vi, beforeEach, afterEach, it, expect } from 'vitest';
import PloneClient, { apiRequest, type RequestResponse } from './index';

const config = { apiPath: 'http://localhost:8080/Plone', token: 'secret' };

async function getIdentityProviders(
  this: PloneClient,
): Promise<RequestResponse<{ options: string[] }>> {
  return apiRequest('get', '/@login', { config: this.config });
}

describe('PloneClient.initialize', () => {
  it('returns an instance of the class it is called on', () => {
    class CustomClient extends PloneClient {}

    const cli = CustomClient.initialize(config);

    expect(cli).toBeInstanceOf(CustomClient);
    expect(cli.config).toStrictEqual(config);
  });

  it('applies the default config', () => {
    const cli = PloneClient.initialize({} as any);

    expect(cli.config.apiPath).toBe('http://localhost:8080/Plone');
  });
});

// The endpoint types declare `this: PloneClient`, so TypeScript still rejects
// detached calls even though the methods are bound at runtime.
const detach = <F extends (...args: any[]) => any>(fn: F) =>
  fn as OmitThisParameter<F>;

describe('PloneClient method binding', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response('{}', {
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('binds core methods to the instance', async () => {
    const getBreadcrumbs = detach(
      PloneClient.initialize(config).getBreadcrumbs,
    );

    await getBreadcrumbs({ path: '/news' });

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost:8080/Plone/++api++/news/@breadcrumbs',
    );
  });

  it('binds extension methods to the instance', async () => {
    const getProviders = detach(
      PloneClient.extend({ getIdentityProviders }).initialize(config)
        .getIdentityProviders,
    );

    await getProviders();

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost:8080/Plone/++api++/@login',
    );
  });

  it('binds each method to its own instance', () => {
    const ExtendedClient = PloneClient.extend({
      getApiPath(this: PloneClient) {
        return this.config.apiPath;
      },
    });
    const first = ExtendedClient.initialize({ apiPath: 'first' });
    const second = ExtendedClient.initialize({ apiPath: 'second' });

    const getApiPath = detach(first.getApiPath);

    expect(getApiPath()).toBe('first');
    expect(second.getApiPath()).toBe('second');
  });
});

describe('PloneClient.extend', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response('{}', {
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('adds the given methods to the instances', async () => {
    const ExtendedClient = PloneClient.extend({ getIdentityProviders });
    const cli = ExtendedClient.initialize(config);

    await cli.getIdentityProviders();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8080/Plone/++api++/@login');
    expect(init.method).toBe('GET');
    expect(init.headers.get('Authorization')).toBe('Bearer secret');
  });

  it('keeps the core methods and the config', () => {
    const cli = PloneClient.extend({ getIdentityProviders }).initialize(config);

    expect(cli).toBeInstanceOf(PloneClient);
    expect(cli.config).toStrictEqual(config);
    expect(cli.getContent).toBeTypeOf('function');
  });

  it('calls the methods with the client as `this`', () => {
    const cli = PloneClient.extend({
      getApiPath(this: PloneClient) {
        return this.config.apiPath;
      },
      getApiPathTwice(this: PloneClient & { getApiPath: () => string }) {
        return `${this.getApiPath()}${this.getApiPath()}`;
      },
    }).initialize({ apiPath: 'a' });

    expect(cli.getApiPath()).toBe('a');
    expect(cli.getApiPathTwice()).toBe('aa');
  });

  it('chains, keeping the methods of every extension', () => {
    const cli = PloneClient.extend({ first: () => 1 })
      .extend({ second: () => 2 })
      .initialize(config);

    expect(cli.first()).toBe(1);
    expect(cli.second()).toBe(2);
  });

  it('lets a later extension replace a method', () => {
    const cli = PloneClient.extend({ value: () => 'first' })
      .extend({ value: () => 'second' })
      .initialize(config);

    expect(cli.value()).toBe('second');
  });

  it('lets an extension replace a core method', async () => {
    const getContent = vi.fn().mockResolvedValue({ status: 200, data: {} });
    const cli = PloneClient.extend({ getContent }).initialize(config);

    await cli.getContent({ path: '/' });

    expect(getContent).toHaveBeenCalledWith({ path: '/' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not modify the class it is called on', () => {
    PloneClient.extend({ getIdentityProviders });

    const cli = PloneClient.initialize(config);

    expect(cli).not.toHaveProperty('getIdentityProviders');
  });
});

describe('getContent parameters', () => {
  const cli = PloneClient.initialize(config);
  let fetchMock: ReturnType<typeof vi.fn>;

  const requestedURL = () => new URL(fetchMock.mock.calls[0][0]);

  beforeEach(() => {
    fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response('{}', {
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the parameters of the expanders, with lists joined by commas', async () => {
    await cli.getContent({
      path: '/news',
      expand: ['inherit', 'navigation'],
      expandParams: {
        'expand.inherit.behaviors': ['my.header', 'my.theme'],
        'expand.navigation.depth': 3,
        'expand.my-profile.full': false,
      },
    });

    expect(Object.fromEntries(requestedURL().searchParams)).toEqual({
      'expand:list': 'navigation',
      'expand.inherit.behaviors': 'my.header,my.theme',
      'expand.navigation.depth': '3',
      'expand.my-profile.full': 'false',
    });
    expect(requestedURL().searchParams.getAll('expand:list')).toEqual([
      'inherit',
      'navigation',
    ]);
  });

  it('sends them with the request of an old version', async () => {
    await cli.getContent({
      path: '/news',
      version: '2',
      expandParams: { 'expand.navigation.depth': 3 },
    });

    expect(requestedURL().pathname).toBe('/Plone/++api++/news/@history/2');
    expect(requestedURL().searchParams.get('expand.navigation.depth')).toBe(
      '3',
    );
  });

  it('leaves the URL as it is without parameters', async () => {
    const url =
      'http://localhost:8080/Plone/++api++/news?expand:list=inherit&expand:list=navigation';
    const args = { path: '/news', expand: ['inherit', 'navigation'] };

    await cli.getContent(args);
    await cli.getContent({ ...args, expandParams: {} });
    await cli.getContent({
      ...args,
      expandParams: { 'expand.inherit.behaviors': [] },
    });

    expect(fetchMock.mock.calls.map(([requested]) => requested)).toEqual([
      url,
      url,
      url,
    ]);
  });

  it('rejects parameters that do not start with `expand.`', async () => {
    await expect(
      cli.getContent({
        path: '/news',
        // @ts-expect-error The name must start with `expand.`
        expandParams: { version: '1' },
      }),
    ).rejects.toThrow('must start with `expand.`');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
