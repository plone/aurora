import type { RestApiRequest } from '../../shared/restapi/request';
import {
  createRestApiContentRulesDriver,
  toSitePath,
} from './createRestApiContentRulesDriver';

const SITE = 'http://localhost:8080/Plone';
const PANEL = '/@controlpanels/content-rules';

/** A request that answers from `routes`, by method and path. */
function fakeRequest(routes: Record<string, unknown>) {
  return vi.fn(async (method: string, path: string) => {
    const key = `${method} ${path}`;
    if (!(key in routes)) throw { status: 404, data: { message: `No ${key}` } };
    if (routes[key] instanceof Error) throw routes[key];
    return routes[key];
  }) as unknown as RestApiRequest & ReturnType<typeof vi.fn>;
}

const list = {
  items: [
    [
      {
        id: 'rule-1',
        title: 'News',
        description: null,
        enabled: true,
        assigned: true,
        trigger: 'Object modified',
      },
    ],
    [],
  ],
};

const rule = {
  '@id': `${SITE}${PANEL}/rule-1`,
  id: 'rule-1',
  title: 'News',
  description: 'About news',
  enabled: true,
  stop: true,
  cascading: false,
  event: 'Objekt geändert',
  conditions: [{ title: 'Type', summary: 'News Item', editview: 'x' }],
  actions: [{ title: 'Delete', summary: null, editview: null }],
  addable_conditions: [],
  addable_actions: [
    {
      title: 'Logger',
      description: 'Logs',
      addview: 'plone.actions.Logger',
      '@schema': {
        fieldsets: [],
        required: [],
        properties: {
          message: {
            title: 'Message',
            type: 'string',
            default: 'text_contentrules_logger_message',
          },
        },
      },
    },
  ],
  assignments: [
    { url: SITE, title: 'Welcome' },
    { url: `${SITE}/news`, title: 'News' },
  ],
};

const placeRules = {
  'content-rules': {
    assigned_rules: [
      {
        id: 'rule-1',
        title: 'News',
        trigger: 'Object modified',
        bubbles: false,
        enabled: false,
        global_enabled: true,
      },
    ],
    acquired_rules: [
      {
        id: 'rule-2',
        title: 'All',
        trigger: 'Object copied',
        enabled: true,
        url: `${SITE}/@@manage-content-rules`,
      },
    ],
    assignable_rules: [
      { id: 'rule-3', title: 'Other', description: '', url: 'x' },
    ],
  },
};

const routes = {
  [`get ${PANEL}`]: list,
  [`get ${PANEL}/rule-1`]: rule,
  [`patch ${PANEL}/rule-1`]: undefined,
  'get /news/@content-rules': placeRules,
  'patch /news/@content-rules': undefined,
};

const bodies = (request: ReturnType<typeof fakeRequest>, method: string) =>
  request.mock.calls
    .filter(([name]) => name === method)
    .map(([, , options]) => options?.data);

describe('createRestApiContentRulesDriver', () => {
  it("reads a rule, with the list's untranslated event", async () => {
    const result = await createRestApiContentRulesDriver(
      fakeRequest(routes),
    ).getRule('rule-1');

    expect(result).toMatchObject({
      event: 'Object modified',
      description: 'About news',
      isAssigned: true,
      conditions: [{ title: 'Type', summary: 'News Item', isEditable: true }],
      actions: [{ title: 'Delete', summary: '', isEditable: false }],
      places: [
        { path: '/', title: 'Welcome' },
        { path: '/news', title: 'News' },
      ],
    });
    expect(result.addableActions[0].schema.properties.message.default).toBe(
      'Caught &e at &c by &u',
    );
  });

  it('sends every option with a change, since the backend resets the others', async () => {
    const request = fakeRequest(routes);
    await createRestApiContentRulesDriver(request).updateRule('rule-1', {
      title: 'Renamed',
    });

    expect(bodies(request, 'patch')).toEqual([
      {
        title: 'Renamed',
        description: 'About news',
        enabled: true,
        stopExecuting: true,
        cascading: false,
      },
    ]);
  });

  it('includes subfolders without turning a paused rule on', async () => {
    const request = fakeRequest(routes);
    await createRestApiContentRulesDriver(request).updateAssignment(
      'rule-1',
      '/news',
      { subfolders: true },
    );

    expect(bodies(request, 'patch')).toEqual([
      { 'form.button.Bubble': true, rule_ids: ['rule-1'] },
      { 'form.button.Disable': true, rule_ids: ['rule-1'] },
    ]);
  });

  it("removes a new rule when it can't be put in its place", async () => {
    const request = fakeRequest({
      [`post ${PANEL}`]: { id: 'rule-9' },
      'post /news/@content-rules/rule-9': new Error('Unauthorized'),
      [`delete ${PANEL}/rule-9`]: undefined,
    });

    await expect(
      createRestApiContentRulesDriver(request).createRule({
        title: 'New',
        event: 'Object modified',
        place: '/news',
      }),
    ).rejects.toThrow('Unauthorized');
    expect(request).toHaveBeenCalledWith(
      'delete',
      `${PANEL}/rule-9`,
      undefined,
    );
  });

  it("reads a place's rules, and where the inherited ones are set", async () => {
    const request = fakeRequest({
      ...routes,
      'get /news': { '@id': `${SITE}/news` },
    });

    expect(
      await createRestApiContentRulesDriver(request).getPlaceRules('/news'),
    ).toEqual({
      assigned: [
        {
          id: 'rule-1',
          title: 'News',
          event: 'Object modified',
          ruleEnabled: true,
          enabled: false,
          subfolders: false,
        },
      ],
      inherited: [
        {
          id: 'rule-2',
          title: 'All',
          event: 'Object copied',
          enabled: true,
          from: '/',
        },
      ],
      available: [{ id: 'rule-3', title: 'Other' }],
    });
  });

  it.each([
    ['a rule', (id: string): [string, string] => [id, '/news']],
    [
      'a place',
      (path: string): [string, string] => ['rule-1', `/news/${path}`],
    ],
  ])("doesn't let %s climb to another service", async (_, args) => {
    const request = fakeRequest({});
    const driver = createRestApiContentRulesDriver(request);

    await expect(driver.assignRule(...args('..'))).rejects.toMatchObject({
      status: 400,
    });
    expect(request).not.toHaveBeenCalled();
  });
});

describe('toSitePath', () => {
  it.each([
    [SITE, '/'],
    [`${SITE}/`, '/'],
    [`${SITE}/news/a`, '/news/a'],
  ])('of %s is %s', (url, path) => {
    expect(toSitePath(url, SITE)).toBe(path);
    // As the URLs of services are, when the request has it.
    expect(toSitePath(url, `${SITE}/++api++`)).toBe(path);
  });
});
