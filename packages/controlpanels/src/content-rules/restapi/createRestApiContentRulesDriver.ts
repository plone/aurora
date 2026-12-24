import type { RestApiRequest } from '../../shared/restapi/request';
import { withQuery, wrapRequest } from '../../shared/restapi/request';
import { settleAll } from '../../shared/settleAll';
import { NO_CONTENT_RULES_CAPABILITIES } from '../driver';
import type { ContentRulesDriver } from '../driver';
import type {
  ElementKind,
  ElementSchema,
  ElementType,
  Rule,
  RuleAssignment,
  RuleSummary,
} from '../types';

const PANEL = '/@controlpanels/content-rules';

interface RuleListItem {
  id: string;
  title: string;
  description?: string | null;
  enabled: boolean;
  assigned: boolean;
  trigger: string;
}

interface RulePayload {
  '@id': string;
  id: string;
  title: string;
  description?: string | null;
  enabled: boolean;
  stop: boolean;
  cascading: boolean;
  event: string;
  conditions: ElementPayload[];
  actions: ElementPayload[];
  addable_conditions: ElementTypePayload[];
  addable_actions: ElementTypePayload[];
  assignments: Array<{ url: string; title: string }>;
}

interface ElementPayload {
  title: string;
  summary?: string | null;
  editview?: string | null;
}

interface ElementTypePayload {
  title: string;
  description?: string | null;
  addview: string;
  '@schema': ElementSchema;
}

interface PlacePayload {
  'content-rules': {
    assigned_rules: Array<{
      id: string;
      title: string;
      trigger: string;
      bubbles: boolean;
      enabled: boolean;
      global_enabled: boolean;
    }>;
    acquired_rules: Array<{
      id: string;
      title: string;
      trigger: string;
      enabled: boolean;
      url: string;
    }>;
    assignable_rules: Array<{ id: string; title: string }>;
  };
}

// The URLs of services keep the `++api++` of the request, the ones of content
// don't have it.
const pathname = (url: string) =>
  url
    .replace(/^https?:\/\/[^/]+/, '')
    .replace('/++api++', '')
    .replace(/\/+$/, '');

/** The path of a URL, relative to the site: `/` for the site itself. */
export function toSitePath(url: string, siteUrl: string): string {
  const path = pathname(url);
  const site = pathname(siteUrl);
  const inside = path === site || path.startsWith(`${site}/`);
  return (inside ? path.slice(site.length) : path) || '/';
}

/** One segment of a request's path, which can't climb to another service. */
function encodeSegment(segment: string): string {
  if (segment === '.' || segment === '..') {
    throw Object.assign(new Error(`Invalid path segment "${segment}"`), {
      status: 400,
    });
  }
  return encodeURIComponent(segment);
}

/** A place's path as part of a request. */
const placePath = (path: string) =>
  path
    .split('/')
    .filter(Boolean)
    .map((segment) => `/${encodeSegment(segment)}`)
    .join('');

const toSummary = (item: RuleListItem): RuleSummary => ({
  id: item.id,
  title: item.title,
  description: item.description ?? '',
  event: item.trigger,
  enabled: item.enabled,
  isAssigned: item.assigned,
});

/**
 * Without a translation, plone.restapi sends the id of this default as text.
 * It would be saved as the message to log.
 */
const UNTRANSLATED: Record<string, string> = {
  text_contentrules_logger_message: 'Caught &e at &c by &u',
};

const toElementType = (type: ElementTypePayload): ElementType => ({
  id: type.addview,
  title: type.title,
  description: type.description ?? '',
  schema: {
    ...type['@schema'],
    properties: Object.fromEntries(
      Object.entries(type['@schema'].properties).map(([name, field]) => [
        name,
        typeof field.default === 'string' && UNTRANSLATED[field.default]
          ? { ...field, default: UNTRANSLATED[field.default] }
          : field,
      ]),
    ),
  },
});

const toElement = (element: ElementPayload) => ({
  title: element.title,
  summary: element.summary ?? '',
  isEditable: !!element.editview,
});

