import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type {
  AssignmentChanges,
  ElementKind,
  ElementSettings,
  ElementValues,
  NewRule,
  PlaceRules,
  Rule,
  RuleAssignment,
  RuleChanges,
  RuleEvent,
  RulePlace,
  RulesSettings,
  RuleSummary,
  VocabularyTerm,
} from './types';

/** What a driver's backend supports beyond the basics. */
export interface ContentRulesCapabilities {
  /** `getSettings` and `updateSettings` are available. */
  siteSwitch: boolean;
}

export const NO_CONTENT_RULES_CAPABILITIES: ContentRulesCapabilities = {
  siteSwitch: false,
};

/**
 * How the content rules screens read and write their data. The screens never
 * call a backend themselves: every app passes a driver, and tests and
 * stories use the mock one. For plone.restapi, `createRestApiContentRulesDriver`
 * is that driver: Aurora runs it on the server, Volto in the browser.
 *
 * Conditions and actions have no id, only a position, so load the rule again
 * after changing them.
 */
export interface ContentRulesDriver {
  capabilities: ContentRulesCapabilities;

  listRules(): Promise<RuleSummary[]>;
  /** Every rule with its details, which takes longer than `listRules`. */
  listRuleDetails(): Promise<Rule[]>;
  getRule(id: string): Promise<Rule>;
  /** Creates a rule, turned off. Resolves with its id. */
  createRule(rule: NewRule): Promise<string>;
  updateRule(id: string, changes: RuleChanges): Promise<void>;
  deleteRule(id: string): Promise<void>;
  listEvents(): Promise<RuleEvent[]>;

  addElement(
    ruleId: string,
    kind: ElementKind,
    type: string,
    values: ElementValues,
  ): Promise<void>;
  getElement(
    ruleId: string,
    kind: ElementKind,
    index: number,
  ): Promise<ElementSettings>;
  updateElement(
    ruleId: string,
    kind: ElementKind,
    index: number,
    values: ElementValues,
  ): Promise<void>;
  moveElement(
    ruleId: string,
    kind: ElementKind,
    index: number,
    direction: 'up' | 'down',
  ): Promise<void>;
  deleteElement(
    ruleId: string,
    kind: ElementKind,
    index: number,
  ): Promise<void>;

  /** How the rule applies in each of its places. */
  listAssignments(ruleId: string): Promise<RuleAssignment[]>;
  assignRule(ruleId: string, path: string): Promise<void>;
  updateAssignment(
    ruleId: string,
    path: string,
    changes: AssignmentChanges,
  ): Promise<void>;
  moveAssignment(
    ruleId: string,
    path: string,
    direction: 'up' | 'down',
  ): Promise<void>;
  unassignRule(ruleId: string, path: string): Promise<void>;
  getPlaceRules(path: string): Promise<PlaceRules>;

  /** Folders that match the text, or the top-level ones without a text. */
  searchPlaces(text: string): Promise<RulePlace[]>;
  /** All the terms of a vocabulary, by its name. */
  getVocabulary(name: string): Promise<VocabularyTerm[]>;

  getSettings?(): Promise<RulesSettings>;
  updateSettings?(settings: RulesSettings): Promise<void>;
}

const ContentRulesDriverContext = createContext<ContentRulesDriver | null>(
  null,
);

export function ContentRulesDriverProvider({
  driver,
  children,
}: {
  driver: ContentRulesDriver;
  children?: ReactNode;
}) {
  return (
    <ContentRulesDriverContext.Provider value={driver}>
      {children}
    </ContentRulesDriverContext.Provider>
  );
}

/** The driver of the closest `ContentRulesDriverProvider`. */
export function useContentRulesDriver(): ContentRulesDriver {
  const driver = useContext(ContentRulesDriverContext);
  if (!driver) {
    throw new Error(
      'useContentRulesDriver must be used inside a ContentRulesDriverProvider',
    );
  }
  return driver;
}
