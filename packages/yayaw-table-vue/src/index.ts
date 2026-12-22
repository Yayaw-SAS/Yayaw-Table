import type { App, Plugin } from "vue";
import YayawDataTableComponent from "./components/YayawDataTable.vue";
import "./styles.css";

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
export {
  type CellActionDefinition,
  type CellActionPlacement,
  type CellActionReveal,
  cellCopyText,
  resolveCellActions,
} from "./cell-actions";
export {
  type ActionRunOutcome,
  default as ActionRunDialog,
} from "./components/bulk/ActionRunDialog.vue";
export { default as RecordDetails } from "./components/details/RecordDetails.vue";
export { default as CatalogueForm } from "./components/forms/CatalogueForm.vue";
export { default as GalleryView } from "./components/gallery/GalleryView.vue";
export { default as KanbanView } from "./components/kanban/KanbanView.vue";
// Inline editing: the panel editor outside a table, its contract and grid helpers.
export { default as InlineEditField } from "./components/table/InlineEditField.vue";
export {
  default as DataTable,
  default as YayawDataTable,
} from "./components/YayawDataTable.vue";
export {
  type UseFieldEditorInput,
  useFieldEditor,
  useFieldLabel,
} from "./composables/use-field-editor";
export {
  isTopLayer,
  provideLayerSurface,
  useLayerContainer,
  useLayerDepth,
  useLayerEntry,
  useLayerTarget,
  useLayerZIndex,
} from "./composables/use-layer";
export { useTableData } from "./composables/use-table-data";
export { useTableState } from "./composables/use-table-state";
export * from "./config";
export * from "./core";
// Filter tokens (relative dates, `$viewer`): helpers a host can use on its server.
export {
  type CalendarDayRange,
  isRelativeDateToken,
  localeWeekStart,
  RELATIVE_DATE_CHOICES,
  RELATIVE_DATE_TOKENS,
  type RelativeDateContext,
  type RelativeDateToken,
  relativeDateLabel,
  resolveRelativeDate,
  resolveRelativeDateRule,
} from "./date-filter-days";
export type {
  DisplayModeRenderContext,
  DisplayModeRenderer,
  DisplayModeRenderers,
  DisplayModeSettingsContext,
} from "./display-mode-renderer";
export {
  type FacetColumn,
  type FacetColumnSettings,
  type FacetCounts,
  type FacetEntry,
  type FacetKind,
  facetAggregateParams,
  facetCountParams,
  loadFacetCounts,
  resolveFacets,
  type TableFacetsConfig,
  toggleFacetValue,
} from "./facets-model";
export { feedRenderer } from "./feed/feed-renderer";
export {
  type FeedBodyRenderer,
  type FeedDateDisplay,
  type FeedDensity,
  type FeedTableSettings,
  type FeedViewSettings,
  formatFeedRelativeDate,
  normalizeFeedViewConfig,
} from "./feed-view";
export {
  defaultFieldLabel,
  type FieldEditorKind,
  type FieldEditorSpec,
  type FieldEditorSurface,
  type FieldKitColumn,
  type FieldLabelKey,
  type FieldParseResult,
  type FieldTranslate,
  fieldLabel,
  type ResolveFieldEditorInput,
  resolveFieldEditor,
  translationLookup,
} from "./field-kit";
export { default as DateInput } from "./field-kit/DateInput.vue";
export { default as FormattedInput } from "./field-kit/FormattedInput.vue";
export { default as ChoicesEditor } from "./field-kit/types/ChoicesEditor.vue";
export { default as DateTypeEditor } from "./field-kit/types/DateTypeEditor.vue";
export { default as FieldTypeEditor } from "./field-kit/types/FieldTypeEditor.vue";
export { default as FieldTypeInlinePanel } from "./field-kit/types/FieldTypeInlinePanel.vue";
export { default as FieldTypeValue } from "./field-kit/types/FieldTypeValue.vue";
export { default as FileEditor } from "./field-kit/types/FileEditor.vue";
export { default as ImagePreview } from "./field-kit/types/ImagePreview.vue";
export { default as InferUrlEditor } from "./field-kit/types/InferUrlEditor.vue";
export { default as NumberTypeEditor } from "./field-kit/types/NumberTypeEditor.vue";
export { default as RichOptionLabel } from "./field-kit/types/RichOptionLabel.vue";
export { default as RichTextEditor } from "./field-kit/types/RichTextEditor.vue";
export { default as TextTypeEditor } from "./field-kit/types/TextTypeEditor.vue";
export { default as TimeZonePicker } from "./field-kit/types/TimeZonePicker.vue";
export {
  describedByIds,
  type FieldTypeEditorBaseProps,
  type FieldTypeEditorProps,
  type FieldTypeLanguage,
  provideFieldTypeLanguage,
  useFieldTypeLabel,
  useFieldTypeLanguage,
  usePartSpec,
} from "./field-kit/types/use-field-type";
export {
  type FileLibraryLoader,
  type FileUploadAction,
  type FileValue,
  fileAccepted,
  fileNameOf,
  fileProblem,
  fileValues,
  flagEmoji,
  formatFileSize,
  insertAtCursor,
  isImageFile,
  KEY_VALUE_KINDS,
  type KeyValueEntry,
  type KeyValueKind,
  keyValueCoerce,
  keyValueEntries,
  keyValueKind,
  keyValueRecord,
  makePrimary,
  moveItem,
  newKeyValueEntry,
  type PastedItemCheck,
  type PastedListOptions,
  type PastedListResult,
  parsePastedList,
  pastedItemValid,
  type RichOptionParts,
  renderTemplate,
  richOptionParts,
  type TemplatePart,
  type TemplateVariable,
  templateToken,
  templateVariablesIn,
  unknownTemplateVariables,
} from "./field-types/collections";
export {
  type FieldTypeLabelFn,
  type FieldTypeLabelKey,
  fieldTypeLabel,
  fieldTypeLabels,
  isFieldTypeLabelKey,
} from "./field-types/labels";
// Field types: one declaration per type (money, ranges, files, rich text…).
export {
  colorCss,
  colorName,
  colorSwatches,
  dateRangeParts,
  exportFieldTypeValue,
  FIELD_TYPE_IDS,
  type FieldKitDefinitionLike,
  type FieldKitEditorId,
  type FieldTypeChoice,
  type FieldTypeContext,
  type FieldTypeDefinition,
  type FieldTypeFilter,
  type FieldTypeFormFieldLike,
  type FieldTypeId,
  type FieldTypeImportResult,
  type FieldTypeOptions,
  fieldKitEditor,
  fieldTypeDefinition,
  fieldTypeFilter,
  fieldTypeFilterValue,
  fieldTypeFormCheck,
  fieldTypeIsEmpty,
  fieldTypeText,
  filterScalar,
  formatDayRange,
  formatMoney,
  formatZonedDateTime,
  hasRichOptions,
  imageUrlOf,
  importFieldTypeValue,
  isFieldType,
  measureParts,
  measureStoresUnit,
  moneyParts,
  moneyStoresCurrency,
  normalizeHexColor,
  parseMoneyText,
  parseTypedNumber,
  priceOrPercentParts,
  rangeParts,
  safeFileUrl,
  THEME_COLOR_SWATCHES,
  typeChoices,
  type UrlInferAction,
  unitLabel,
  validateFieldType,
  zonedDateTimeParts,
} from "./field-types/registry";
export {
  decodeEntities,
  escapeHtml,
  markdownToRichText,
  type RichTextFormat,
  richTextHtml,
  richTextPlain,
  richTextToMarkdown,
  richTextValue,
  safeLinkHref,
  sanitizeRichText,
} from "./field-types/rich-text";
export {
  formatOffset,
  isTimeZone,
  resolveZonedTime,
  searchTimeZones,
  timeZoneIds,
  timeZoneLabel,
  type ZonedTimeResolution,
  zonedParts,
  zoneOffsetMinutes,
} from "./field-types/zoned-time";
export { fileTreeRenderer } from "./filetree/filetree-renderer";
export type {
  FileTreeActions,
  FileTreeHooks,
  FileTreeMoveInput,
  FileTreeMoveResult,
  FileTreeTableConfig,
  FileTreeTableOptions,
  FileTreeViewSettings,
} from "./filetree-model";
export {
  type FolderDirectory,
  type FolderEntry,
  folderChoiceOf,
  loadFolderDirectory,
  toggleFolderChoice,
} from "./folder-directory";
export { formRenderer } from "./form/form-renderer";
export { default as YayawTableForm } from "./form/YayawTableForm.vue";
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
export {
  type AvatarConfig,
  type AvatarOption,
  type AvatarShape,
  avatarHue,
  avatarInitials,
  initialsAvatar,
} from "./initials-avatar";
export {
  createInlineUndoStack,
  INLINE_PANEL_MIN_WIDTH,
  type InlineBatchItem,
  type InlineEditBehavior,
  type InlineLabelKey,
  inlineCellKeyAction,
  inlineEditorKeyAction,
  inlineLabel,
  parseClipboardColumn,
  parseInlineText,
  resolveInlineEditBehavior,
  summarizeInlineBatch,
} from "./inline-edit";
export {
  adjacentInlineCell,
  type InlineCellHandle,
  planInlineFill,
  planInlinePaste,
} from "./inline-grid";
export {
  arrangeKanbanLanes,
  type KanbanLaneSettings,
  type KanbanLanes,
  mergeKanbanLanes,
  normalizeKanbanLanes,
} from "./kanban-lanes";
export {
  createLayerStack,
  documentLayerStack,
  LAYER_CSS_VARIABLES,
  LAYER_Z,
  type LayerDismissReason,
  type LayerEntry,
  type LayerKind,
  type LayerStack,
  layerZIndex,
  layerZIndexValue,
} from "./layers";
// Location columns and the Map mode: shared helpers a host can use on its server.
export {
  boundsContain,
  distanceKm,
  formatLocation,
  type GeocodeAction,
  type GeocodeResult,
  type LocationBounds,
  type LocationValue,
  matchesLocationFilter,
  parseLocation,
} from "./location-model";
export type {
  MapStyleChoice,
  MapTableConfig,
  MapViewSettings,
} from "./map-model";
export type {
  DeleteConfirmationConfig,
  DetailActivity,
  DetailCustomSection,
  DetailField,
  DetailHeaderAction,
  DetailPresentation,
  DetailRelatedAction,
  DetailRelatedActionEvent,
  DetailRelatedLoader,
  DetailRelatedQuery,
  DetailRelatedSection,
  DetailRevertHandler,
  DetailSection,
  DetailSectionAction,
  DetailSectionActionEvent,
  DetailSectionConfig,
  RecordDetailsConfig,
} from "./record-details";
export type { BoundsScope, ListScope } from "./scoped-rows";
export {
  type FilterTokenContext,
  resolveFilterRuleTokens,
  resolveFilterTokens,
  tableFilterContext,
  VIEWER_FILTER_TOKEN,
} from "./table-contracts";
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
export * from "./translations";
export * from "./types";
export {
  applyTableFormats,
  assertValueFormatRoundTrip,
  BUILT_IN_VALUE_FORMATS,
  type ColumnFormatConfig,
  type ColumnFormatSpec,
  type ColumnFormatUsage,
  checkValueFormatRoundTrip,
  columnFormatId,
  dateTimeFromInput,
  dateTimeInputValue,
  defineValueFormat,
  type EmptyValueMode,
  exportColumnValue,
  getValueFormat,
  importColumnValue,
  localeDateOrder,
  localeNumberSeparators,
  parseLocaleDay,
  parseLocaleNumber,
  type ResolvedValueFormat,
  resolveValueFormat,
  type TableFormatsConfig,
  type ValueFormatContext,
  type ValueFormatDefaults,
  type ValueFormatDefinition,
  type ValueFormatEditor,
  type ValueFormatOptions,
  type ValueFormatUsage,
  type ValueParseResult,
  valueFormatIds,
} from "./value-format";

