import type { StyleDefinition } from '../blocks';
import type { Brain, QuerystringParameter } from '../services';

/**
 * Map utility "type" to its method signature.
 * Extend via module augmentation:
 * declare module '@plone/types' { interface UtilityTypeMap { foo: (id: string) => string } }
 */
export interface UtilityTypeMap {
  validator: ValidatorUtility;
  transform: (data: any) => any;
  fieldFactoryInitialData: (intl: any) => Record<string, any>;
  fieldFactoryProperties: (intl: any) => Record<string, any>;
  styleFieldDefinition: StyleFieldDefinitionUtility;
  useQuerystringResults: UseQuerystringResultsUtility;
  fetchContentItem: FetchContentItemUtility;
}

export type ValidatorUtilityArgs = {
  /** The field's value. Validators only run on non-empty values. */
  value: any;
  /** The field's schema property. */
  field: Record<string, any>;
  /** The field's name in the form data. */
  fieldName: string;
  /** All the form's values, for validators that compare fields. */
  formData: any;
  /** Translates a message (i18next). */
  t: (key: string, options?: Record<string, unknown>) => string;
  /**
   * Translates a message descriptor (react-intl style), as validators
   * written for Volto expect.
   */
  formatMessage: (
    message: { id: string; defaultMessage?: string } | string,
    values?: Record<string, unknown>,
  ) => string;
};

/**
 * A field validator, registered as a `validator` utility and matched to
 * fields by its dependencies (`fieldType`, `widget`, `format`,
 * `behaviorName` + `fieldName`, or `blockType` + `fieldName`). Returns an
 * error message, or nothing if the value is valid.
 */
export type ValidatorUtility = (
  options: ValidatorUtilityArgs,
) => string | null | undefined;

export type StyleFieldDefinitionUtilityArgs = {
  data: Record<string, unknown>;
  container?: Record<string, unknown>;
  blockType?: string;
  fieldName: string;
};

export type StyleFieldDefinitionUtility = (
  options: StyleFieldDefinitionUtilityArgs,
) => readonly StyleDefinition[];

/**
 * A React hook that searches with a block's query, for the editor's live
 * preview of listing blocks. The CMS UI registers it as the `default`
 * `useQuerystringResults` utility.
 */
export type UseQuerystringResultsUtility = (
  querystring: QuerystringParameter | undefined,
) => {
  items: Brain[];
  total: number;
  loading: boolean;
  loaded: boolean;
};

/**
 * Looks up the item at a path of the site, with all its catalog metadata,
 * such as a teaser's target to refresh it. It resolves to `undefined` when
 * there's no item there. The CMS UI registers it as the `default`
 * `fetchContentItem` utility.
 */
export type FetchContentItemUtility = (
  path: string,
  signal?: AbortSignal,
) => Promise<Brain | undefined>;

type UtilityMethodFor<Type extends string> = Type extends keyof UtilityTypeMap
  ? UtilityTypeMap[Type]
  : (...args: any[]) => any;

export type Utility<Type extends string = string> = Record<
  string,
  { method: UtilityMethodFor<Type> }
>;

type UtilitiesByMap = {
  [Type in keyof UtilityTypeMap]: Utility<Type>;
};

export type UtilitiesConfig = UtilitiesByMap & Record<string, Utility>;
