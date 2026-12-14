import type { DefineComponent, Plugin } from "vue";
import type { YayawTableProps } from "./types";

export { useTableData } from "./composables/use-table-data";
export { useTableState } from "./composables/use-table-state";
export * from "./config";
export * from "./core";
export type {
  DisplayModeRenderContext,
  DisplayModeRenderer,
  DisplayModeRenderers,
  DisplayModeSettingsContext,
} from "./display-mode-renderer";
export * from "./translations";
export * from "./types";

export declare const YayawDataTable: DefineComponent<YayawTableProps>;
export declare const DataTable: typeof YayawDataTable;
export declare const CatalogueForm: DefineComponent;
/** Confirmation of a row or bulk action: parameters, precheck, per-row result and retry. */
export declare const ActionRunDialog: DefineComponent;
export interface ActionRunOutcome {
  results?: import("./bulk-operations").BulkRowResult[];
  error?: string;
}
/** Standalone form (no table state), e.g. on a public route. */
export declare const YayawTableForm: DefineComponent;
export {
  type Condition,
  type ConditionField,
  type ConditionFieldType,
  type ConditionGroup,
  type ConditionOperator,
  type ConditionValue,
  evaluateForm,
  type FormEvaluation,
  type FormRule,
  type FormRuleAction,
  normalizeRules,
  type RuleIssue,
  validateRules,
} from "./form-conditions";
export {
  formLocaleTag,
  normalizeFormText,
  resolveFormText,
} from "./form-text";
export {
  type AcceptedPublicFormResponse,
  acceptFormHiddenFields,
  acceptPublicFormResponse,
  type BuildPublicFormSnapshotInput,
  buildPublicFormSnapshot,
  collectFormHiddenFields,
  evaluateFormView,
  type FormColumn,
  type FormConsentLink,
  type FormConsentQuestion,
  type FormConsentRecord,
  type FormDraft,
  type FormHiddenField,
  type FormHiddenSource,
  type FormItem,
  type FormLayout,
  type FormLinkActions,
  type FormLinkStatus,
  type FormPageContext,
  type FormProgress,
  type FormQuestion,
  type FormResponseMetadata,
  type FormSectionBreak,
  type FormSubmitMeta,
  type FormSubmitResult,
  type FormText,
  type FormViewSettings,
  formPageContext,
  formSettingsFromView,
  type PublicFormAcceptance,
  type PublicFormResponseInput,
  type PublicFormSnapshot,
  publicFormSnapshot,
  withFormServerContext,
} from "./form-view";
export declare const formRenderer: import("./display-mode-renderer").DisplayModeRenderer;
export declare const feedRenderer: import("./display-mode-renderer").DisplayModeRenderer;

export declare const fileTreeRenderer: import("./display-mode-renderer").DisplayModeRenderer;

// Bulk edit and actions: operations, plan, run and precheck (shared with Vue).
export {
  applyBulkOperation,
  BULK_CONFIRM_ABOVE,
  BULK_OPERATIONS,
  type BulkApplyOptions,
  type BulkConfirmReason,
  type BulkEditPlan,
  type BulkFieldConfig,
  type BulkFieldOperation,
  type BulkFieldSetting,
  type BulkFindReplace,
  type BulkOperationId,
  type BulkPlanChange,
  type BulkPlanRow,
  type BulkPrecheck,
  type BulkPrecheckRow,
  type BulkRowChange,
  type BulkRowResult,
  type BulkSwap,
  type BulkUpdateAdapter,
  type BulkUpdateResponse,
  type BulkValueSummary,
  bulkActionRowResults,
  bulkConfirmReasons,
  bulkEditorWords,
  bulkFieldOperations,
  bulkFindReplaceOf,
  bulkItemCounts,
  bulkOperationFieldOf,
  bulkPlanChanges,
  bulkPrecheck,
  bulkSwapOf,
  bulkUndoChanges,
  planBulkEdit,
  runBulkChanges,
  sameBulkItem,
  shiftBulkDate,
  summarizeBulkValues,
} from "./bulk-operations";
export type {
  CellActionDefinition,
  CellActionReveal,
} from "./cell-actions";
export { default as RecordDetails } from "./components/details/RecordDetails.vue";
export {
  type FeedBodyRenderer,
  type FeedDateDisplay,
  type FeedDensity,
  type FeedTableSettings,
  type FeedViewSettings,
  formatFeedRelativeDate,
  normalizeFeedViewConfig,
} from "./feed-view";
export type {
  FileTreeActions,
  FileTreeHooks,
  FileTreeMoveInput,
  FileTreeMoveResult,
  FileTreeTableConfig,
  FileTreeViewSettings,
} from "./filetree-model";
export {
  type AvatarConfig,
  type AvatarOption,
  type AvatarShape,
  avatarHue,
  avatarInitials,
  initialsAvatar,
} from "./initials-avatar";
export {
  arrangeKanbanLanes,
  type KanbanLaneSettings,
  type KanbanLanes,
  mergeKanbanLanes,
  normalizeKanbanLanes,
} from "./kanban-lanes";
export type {
  DetailActivity,
  DetailField,
  DetailHeaderAction,
  DetailPresentation,
  DetailRevertHandler,
  DetailSection,
  RecordDetailsConfig,
} from "./record-details";
// Tag catalogs (`actions.tags`): shared helpers a host can use on its server.
export {
  applyTagPatch,
  isTagPatch,
  mergeTagValue,
  normalizeTagList,
  type ResolvedTagColumn,
  removeTagValue,
  resolveTagColumn,
  type TableTag,
  type TableTagActions,
  type TableTagAnswer,
  type TableTagCreateInput,
  type TableTagMergeInput,
  type TableTagRemoveInput,
  type TableTagScope,
  type TableTagUpdateInput,
  type TagBulkMode,
  type TagColumnConfig,
  type TagColumnInput,
  type TagPatch,
  tagColumnsOf,
  tagLabels,
  tagOptions,
  tagUsageCounts,
  tagUsageRequest,
} from "./tag-catalog";
export {
  TAG_COLOR_NAMES,
  type TagColorName,
  tagColorValue,
} from "./tag-colors";
export {
  isTagTone,
  TAG_TONES,
  type TagActionDefinition,
  type TagItem,
  type TagTone,
  tagItemAppearance,
} from "./tag-items";
export declare const GalleryView: DefineComponent;
export declare const KanbanView: DefineComponent;
export declare const YayawTablePlugin: Plugin;
export default YayawTablePlugin;

export type { TableActivityRecord } from "./activity-shortcuts";
export type {
  TableGalleryMediaConfig,
  TableGalleryPreviewSize,
  TableMediaSource,
} from "./media-contract";
export { createMemoryPlanningAdapter } from "./planning/adapter";
export { calculatePlanning, resolvedPlanningSnapshot } from "./planning/engine";
export {
  type PlanningFormatters,
  planningFormatters,
} from "./planning/format";
export {
  PLANNING_LABEL_KEYS,
  type PlanningSurfaceLabels,
  planningLabelOverrides,
  planningLabels,
} from "./planning/labels";
export {
  type PlanningRowAdapter,
  planningTasksFromRows,
} from "./planning/rows";
export {
  canDeriveRowsPlanning,
  createRowsPlanningAdapter,
  type RowsPlanningAdapterOptions,
} from "./planning/rows-adapter";
export {
  createPlanningTransactions,
  type PlanningTransactionOptions,
} from "./planning/transactions";
export type * from "./planning/types";
export type {
  RecordPresentation,
  RecordPresentationConfig,
} from "./record-presentation";
