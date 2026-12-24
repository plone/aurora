import type { ContentRulesDriver } from '@plone/controlpanels';

type Check = (value: unknown) => boolean;

const text: Check = (value) => typeof value === 'string';
const name: Check = (value) => typeof value === 'string' && value !== '';
const index: Check = (value) => Number.isInteger(value) && Number(value) >= 0;
const object: Check = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const kind: Check = (value) => value === 'condition' || value === 'action';
const direction: Check = (value) => value === 'up' || value === 'down';

/** The driver's methods that the browser can call, with their arguments. */
const CALLS = {
  listRules: [],
  listRuleDetails: [],
  getRule: [name],
  createRule: [object],
  updateRule: [name, object],
  deleteRule: [name],
  listEvents: [],
  addElement: [name, kind, name, object],
  getElement: [name, kind, index],
  updateElement: [name, kind, index, object],
  moveElement: [name, kind, index, direction],
  deleteElement: [name, kind, index],
  listAssignments: [name],
  assignRule: [name, name],
  updateAssignment: [name, name, object],
  moveAssignment: [name, name, direction],
  unassignRule: [name, name],
  getPlaceRules: [name],
  searchPlaces: [text],
  getVocabulary: [name],
} satisfies Partial<Record<keyof ContentRulesDriver, Check[]>>;

export type ContentRulesMethod = keyof typeof CALLS;

export const CONTENT_RULES_METHODS = Object.keys(CALLS) as ContentRulesMethod[];

export interface ContentRulesCall {
  method: ContentRulesMethod;
  args: unknown[];
}

/** The call in a request's body, or `null` when it isn't a valid one. */
export function parseContentRulesCall(body: unknown): ContentRulesCall | null {
  if (!object(body)) return null;
  const { method, args = [] } = body as { method?: unknown; args?: unknown };
  const known = CONTENT_RULES_METHODS.find((entry) => entry === method);
  if (!known || !Array.isArray(args)) return null;
  const checks: Check[] = CALLS[known];
  return args.length === checks.length &&
    checks.every((check, position) => check(args[position]))
    ? { method: known, args }
    : null;
}
