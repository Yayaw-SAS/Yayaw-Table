/**
 * Main export file for the DataTable component
 * This file exports all components, hooks, and atoms for the DataTable
 */

export type {
  BulkAction,
  BulkActionConfirmConfig,
  BulkActionContext,
  BulkActionHandler,
  BulkActionHandlerResult,
  BulkActionResult,
  BulkActionVariant,
  CustomBulkActionsInput,
} from "./components/bulk-actions";
export {
  ActionRunDialog,
  type ActionRunDialogProps,
  type ActionRunOutcome,
} from "./components/bulk-actions/action-run-dialog";
// Inline editing: the panel editor outside a table, its contract and grid helpers.
export {
  InlineEditField,
  type InlineEditFieldProps,
  type InlineEditFieldSaveResult,
} from "./components/cells/inline-edit-field";
export type {
  ActionItem,
  ActionItem as RowActionItem,
  ActionParamsConfig,
  RowActionConfirm,
  RowActionParams,
} from "./components/columns/actions-column";
// Main component
export { DataTable } from "./components/data-table";
export {
  DateInput,
  type DateInputProps,
} from "./components/field-kit/date-input";
export {
  FieldEditor,
  type FieldEditorProps,
} from "./components/field-kit/field-editor";
export {
  FormattedInput,
  type FormattedInputProps,
} from "./components/field-kit/formatted-input";
export {
  ChoicesEditor,
  InferUrlEditor,
  type RichChoice,
  RichOptionLabel,
} from "./components/field-kit/types/choice-editors";
export {
  DateRangeEditor,
  TimeZoneEditor,
  TimeZonePicker,
  ZonedDateTimeEditor,
} from "./components/field-kit/types/date-editors";
export {
  FieldTypeEditor,
  type FieldTypeEditorProps,
} from "./components/field-kit/types/field-type-editor";
export {
  FieldTypeField,
  formFieldKitEditor,
} from "./components/field-kit/types/field-type-field";
export { FieldTypeInlineCell } from "./components/field-kit/types/field-type-inline-cell";
export { FieldTypeValue } from "./components/field-kit/types/field-type-value";
export {
  FileEditor,
  ImagePreview,
} from "./components/field-kit/types/file-editors";
export {
  MeasureEditor,
  MoneyEditor,
  PriceOrPercentEditor,
  RangeEditor,
  TimeEditor,
} from "./components/field-kit/types/number-editors";
export {
  ColorEditor,
  KeyValueEditor,
  PastedListEditor,
  RichTextEditor,
  TemplateTextEditor,
} from "./components/field-kit/types/text-editors";
export {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
  usePartSpec,
} from "./components/field-kit/types/use-field-type";
export {
  useFieldEditor,
  useFieldLabel,
} from "./components/field-kit/use-field-editor";
export type {
  AnyFieldDefinition,
  CollectionFieldActionLabels,
  CollectionFieldColumnDefinition,
  CollectionFieldCreateAction,
  CollectionFieldDefinition,
  CollectionFieldItem,
  DateFieldDefinition,
  FieldValues,
  FormAction,
  FormBlock,
  FormBlockContext,
  FormConfig,
  FormConfigContext,
  FormConfigMode,
  FormFieldApi,
  FormSectionDefinition,
  LocationFieldDefinition,
  RadioFieldDefinition,
  TablePickerFieldConfig,
  TablePickerFieldDefinition,
} from "./components/forms";
export {
  CatalogueForm,
  CollectionEditor,
  CollectionField,
  createCollectionField,
  createDateField,
  createLocationField,
  createRadioField,
  createTablePickerField,
  defineFormConfig,
  FormBuilder,
  TablePickerField,
} from "./components/forms";
export {
  CreatePanelContext,
  type CreatePanelRenderer,
  type FieldCreateBinding,
  FieldCreateContext,
  useFieldCreate,
} from "./components/forms/fields/field-create";
export {
  type FormSession,
  useFormSession,
} from "./components/forms/form-session";
export {
  CreateRecordPanel,
  RecordForm,
  type RecordFormProps,
  type RecordFormResult,
} from "./components/forms/record-form";
export {
  ComboboxContent as LayeredComboboxContent,
  DropdownMenuContent as LayeredDropdownMenuContent,
  DropdownMenuSubContent as LayeredDropdownMenuSubContent,
  PopoverContent as LayeredPopoverContent,
  SelectContent as LayeredSelectContent,
  TooltipContent as LayeredTooltipContent,
} from "./components/layers/layered-content";
export {
  AlertDialogContent as LayeredAlertDialogContent,
  DialogContent as LayeredDialogContent,
  DrawerContent as LayeredDrawerContent,
} from "./components/layers/layered-surfaces";
export type {
  CatalogueFormLayoutConfig,
  TableFormConfig,
} from "./config/form-config";
export type {
  ColumnDefinition,
  InlineCustomEditorProps,
  InlineEditColumnConfig,
  InlineEditEditor,
  InlineEditOption,
  TableBehaviorConfig,
  TableBulkEditConfig,
  TableColumnsConfig,
  TableConfig,
  TableEmptyStateConfig,
  TableInlineEditConfig,
  TableLayoutPreset,
  TableRowClickMode,
  TableTranslationsConfig,
} from "./config/helpers";
// Config helper and types
export { defineTableConfig } from "./config/helpers";
// Feed view, built into the table (`table.feed: false` turns it off).
export { feedRenderer } from "./feed/feed-renderer";
// File tree view: folders and files linked by a parent column.
export { fileTreeRenderer } from "./filetree/filetree-renderer";
// Form view; public routes can import `form/yayaw-table-form` on its own.
export { formRenderer } from "./form/form-renderer";
export {
  YayawTableForm,
  type YayawTableFormProps,
} from "./form/yayaw-table-form";
export type { TableViewRequest } from "./hooks/use-view-config";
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
export {
  LayerProvider,
  useLayerContainer,
  useLayerDepth,
  useLayerEntry,
  useLayerZIndex,
} from "./providers/layer-provider";
export * from "./types/column-types";
export * from "./types/date-types";
export * from "./types/display-types";
export * from "./types/filter-types";
export * from "./types/footer-types";
export * from "./types/table-types";
export * from "./types/toolbar-types";
export * from "./types/translations";
// Core types used in docs
export type {
  CreateTableViewInput,
  SetTableViewOrderInput,
  TableView,
  TableViewActionContext,
  TableViewActionResult,
  TableViewActions,
  TableViewConfig,
  TableViewListResult,
  UpdateTableViewInput,
} from "./types/view-types";
export type { TableActivityRecord } from "./utils/activity-shortcuts";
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
} from "./utils/bulk-operations";
export {
  type CellActionDefinition,
  type CellActionPlacement,
  type CellActionReveal,
  cellCopyText,
  resolveCellActions,
} from "./utils/cell-actions";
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
} from "./utils/date-filter-days";
// Facets: the panel listing values with their records, clicks as filter rules.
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
} from "./utils/facets-model";
export {
  type FeedBodyRenderer,
  type FeedDateDisplay,
  type FeedDensity,
  type FeedTableSettings,
  type FeedViewSettings,
  formatFeedRelativeDate,
  normalizeFeedViewConfig,
} from "./utils/feed-view";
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
} from "./utils/field-kit";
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
} from "./utils/field-types/collections";
export {
  type FieldTypeLabelFn,
  type FieldTypeLabelKey,
  fieldTypeLabel,
  fieldTypeLabels,
  isFieldTypeLabelKey,
} from "./utils/field-types/labels";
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
} from "./utils/field-types/registry";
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
} from "./utils/field-types/rich-text";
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
} from "./utils/field-types/zoned-time";
export type {
  FileTreeActions,
  FileTreeHooks,
  FileTreeMoveInput,
  FileTreeMoveResult,
  FileTreeTableConfig,
  FileTreeTableOptions,
  FileTreeViewSettings,
} from "./utils/filetree-model";
// Folders outside the File tree: New folder, the folder filter and facets.
export {
  type FolderDirectory,
  type FolderEntry,
  folderChoiceOf,
  loadFolderDirectory,
  toggleFolderChoice,
} from "./utils/folder-directory";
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
} from "./utils/form-conditions";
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
} from "./utils/form-experience";
export {
  formLocaleTag,
  normalizeFormText,
  resolveFormText,
} from "./utils/form-text";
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
} from "./utils/form-view";
// Generated avatars (initials and a stable color) for records without an image.
export {
  avatarHue,
  avatarInitials,
  initialsAvatar,
} from "./utils/initials-avatar";
export {
  createInlineUndoStack,
  INLINE_PANEL_MIN_WIDTH,
  type InlineBatchItem,
  type InlineEditBehavior,
  type InlineEditHint,
  type InlineEditSaveMode,
  type InlineEditSurface,
  type InlineLabelKey,
  inlineCellKeyAction,
  inlineEditorKeyAction,
  inlineLabel,
  parseClipboardColumn,
  parseInlineText,
  resolveInlineEditBehavior,
  summarizeInlineBatch,
} from "./utils/inline-edit";
export {
  adjacentInlineCell,
  type InlineCellHandle,
  planInlineFill,
  planInlinePaste,
} from "./utils/inline-grid";
// Kanban lane order and visibility per grouping column, as views save them.
export {
  arrangeKanbanLanes,
  mergeKanbanLanes,
  normalizeKanbanLanes,
} from "./utils/kanban-lanes";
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
} from "./utils/layers";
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
} from "./utils/location-model";
export type {
  MapStyleChoice,
  MapTableConfig,
  MapViewSettings,
} from "./utils/map-model";
export type {
  TableGalleryMediaConfig,
  TableGalleryPreviewSize,
  TableMediaSource,
} from "./utils/media-contract";
export type {
  RecordPresentation,
  RecordPresentationConfig,
} from "./utils/record-presentation";
export type { BoundsScope, ListScope } from "./utils/scoped-rows";
export {
  type FilterTokenContext,
  resolveFilterRuleTokens,
  resolveFilterTokens,
  tableFilterContext,
  VIEWER_FILTER_TOKEN,
} from "./utils/table-contracts";
export {
  createLocalTableViewActions,
  type LocalTableViewActions,
} from "./utils/table-view-storage";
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
} from "./utils/tag-catalog";
export {
  TAG_COLOR_NAMES,
  type TagColorName,
  tagColorValue,
} from "./utils/tag-colors";
export {
  isTagTone,
  TAG_TONES,
  type TagActionDefinition,
  type TagItem,
  type TagTone,
  tagItemAppearance,
} from "./utils/tag-items";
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
} from "./utils/value-format";
// The user's order of saved views: hosts may sort their `list` answer alike.
export { orderViews } from "./utils/view-order";
