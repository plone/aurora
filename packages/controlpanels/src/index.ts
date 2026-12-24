export {
  ControlPanelsProvider,
  useNavigate,
  useNavigationBlocker,
  useNotify,
  useTranslate,
} from './provider/ControlPanelsProvider';
export type {
  ControlPanelsProviderProps,
  NavigationBlocker,
  Notification,
  Notify,
  UseBlocker,
} from './provider/ControlPanelsProvider';
export {
  defineMessages,
  fallbackTranslate,
  interpolate,
  translationFromIntl,
} from './provider/messages';
export type {
  Message,
  MessageValues,
  Translate,
  TranslateFunction,
  TranslateOptions,
} from './provider/messages';

export {
  ContentTypesDriverProvider,
  NO_CAPABILITIES,
  useBehaviorMetadata,
  useContentTypesDriver,
  useStateColor,
} from './content-types/driver';
export type {
  ContentTypesCapabilities,
  ContentTypesDriver,
} from './content-types/driver';
export * from './content-types/types';
export {
  compareVisibility,
  suggestStateMapping,
} from './content-types/workflow/suggestStateMapping';
export {
  DEFAULT_STATE_COLORS,
  stateColor,
} from './content-types/workflow/stateColor';
export { createMockDriver } from './content-types/mock/createMockDriver';
export type { MockDriverOptions } from './content-types/mock/createMockDriver';
export type { MockData } from './content-types/mock/fixtures';

export {
  CONTENT_TYPES_BASE_PATH,
  contentTypeHref,
} from './content-types/paths';
export type { ContentTypeTab } from './content-types/paths';
export { isValidShortName, toShortName } from './content-types/shortName';
export { useDriverData } from './shared/useDriverData';
export type { DriverData } from './shared/useDriverData';
export { useDebouncedValue } from './shared/useDebouncedValue';
export { settleAll } from './shared/settleAll';
export type { SettleAllOptions, SettleAllResult } from './shared/settleAll';
export { messages as contentTypesMessages } from './content-types/messages';
export { ContentTypesList } from './content-types/components/ContentTypesList/ContentTypesList';
export type { ContentTypesListProps } from './content-types/components/ContentTypesList/ContentTypesList';
export { AddContentTypeDialog } from './content-types/components/AddContentTypeDialog/AddContentTypeDialog';
export type { AddContentTypeDialogProps } from './content-types/components/AddContentTypeDialog/AddContentTypeDialog';
export { DeleteContentTypesDialog } from './content-types/components/DeleteContentTypesDialog/DeleteContentTypesDialog';
export type { DeleteContentTypesDialogProps } from './content-types/components/DeleteContentTypesDialog/DeleteContentTypesDialog';
export { ContentTypePage } from './content-types/components/ContentTypePage/ContentTypePage';
export type { ContentTypePageProps } from './content-types/components/ContentTypePage/ContentTypePage';
export { SettingsTab } from './content-types/components/SettingsTab/SettingsTab';
export type { SettingsTabProps } from './content-types/components/SettingsTab/SettingsTab';
export { FieldsTab } from './content-types/components/FieldsTab/FieldsTab';
export type { FieldsTabProps } from './content-types/components/FieldsTab/FieldsTab';
export { FieldEditor } from './content-types/components/FieldsTab/FieldEditor';
export type { FieldEditorProps } from './content-types/components/FieldsTab/FieldEditor';
export { AddFieldDialog } from './content-types/components/FieldsTab/AddFieldDialog';
export type { AddFieldDialogProps } from './content-types/components/FieldsTab/AddFieldDialog';
export { AddFieldsetDialog } from './content-types/components/FieldsTab/AddFieldsetDialog';
export type { AddFieldsetDialogProps } from './content-types/components/FieldsTab/AddFieldsetDialog';
export * from './content-types/schemaEditing';
export * from './content-types/behaviorEditing';
export * from './content-types/behaviorMetadata';
export { BehaviorsTab } from './content-types/components/BehaviorsTab/BehaviorsTab';
export type { BehaviorsTabProps } from './content-types/components/BehaviorsTab/BehaviorsTab';
export { AddBehaviorsDialog } from './content-types/components/BehaviorsTab/AddBehaviorsDialog';
export type { AddBehaviorsDialogProps } from './content-types/components/BehaviorsTab/AddBehaviorsDialog';
export { FormPreview } from './content-types/components/BehaviorsTab/FormPreview';
export type { FormPreviewProps } from './content-types/components/BehaviorsTab/FormPreview';
export {
  changedSchema,
  changedSettings,
  toEditableSettings,
} from './content-types/editableSettings';
export type { EditableSettings } from './content-types/editableSettings';
export * from './content-types/workflow/workflowChange';
export { WorkflowTab } from './content-types/components/WorkflowTab/WorkflowTab';
export type { WorkflowTabProps } from './content-types/components/WorkflowTab/WorkflowTab';
export { ChangeWorkflowDialog } from './content-types/components/WorkflowTab/ChangeWorkflowDialog';
export type { ChangeWorkflowDialogProps } from './content-types/components/WorkflowTab/ChangeWorkflowDialog';
export {
  StateBadge,
  VISIBILITY_LABELS,
} from './content-types/components/WorkflowTab/StateBadge';
export {
  CONTROLPANELS_SCOPE,
  ControlPanelsScope,
} from './provider/ControlPanelsScope';
export * from './content-types/restapi/contentTypesService';
export * from './content-types/restapi/dexterityTypes';
export { createRestApiDriver } from './content-types/restapi/createRestApiDriver';
export { detectRestApi } from './shared/restapi/detectRestApi';
export type { RestApiBackend } from './shared/restapi/detectRestApi';
export { withQuery } from './shared/restapi/request';
export type { RestApiRequest } from './shared/restapi/request';

