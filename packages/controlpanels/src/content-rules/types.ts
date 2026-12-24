/**
 * The content rules control panel's data model: what the screens show and
 * edit. It is not a backend payload: drivers translate.
 */

/** A rule, as the backend's list of rules gives it. */
export interface RuleSummary {
  id: string;
  title: string;
  description: string;
  /** What starts the rule: the id of a `RuleEvent`. */
  event: string;
  enabled: boolean;
  /** Whether it's assigned to at least one place. */
  isAssigned: boolean;
}

/** A folder, or the whole site, where a rule can run. */
export interface RulePlace {
  /** Relative to the site, e.g. `/news`. The site itself is `/`. */
  path: string;
  title: string;
}

/** Conditions decide whether a rule runs, actions are what it does. */
export type ElementKind = 'condition' | 'action';

/** A condition or an action of a rule. Its position is its identity. */
export interface RuleElement {
  title: string;
  /** What it does, with its settings, e.g. "Content types are: Page". */
  summary: string;
  /** Whether it has settings. */
  isEditable: boolean;
}

export interface ElementField {
  title: string;
  description?: string;
  type?: string;
  widget?: string;
  factory?: string;
  default?: unknown;
  /** The values of a fixed list of choices, with their titles. */
  choices?: Array<[string, string | null]>;
  /** The vocabulary with the choices. */
  vocabulary?: { '@id': string };
  items?: { vocabulary?: { '@id': string } };
}

/** The settings of a condition or action, as a JSON schema. */
export interface ElementSchema {
  fieldsets: Array<{ id: string; title: string; fields: string[] }>;
  properties: Record<string, ElementField>;
  required: string[];
}

/** A kind of condition or action that can be added to a rule. */
export interface ElementType {
  id: string;
  title: string;
  description: string;
  schema: ElementSchema;
}

export type ElementValues = Record<string, unknown>;

/** A condition's or action's settings, with their schema. */
export interface ElementSettings {
  schema: ElementSchema;
  values: ElementValues;
}

export interface Rule extends RuleSummary {
  /** No other rule runs after this one. */
  stop: boolean;
  /** What this rule's actions do can start other rules. */
  cascading: boolean;
  conditions: RuleElement[];
  actions: RuleElement[];
  places: RulePlace[];
  addableConditions: ElementType[];
  addableActions: ElementType[];
}

export interface NewRule {
  title: string;
  description?: string;
  event: string;
  /** The path of the place to assign it to. */
  place?: string;
}

export type RuleChanges = Partial<
  Pick<Rule, 'title' | 'description' | 'enabled' | 'stop' | 'cascading'>
>;

export interface RuleEvent {
  id: string;
  title: string;
}

/** How a rule applies in one of its places. */
export interface RuleAssignment extends RulePlace {
  enabled: boolean;
  /** Whether it also applies to what is in the folders inside. */
  subfolders: boolean;
}

export type AssignmentChanges = Partial<
  Pick<RuleAssignment, 'enabled' | 'subfolders'>
>;

/** A rule assigned to a place, seen from the place. */
export interface AssignedRule {
  id: string;
  title: string;
  event: string;
  /** Whether the rule itself is on. */
  ruleEnabled: boolean;
  /** Whether it's active in this place. */
  enabled: boolean;
  subfolders: boolean;
}

/** A rule that applies to a place because a folder above has it. */
export interface InheritedRule {
  id: string;
  title: string;
  event: string;
  enabled: boolean;
  /** The path of the folder above. */
  from: string;
}

/** The rules of a place. */
export interface PlaceRules {
  /** In the order they run. */
  assigned: AssignedRule[];
  inherited: InheritedRule[];
  /** Rules that can be added. */
  available: Array<{ id: string; title: string }>;
}

export interface VocabularyTerm {
  id: string;
  title: string;
}

/** The settings of content rules as a whole. */
export interface RulesSettings {
  /** Off: no rule runs anywhere on the site. */
  active: boolean;
}
