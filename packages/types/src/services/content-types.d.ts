/**
 * Types of the `@content-types` service of plone.restapi
 * (plone/plone.restapi#2061): the settings of the content types.
 */

/** A value of a choice setting, as `@content-types` returns it. */
export interface ContentTypeTerm {
  token: string;
  title: string;
}

/** The workflow chain of a content type. */
export interface ContentTypeWorkflowChain {
  /** The IDs of the workflows of the chain, in order. The first one sets the state. */
  chain: string[];
  /** Whether the type uses the site's default workflow. */
  follows_default: boolean;
}

/** A content type with its settings. */
export interface ContentTypeSettings {
  '@id': string;
  id: string;
  title: string;
  /** The number of items of the type, including those the user can't view. */
  content_count: number;
  /**
   * The current values of the settings, keyed by field name. Add-ons can add
   * their own settings.
   */
  data: {
    title?: string;
    description?: string;
    global_allow?: boolean;
    allowed_content_types_mode?: ContentTypeTerm;
    allowed_content_types?: ContentTypeTerm[];
    searchable?: boolean;
    default_page?: boolean;
    in_navigation?: boolean;
    allow_discussion?: boolean;
    /** The behaviors, in order. Dexterity types only. */
    behaviors?: ContentTypeTerm[];
    versioning?: ContentTypeTerm;
    [field: string]: unknown;
  };
  /** The JSON schema of the settings. */
  schema: {
    fieldsets: Array<{ id: string; title: string; fields: string[] }>;
    properties: Record<string, Record<string, unknown>>;
    required: string[];
  };
  workflow: ContentTypeWorkflowChain;
}

export interface GetContentTypesResponse {
  '@id': string;
  items: ContentTypeSettings[];
  items_total: number;
}

export type GetContentTypeResponse = ContentTypeSettings;

export type CreateContentTypeResponse = ContentTypeSettings;

export interface GetContentTypeWorkflowResponse extends ContentTypeWorkflowChain {
  '@id': string;
}

/** The items of a content type in a state, and the state suggested for them. */
export interface WorkflowChangeState {
  /** The state of the current workflow, or `''` without a workflow. */
  id: string;
  count: number;
  /** The suggested state of the new workflow, or `null` without one. */
  suggested: string | null;
}

/** The planned change of a workflow, from a request with `dry_run`. */
export interface WorkflowChangePlan {
  workflow: string | null;
  current: string | null;
  states: WorkflowChangeState[];
  /** Items that a placeful workflow policy gives another workflow. */
  unaffected: number;
}

export type ContentTypeWorkflowPlanResponse = WorkflowChangePlan;

export interface ChangeContentTypeWorkflowResponse {
  workflow: string | null;
  follows_default: boolean;
  /** The number of items moved to a new state. */
  changed: number;
}