export { UndoDriverProvider, useUndoDriver } from './undo/driver';
export type { UndoDriver } from './undo/driver';
export type { Transaction } from './undo/types';
export { messages as undoMessages } from './undo/messages';
export { createMockUndoDriver } from './undo/mock/createMockUndoDriver';
export type { MockUndoDriverOptions } from './undo/mock/createMockUndoDriver';
export {
  createRestApiUndoDriver,
  toTransaction,
  type TransactionResponse,
} from './undo/restapi/createRestApiUndoDriver';
export { UndoControlPanel } from './undo/components/UndoControlPanel/UndoControlPanel';
export type { UndoControlPanelProps } from './undo/components/UndoControlPanel/UndoControlPanel';

/**
 * As a Plone Aurora add-on, the package brings its translations
 * (`src/locales`), and no configuration.
 */
export default function applyConfig<T>(config: T): T {
  return config;
}

export {
  ContentRulesDriverProvider,
  NO_CONTENT_RULES_CAPABILITIES,
  useContentRulesDriver,
} from './content-rules/driver';
export type {
  ContentRulesCapabilities,
  ContentRulesDriver,
} from './content-rules/driver';
export type * from './content-rules/types';
export {
  CONTENT_RULES_BASE_PATH,
  contentRuleHref,
} from './content-rules/paths';
export { messages as contentRulesMessages } from './content-rules/messages';
export { ruleStatus } from './content-rules/status';
export type { RuleStatus } from './content-rules/status';
export { createRestApiContentRulesDriver } from './content-rules/restapi/createRestApiContentRulesDriver';
export { createMockContentRulesDriver } from './content-rules/mock/createMockContentRulesDriver';
export type {
  MockContentRulesOptions,
  MockRule,
} from './content-rules/mock/createMockContentRulesDriver';
export { RulesList } from './content-rules/components/RulesList';
export type { RulesListProps } from './content-rules/components/RulesList';
export { RulePage } from './content-rules/components/RulePage';
export type { RulePageProps } from './content-rules/components/RulePage';
export { PlaceRulesPage } from './content-rules/components/PlaceRulesPage';
export type { PlaceRulesPageProps } from './content-rules/components/PlaceRulesPage';
