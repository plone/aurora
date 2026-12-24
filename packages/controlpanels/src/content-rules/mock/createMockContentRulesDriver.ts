import type { ContentRulesCapabilities, ContentRulesDriver } from '../driver';
import type {
  ElementKind,
  ElementSchema,
  ElementType,
  ElementValues,
  Rule,
  RuleAssignment,
  RulePlace,
  VocabularyTerm,
} from '../types';
import elementTypes from './elementTypes.json';

const conditionTypes = elementTypes.conditions as unknown as ElementType[];
const actionTypes = elementTypes.actions as unknown as ElementType[];

interface MockElement {
  type: string;
  values: ElementValues;
}

/** A rule as the mock keeps it. */
export interface MockRule {
  id: string;
  title: string;
  description?: string;
  event: string;
  enabled: boolean;
  stop?: boolean;
  cascading?: boolean;
  conditions: MockElement[];
  actions: MockElement[];
  assignments: Array<Omit<RuleAssignment, 'title'>>;
}

export const MOCK_PLACES: RulePlace[] = [
  { path: '/', title: 'Welcome to Plone' },
  { path: '/news', title: 'News' },
  { path: '/news/archive', title: 'Archive' },
  { path: '/events', title: 'Events' },
  { path: '/intranet', title: 'Intranet' },
];

export const MOCK_RULES: MockRule[] = [
  {
    id: 'rule-1',
    title: 'Tell the press team about news',
    description: 'The press team shares each story on social media.',
    event: 'Workflow state changed',
    enabled: true,
    conditions: [
      {
        type: 'plone.conditions.PortalType',
        values: { check_types: ['News Item'] },
      },
      {
        type: 'plone.conditions.WorkflowState',
        values: { wf_states: ['published'] },
      },
    ],
    actions: [
      {
        type: 'plone.actions.Mail',
        values: {
          subject: 'Published: ${title}',
          source: '',
          recipients: 'press@example.com',
          exclude_actor: true,
          message: '${title} is online: ${absolute_url}',
        },
      },
      {
        type: 'plone.actions.Copy',
        values: { target_folder: '/news/archive' },
      },
    ],
    assignments: [
      { path: '/news', enabled: true, subfolders: true },
      { path: '/intranet', enabled: false, subfolders: false },
    ],
  },
  {
    id: 'rule-2',
    title: 'Keep a version of every change',
    event: 'Object modified',
    enabled: true,
    conditions: [],
    actions: [
      {
        type: 'plone.actions.Versioning',
        values: { comment: 'Saved by a rule' },
      },
    ],
    assignments: [{ path: '/', enabled: true, subfolders: true }],
  },
  {
    id: 'rule-3',
    title: 'Welcome new colleagues',
    event: 'User Logged in',
    enabled: true,
    conditions: [
      {
        type: 'plone.conditions.Group',
        values: { group_names: ['Site Administrators'] },
      },
    ],
    actions: [
      {
        type: 'plone.actions.Notify',
        values: { message: 'Welcome!', message_type: 'info' },
      },
    ],
    assignments: [],
  },
  {
    id: 'rule-4',
    title: 'Submit new events for review',
    event: 'Object added to this container',
    enabled: false,
    conditions: [
      {
        type: 'plone.conditions.PortalType',
        values: { check_types: ['Event'] },
      },
    ],
    actions: [],
    assignments: [{ path: '/events', enabled: true, subfolders: false }],
  },
];

const terms = (...entries: Array<[string, string]>): VocabularyTerm[] =>
  entries.map(([id, title]) => ({ id, title }));

const VOCABULARIES: Record<string, VocabularyTerm[]> = {
  'plone.app.vocabularies.ReallyUserFriendlyTypes': terms(
    ['Document', 'Page'],
    ['News Item', 'News Item'],
    ['Event', 'Event'],
    ['File', 'File'],
  ),
  'plone.app.vocabularies.WorkflowStates': terms(
    ['private', 'Private [private]'],
    ['pending', 'Pending review [pending]'],
    ['published', 'Published [published]'],
  ),
  'plone.app.vocabularies.WorkflowTransitions': terms(
    ['publish', 'Publish [publish]'],
    ['submit', 'Submit for publication [submit]'],
    ['reject', 'Send back [reject]'],
  ),
  'plone.app.vocabularies.Groups': terms(
    ['Administrators', 'Administrators'],
    ['Site Administrators', 'Site Administrators'],
  ),
  'plone.app.vocabularies.Roles': terms(
    ['Contributor', 'Contributor'],
    ['Editor', 'Editor'],
    ['Reviewer', 'Reviewer'],
  ),
};