export const YayawTablePlugin: Plugin = {
  install(app: App): void {
    app.component("YayawDataTable", YayawDataTableComponent);
    app.component("DataTable", YayawDataTableComponent);
  },
};

export default YayawTablePlugin;

export type { TableActivityRecord } from "./activity-shortcuts";
export type { RecordFormResult } from "./components/forms/RecordForm.vue";
export { default as RecordForm } from "./components/forms/RecordForm.vue";
export {
  createPanelKey,
  type FieldCreateBinding,
  useFieldCreate,
  useStackedCreate,
} from "./composables/use-field-create";
export {
  type FormSession,
  useFormSession,
} from "./composables/use-form-session";
export { formUxLocaleKey, useFormUx } from "./composables/use-form-ux";
// Record form experience (forms redesign).
export {
  applyCollectionTemplate,
  applyComputedValues,
  applyPrefill,
  type CollectionTemplate,
  type CollectionTotal,
  classifySaveOutcome,
  collectionDuplicates,
  collectionInlineTable,
  collectionTotals,
  createAutoSave,
  createPermission,
  createPrefill,
  DEFAULT_AUTO_SAVE_DELAY,
  dateShortcuts,
  deriveFormSections,
  expandFollowUps,
  type FieldCreateConfig,
  type FieldCreateOption,
  type FieldFollowUp,
  FORM_GRID_COLUMNS,
  type FormChoiceControl,
  type FormDensity,
  type FormExperienceOptions,
  type FormFieldExperience,
  type FormFieldWidth,
  type FormRequiredMarker,
  type FormSaveMode,
  type FormSaveOutcome,
  type FormSaveStatus,
  type FormSectionNav as FormSectionNavMode,
  type FormStepDefinition,
  type FormUxLabelKey,
  type FormValidateOn,
  fieldGridSpan,
  fieldValueChanged,
  formErrorSummary,
  formFooterState,
  formUxLabel,
  layoutFormSections,
  normalizeFieldErrors,
  prepareExperienceFields,
  presetOptions,
  requiredMarkers,
  resolveChoiceControl,
  resolveFormExperience,
  resolveFormSteps,
  resolveSectionNav,
  similarOptions,
  splitSeparateSaves,
} from "./form-experience";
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
