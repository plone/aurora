/**
 * Types of the `@workflows` service of plone.restapi (plone/plone.restapi#2061):
 * the workflows that can be assigned to content types. The `@workflow`
 * service of an item is in `./workflow`.
 */
import type { WorkflowChangePlan } from './content-types';

/** Who can see items in a workflow state. */
export type WorkflowStateVisibility =
  'anyone' | 'members' | 'restricted' | 'unknown';

/** A workflow in the listing of `@workflows`. */
export interface WorkflowSummary {
  '@id': string;
  id: string;
  title: string;
  description: string;
  initial_state: string;
  /** The IDs of the states, in the order of the workflow. */
  states: string[];
}

export interface GetWorkflowsResponse {
  '@id': string;
  /** The default workflow, or `null` without one. */
  default: string | null;
  items: WorkflowSummary[];
}

export interface WorkflowDefinitionState {
  id: string;
  title: string;
  description: string;
  /** The IDs of the transitions leaving the state. */
  transitions: string[];
  visibility: WorkflowStateVisibility;
  /** The roles that have each permission the state manages. */
  permission_roles: Record<string, string[]>;
}

export interface WorkflowDefinitionTransition {
  id: string;
  title: string;
  description: string;
  new_state: string;
  guard: {
    permissions: string[];
    roles: string[];
    expression: string;
  };
}

/** A workflow with its states and transitions. */
export interface WorkflowDefinition extends Omit<WorkflowSummary, 'states'> {
  states: WorkflowDefinitionState[];
  transitions: WorkflowDefinitionTransition[];
  /** The content types that use it, including those following the default. */
  types: string[];
}

export type GetWorkflowDefinitionResponse = WorkflowDefinition;

export interface DefaultWorkflowPlanResponse extends WorkflowChangePlan {
  /** The content types following the default workflow. */
  types: string[];
}

export interface ChangeDefaultWorkflowResponse {
  default: string | null;
  /** The number of items moved to a new state. */
  changed: number;
}