const EVENTS = [
  'Comment added',
  'Comment removed',
  'Object added to this container',
  'Object copied',
  'Object modified',
  'Object removed from this container',
  'User Created',
  'User Logged in',
  'User Logged out',
  'User Removed',
  'Workflow state changed',
];

const typesOf = (kind: ElementKind) =>
  kind === 'condition' ? conditionTypes : actionTypes;

const EMPTY_SCHEMA: ElementSchema = {
  fieldsets: [],
  properties: {},
  required: [],
};

export interface MockContentRulesOptions {
  rules?: MockRule[];
  places?: RulePlace[];
  capabilities?: Partial<ContentRulesCapabilities>;
  /** Milliseconds each call takes. */
  latency?: number;
}

/** A content rules driver that keeps its data in memory. */
export function createMockContentRulesDriver({
  rules: initialRules = MOCK_RULES,
  places = MOCK_PLACES,
  capabilities,
  latency = 0,
}: MockContentRulesOptions = {}): ContentRulesDriver {
  const rules: MockRule[] = structuredClone(initialRules);
  const settings = { active: true };
  let created = rules.length;

  const answer = async <T>(value: T): Promise<T> => {
    if (latency) await new Promise((resolve) => setTimeout(resolve, latency));
    return structuredClone(value);
  };

  const find = (id: string) => {
    const rule = rules.find((entry) => entry.id === id);
    if (!rule)
      throw Object.assign(new Error(`No rule "${id}"`), { status: 404 });
    return rule;
  };
  const elements = (id: string, kind: ElementKind) =>
    kind === 'condition' ? find(id).conditions : find(id).actions;
  const titleOf = (path: string) =>
    places.find((place) => place.path === path)?.title ?? path;
  const assignmentOf = (id: string, path: string) => {
    const entry = find(id).assignments.find((place) => place.path === path);
    if (!entry) throw new Error(`"${id}" isn't assigned to ${path}`);
    return entry;
  };

  const toElement = (kind: ElementKind) => (element: MockElement) => {
    const type = typesOf(kind).find((entry) => entry.id === element.type);
    const values = Object.values(element.values).filter(
      (value) => value !== '' && typeof value !== 'boolean',
    );
    const title = type?.title ?? element.type;
    return {
      title,
      summary: values.length ? `${title}: ${values.flat().join(', ')}` : title,
      isEditable: Object.keys(type?.schema.properties ?? {}).length > 0,
    };
  };

  const toRule = (rule: MockRule): Rule => ({
    id: rule.id,
    title: rule.title,
    description: rule.description ?? '',
    event: rule.event,
    enabled: rule.enabled,
    isAssigned: rule.assignments.length > 0,
    stop: rule.stop ?? false,
    cascading: rule.cascading ?? false,
    conditions: rule.conditions.map(toElement('condition')),
    actions: rule.actions.map(toElement('action')),
    places: rule.assignments.map(({ path }) => ({
      path,
      title: titleOf(path),
    })),
    addableConditions: conditionTypes,
    addableActions: actionTypes,
  });

  const move = <T>(list: T[], index: number, direction: 'up' | 'down') => {
    const [item] = list.splice(index, 1);
    list.splice(index + (direction === 'up' ? -1 : 1), 0, item);
  };

  return {
    capabilities: { siteSwitch: false, ...capabilities },

    listRules: async () =>
      answer(
        rules.map(toRule).map((rule) => ({
          id: rule.id,
          title: rule.title,
          description: rule.description,
          event: rule.event,
          enabled: rule.enabled,
          isAssigned: rule.isAssigned,
        })),
      ),
    listRuleDetails: async () => answer(rules.map(toRule)),
    getRule: async (id) => answer(toRule(find(id))),
    createRule: async ({ place, ...rule }) => {
      const id = `rule-${++created}`;
      rules.push({
        ...rule,
        id,
        enabled: false,
        conditions: [],
        actions: [],
        assignments: place
          ? [{ path: place, enabled: true, subfolders: true }]
          : [],
      });
      return answer(id);
    },
    updateRule: async (id, changes) => {
      Object.assign(find(id), changes);
      return answer(undefined);
    },
    deleteRule: async (id) => {
      rules.splice(rules.indexOf(find(id)), 1);
      return answer(undefined);
    },
    listEvents: async () => answer(EVENTS.map((id) => ({ id, title: id }))),

    addElement: async (id, kind, type, values) => {
      elements(id, kind).push({ type, values });
      return answer(undefined);
    },
    getElement: async (id, kind, index) => {
      const element = elements(id, kind)[index];
      return answer({
        schema:
          typesOf(kind).find((entry) => entry.id === element.type)?.schema ??
          EMPTY_SCHEMA,
        values: element.values,
      });
    },
    updateElement: async (id, kind, index, values) => {
      elements(id, kind)[index].values = values;
      return answer(undefined);
    },
    moveElement: async (id, kind, index, direction) => {
      move(elements(id, kind), index, direction);
      return answer(undefined);
    },
    deleteElement: async (id, kind, index) => {
      elements(id, kind).splice(index, 1);
      return answer(undefined);
    },

    listAssignments: async (id) =>
      answer(
        find(id).assignments.map((place) => ({
          ...place,
          title: titleOf(place.path),
        })),
      ),
    assignRule: async (id, path) => {
      find(id).assignments.push({ path, enabled: true, subfolders: true });
      return answer(undefined);
    },
    updateAssignment: async (id, path, changes) => {
      Object.assign(assignmentOf(id, path), changes);
      return answer(undefined);
    },
    moveAssignment: async (id, path, direction) => {
      // The mock orders a place's rules as it orders the rules.
      const here = rules.filter((rule) =>
        rule.assignments.some((place) => place.path === path),
      );
      const other =
        here[here.indexOf(find(id)) + (direction === 'up' ? -1 : 1)];
      const [from, to] = [rules.indexOf(find(id)), rules.indexOf(other)];
      [rules[from], rules[to]] = [rules[to], rules[from]];
      return answer(undefined);
    },
    unassignRule: async (id, path) => {
      const rule = find(id);
      rule.assignments = rule.assignments.filter(
        (place) => place.path !== path,
      );
      return answer(undefined);
    },
    getPlaceRules: async (path) => {
      const assignedHere = (rule: MockRule) =>
        rule.assignments.find((place) => place.path === path);
      const above = (place: { path: string }) =>
        place.path !== path &&
        (place.path === '/' || path.startsWith(`${place.path}/`));
      return answer({
        assigned: rules.flatMap((rule) => {
          const place = assignedHere(rule);
          return place
            ? {
                id: rule.id,
                title: rule.title,
                event: rule.event,
                ruleEnabled: rule.enabled,
                enabled: place.enabled,
                subfolders: place.subfolders,
              }
            : [];
        }),
        inherited: rules
          .filter((rule) => !assignedHere(rule))
          .flatMap((rule) =>
            rule.assignments
              .filter((place) => place.subfolders && above(place))
              .map((place) => ({
                id: rule.id,
                title: rule.title,
                event: rule.event,
                enabled: rule.enabled && place.enabled,
                from: place.path,
              })),
          ),
        available: rules
          .filter((rule) => !assignedHere(rule))
          .map(({ id, title }) => ({ id, title })),
      });
    },

    searchPlaces: async (text) => {
      const query = text.trim().toLowerCase();
      return answer(
        places.filter(
          ({ path, title }) =>
            path !== '/' &&
            (query
              ? title.toLowerCase().includes(query)
              : path.lastIndexOf('/') === 0),
        ),
      );
    },
    getVocabulary: async (name) => answer(VOCABULARIES[name] ?? []),

    getSettings: async () => answer(settings),
    updateSettings: async (next) => {
      Object.assign(settings, next);
      return answer(undefined);
    },
  };
}