/** `summary` has the event's id: the rule itself has its translated title. */
function toRule(rule: RulePayload, summary: RuleSummary): Rule {
  const siteUrl = rule['@id'].split('/@controlpanels')[0];
  return {
    ...summary,
    title: rule.title,
    description: rule.description ?? '',
    enabled: rule.enabled,
    stop: rule.stop,
    cascading: rule.cascading,
    conditions: rule.conditions.map(toElement),
    actions: rule.actions.map(toElement),
    addableConditions: rule.addable_conditions.map(toElementType),
    addableActions: rule.addable_actions.map(toElementType),
    places: rule.assignments.map(({ url, title }) => ({
      path: toSitePath(url, siteUrl),
      title,
    })),
  };
}

/**
 * The content rules driver for plone.restapi. `send` makes the requests,
 * with the user's credentials.
 *
 * It uses `@controlpanels/content-rules` for the rules, and `@content-rules`
 * of each folder for where they run.
 */
export function createRestApiContentRulesDriver(
  send: RestApiRequest,
): ContentRulesDriver {
  const request = wrapRequest(send);

  const rulePath = (id: string) => `${PANEL}/${encodeSegment(id)}`;
  const elementPath = (id: string, kind: ElementKind, index: number) =>
    `${rulePath(id)}/${kind}/${index}`;
  const assignmentsPath = (path: string) => `${placePath(path)}/@content-rules`;

  const listRules = async () => {
    const panel = await request<{ items: RuleListItem[][] }>('get', PANEL);
    return panel.items.flat().map(toSummary);
  };

  const getPayload = (id: string) => request<RulePayload>('get', rulePath(id));

  const getRule = async (id: string) => {
    const [rule, summaries] = await Promise.all([getPayload(id), listRules()]);
    const summary = summaries.find((entry) => entry.id === id);
    if (!summary) {
      throw Object.assign(new Error(`No rule "${id}"`), { status: 404 });
    }
    return toRule(rule, summary);
  };

  const getAssigned = async (path: string) =>
    (await request<PlacePayload>('get', assignmentsPath(path)))[
      'content-rules'
    ];

  const patchPlace = (path: string, data: Record<string, unknown>) =>
    request<void>('patch', assignmentsPath(path), { data });

  return {
    capabilities: NO_CONTENT_RULES_CAPABILITIES,

    listRules,
    getRule,

    listRuleDetails: async () => {
      const { succeeded } = await settleAll(
        await listRules(),
        async (summary) => toRule(await getPayload(summary.id), summary),
      );
      return succeeded.map(({ value }) => value);
    },

    createRule: async ({ title, description, event, place }) => {
      const { id } = await request<{ id: string }>('post', PANEL, {
        data: {
          title,
          description: description ?? '',
          event,
          enabled: false,
          stop: false,
          cascading: false,
        },
      });
      if (place) {
        try {
          await request('post', `${assignmentsPath(place)}/${id}`);
        } catch (error) {
          // Don't leave a rule behind that the user was told isn't there.
          await request('delete', rulePath(id)).catch(() => {});
          throw error;
        }
      }
      return id;
    },

    updateRule: async (id, changes) => {
      // plone.restapi turns off every option the request leaves out.
      const rule = await getPayload(id);
      const next = { ...rule, ...changes };
      await request('patch', rulePath(id), {
        data: {
          title: next.title,
          description: next.description ?? '',
          enabled: next.enabled,
          stopExecuting: next.stop,
          cascading: next.cascading,
        },
      });
    },

    deleteRule: async (id) => {
      await request('delete', rulePath(id));
    },

    listEvents: async () => {
      const { items } = await request<{
        items: Array<{ token: string; title: string }>;
      }>(
        'get',
        withQuery('/@vocabularies/plone.contentrules.events', [['b_size', -1]]),
      );
      return items.map(({ token, title }) => ({ id: token, title }));
    },

    addElement: async (ruleId, kind, type, values) => {
      await request('post', `${rulePath(ruleId)}/${kind}`, {
        data: { ...values, type },
      });
    },

    getElement: async (ruleId, kind, index) => {
      const element = await request<
        { '@schema': ElementSchema } & Record<string, unknown>
      >('get', elementPath(ruleId, kind, index));
      const schema = element['@schema'];
      return {
        schema,
        values: Object.fromEntries(
          Object.keys(schema.properties).map((name) => [name, element[name]]),
        ),
      };
    },

    updateElement: async (ruleId, kind, index, values) => {
      await request('patch', elementPath(ruleId, kind, index), {
        data: values,
      });
    },

    moveElement: async (ruleId, kind, index, direction) => {
      await request('patch', elementPath(ruleId, kind, index), {
        data: { 'form.button.Move': `_move_${direction}` },
      });
    },

    deleteElement: async (ruleId, kind, index) => {
      await request('delete', elementPath(ruleId, kind, index));
    },

    listAssignments: async (ruleId) => {
      const { places } = await getRule(ruleId);
      const { succeeded, failed } = await settleAll(
        places,
        async (place): Promise<RuleAssignment | null> => {
          const { assigned_rules } = await getAssigned(place.path);
          const entry = assigned_rules.find(({ id }) => id === ruleId);
          return entry
            ? { ...place, enabled: entry.enabled, subfolders: entry.bubbles }
            : null;
        },
      );
      if (failed.length) throw failed[0].error;
      return succeeded.flatMap(({ value }) => value ?? []);
    },

    assignRule: async (ruleId, path) => {
      await request(
        'post',
        `${assignmentsPath(path)}/${encodeSegment(ruleId)}`,
      );
    },

    updateAssignment: async (ruleId, path, { enabled, subfolders }) => {
      const rule_ids = [ruleId];
      let active = enabled;
      if (subfolders !== undefined) {
        // Plone also activates the rule here when it includes subfolders.
        if (subfolders && active === undefined) {
          const { assigned_rules } = await getAssigned(path);
          active = assigned_rules.find(({ id }) => id === ruleId)?.enabled;
        }
        await patchPlace(path, {
          [`form.button.${subfolders ? 'Bubble' : 'NoBubble'}`]: true,
          rule_ids,
        });
      }
      if (active !== undefined) {
        await patchPlace(path, {
          [`form.button.${active ? 'Enable' : 'Disable'}`]: true,
          rule_ids,
        });
      }
    },

    moveAssignment: async (ruleId, path, direction) => {
      await patchPlace(path, {
        operation: `move_${direction}`,
        rule_id: ruleId,
      });
    },

    unassignRule: async (ruleId, path) => {
      await request('delete', assignmentsPath(path), {
        data: { rule_ids: [ruleId] },
      });
    },

    getPlaceRules: async (path) => {
      // The site's URL, to tell the paths of the folders above.
      const [rules, panel] = await Promise.all([
        getAssigned(path),
        request<{ '@id': string }>('get', placePath(path) || '/'),
      ]);
      const own = placePath(path);
      const url = decodeURI(panel['@id'].replace(/\/+$/, ''));
      const siteUrl = url.slice(0, url.length - decodeURIComponent(own).length);
      return {
        assigned: rules.assigned_rules.map((rule) => ({
          id: rule.id,
          title: rule.title,
          event: rule.trigger,
          ruleEnabled: rule.global_enabled,
          enabled: rule.enabled,
          subfolders: rule.bubbles,
        })),
        inherited: rules.acquired_rules.map((rule) => ({
          id: rule.id,
          title: rule.title,
          event: rule.trigger,
          enabled: rule.enabled,
          from: toSitePath(
            rule.url.replace(/\/@@manage-content-rules$/, ''),
            siteUrl,
          ),
        })),
        available: rules.assignable_rules.map(({ id, title }) => ({
          id,
          title,
        })),
      };
    },

    searchPlaces: async (text) => {
      const words = text.replace(/[()*?"]/g, ' ').trim();
      const result = await request<{
        '@id': string;
        items: Array<{ '@id': string; title: string }>;
      }>(
        'get',
        withQuery('/@search', [
          ['is_folderish', true],
          ['b_size', 20],
          words ? ['SearchableText', `${words}*`] : ['path.depth', 1],
        ]),
      );
      const siteUrl = result['@id'].split('/@search')[0];
      return result.items
        .map((item) => ({
          path: toSitePath(item['@id'], siteUrl),
          title: item.title,
        }))
        .filter((place) => place.path !== '/');
    },

    getVocabulary: async (name) => {
      const { items } = await request<{
        items: Array<{ token: string; title: string }>;
      }>(
        'get',
        withQuery(`/@vocabularies/${encodeSegment(name)}`, [['b_size', -1]]),
      );
      return items.map(({ token, title }) => ({ id: token, title }));
    },
  };
}
