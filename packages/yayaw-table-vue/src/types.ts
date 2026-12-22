import type { QueryClient } from "@tanstack/vue-query";
import type { Component, VNodeChild } from "vue";
import type { ZodType } from "zod";
import type {
  GenericModeTableConfigs,
  GenericModeViewConfigs,
} from "./display-modes";
import type { ConditionField, FormRule } from "./form-conditions";
import type {
  FormExperienceOptions,
  FormFieldExperience,
} from "./form-experience";
import type {
  FormLayoutAction,
  FormLayoutBlock,
  FormLayoutRuntime,
} from "./form-layout";
import type { GalleryDisplayLimits } from "./gallery-view-state";
import type {
  InlineEditHint,
  InlineEditSaveMode,
  InlineEditSurface,
} from "./inline-edit";
import type { KanbanDisplayLimits } from "./kanban-lanes";
import type {
  TableGalleryMediaConfig,
  TableGalleryPreviewSize,
} from "./media-contract";
import type { RecordPresentationConfig } from "./record-presentation";
import type { ViewConfig } from "./view-config";

export type { TagActionDefinition } from "./tag-items";

export type TableRecord = Record<string, unknown>;
export type PrimitiveValue = boolean | number | string;
export type MaybePromise<T> = Promise<T> | T;

import type { TableDisplayMode as RegisteredDisplayMode } from "./display-modes";

export type TableDisplayMode = RegisteredDisplayMode;

import type {
  ActionAppearanceConfig,
  FieldChoiceOrder,
  TableDensity,
} from "./table-contracts";

export type {
  ActionAppearance,
  ActionAppearanceConfig,
  TableDensity,
} from "./table-contracts";
export type TableLayoutPreset = "admin" | "catalog" | "default" | "preview";
export type TableRowClickMode =
  | "activate"
  | "default"
  | "edit"
  | "link"
  | "none";
export type TableGalleryAspectRatio = "portrait" | "square" | "video" | "wide";
export type TableGalleryCardSize = "large" | "medium" | "small";
export type TableGalleryImageFit = "contain" | "cover";
export type DateDisplayPreset = import("./value-format").DateDisplayPreset;

export type ColumnType = import("./table-contracts").TableDataType;

export type {
  InlineEditHint,
  InlineEditSaveMode,
  InlineEditSurface,
} from "./inline-edit";
export type InlineEditEditor =
  | "auto"
  | "boolean"
  | "date"
  | "datetime"
  | "json"
  | "location"
  | "multiSelect"
  | "number"
  | "select"
  | "text"
  | "textarea"
  | "url"
  /** A field type's kit editor (money, dateRange, color, file…). */
  | import("./field-types/registry").FieldKitEditorId;

export interface SelectOption {
  /** URL of a monochrome icon that follows the option label color. */
  iconUrl?: string;
  /** Country or region code (ISO 3166-1 alpha-2) shown as a flag. */
  flag?: string;
  /** Picture of the option; `image` is kept as an alias. */
  avatar?: string;
  /** A second, quieter line under the label. */
  description?: string;
  label: string;
  value: PrimitiveValue;
  color?: string;
  disabled?: boolean;
  /** Picture of the option (a person's photo) for `displayVariant: "avatars"`; initials otherwise. */
  image?: string;
}

export interface InlineEditColumnConfig {
  enabled?: boolean;
  editor?: InlineEditEditor;
  debounceMs?: number;
  formField?: string;
  options?: SelectOption[];
  readonly?: boolean;
  /** Where the editor opens: an anchored panel (default) or in the cell. */
  surface?: InlineEditSurface;
  /** Outline of editable cells: on hover and focus (default) or always. */
  hint?: InlineEditHint;
  /** `"debounce"` saves after `debounceMs` while typing (default); `"confirm"` waits for Enter, Tab or leaving. */
  saveMode?: InlineEditSaveMode;
  /** Ctrl/⌘+V of a spreadsheet column fills the cells below, after a preview. Default true. */
  paste?: boolean;
  /** Fill handle and Shift+↓ then Ctrl/⌘+D copy the value down, after a preview. Default true. */
  fill?: boolean;
  /** Per-row (and per-field) permission, checked with the table's `canEditRow`. */
  canEdit?: (row: TableRecord) => boolean;
  /**
   * The column's own editor, for custom types: a component receiving
   * `modelValue`, `row`, `label`, `error`, `errorId` and emitting
   * `update:modelValue`, `commit` (optionally with the final value) and `cancel`.
   */
  component?: Component;
  /** Checks a value before it is saved; returns the message to show. */
  validate?: (value: unknown, row: TableRecord) => string | undefined;
  /** Creates an option from the text typed in a select or multi-select editor. */
  onCreateOption?: (
    label: string,
    context: { row: TableRecord; signal: AbortSignal }
  ) => SelectOption | Promise<SelectOption>;
  /**
   * Creation from the cell with the same config as a form field's `create`
   * (`onCreate`, `canCreate`, `prefill`), the row as context. Used when
   * `onCreateOption` is absent, with or without a server search.
   */
  create?: import("./form-experience").FieldCreateConfig<TableRecord>;
  /** Multi-select: the first value is the main one; a star on each chip makes it first. */
  primary?: boolean;
}

/** What `InlineEditField`'s `onSave` answers: `true`, or the host's result with its messages. */
export type InlineEditFieldSaveResult =
  | boolean
  | { success: boolean; error?: string; fieldErrors?: Record<string, string> };

export interface TableInlineEditConfig {
  enabled?: boolean;
  debounceMs?: number;
  trigger?: "doubleClickEnter";
  optimistic?: boolean;
  showDelayIndicator?: boolean;
  /** Where editors open: an anchored panel at least 280 px wide (default) or in the cell. */
  surface?: InlineEditSurface;
  /** Outline of editable cells: on hover and focus (default) or always. */
  hint?: InlineEditHint;
  /** `"debounce"` saves after `debounceMs` while typing (default); `"confirm"` waits for Enter, Tab or leaving. */
  saveMode?: InlineEditSaveMode;
  /** Ctrl/⌘+V of a spreadsheet column fills the cells below, after a preview. Default true. */
  paste?: boolean;
  /** Fill handle and Shift+↓ then Ctrl/⌘+D copy a value down, after a preview. Default true. */
  fill?: boolean;
  /** A toast "X updated · Undo" and Ctrl/⌘+Z after each change. Default true. */
  undo?: boolean;
  /** A lock on the headers of columns that do not edit in place. Default false: the hover outline of editable cells tells them apart. */
  readOnlyLock?: boolean;
}

export type CalculationType =
  | "average"
  | "count_all"
  | "count_empty"
  | "count_false"
  | "count_not_empty"
  | "count_true"
  | "count_unique"
  | "count_values"
  | "max"
  | "median"
  | "min"
  | "none"
  | "percent_empty"
  | "percent_false"
  | "percent_not_empty"
  | "percent_true"
  | "range"
  | "sum";

export type ColumnNumberFormat = import("./value-format").ColumnNumberFormat;

export interface ColumnDefinition<TData extends TableRecord = TableRecord> {
  /** Title of the form section generated forms put this column's field in. */
  group?: string;
  /** Bulk editing of the generated field: `false`, or `{ ops, irreversible }`. */
  bulk?: import("./bulk-operations").BulkFieldSetting;
  /** Values unique per row are never bulk edited. */
  unique?: boolean;
  /** Application filter control; writes the same state as saved views and reset. */
  /** Operators supported by this column's server contract; omitted offers every operator for its type. */
  filterOperators?: string[];
  /** Filter value type when the displayed cell uses a different representation. */
  filterType?:
    | "text"
    | "number"
    | "date"
    | "select"
    | "multiSelect"
    | "boolean"
    | "location";
  /** Search filter choices on the server; called only while its editor is open. */
  optionsLoader?: (
    query: string,
    signal?: AbortSignal
  ) => Promise<
    {
      value: string | number | boolean;
      label: string;
      disabled?: boolean;
      iconUrl?: string;
    }[]
  >;
  optionsSearchMinLength?: number;
  optionsSearchDebounceMs?: number;
  /**
   * Quick filter (`table.filterBarColumns`) choice mode. `"single"` picks one
   * value or "All" and stores the value alone, like a classic select;
   * `"multiple"` (default) stores an array of checked values.
   */
  filterSelection?: "single" | "multiple";
  filterRenderer?: (context: {
    value: unknown;
    onChange: (value: unknown) => void;
  }) => VNodeChild;
  [key: string]: unknown;
  id: string;
  header: string;
  type?: ColumnType;
  accessorKey?: keyof TData & string;
  accessorFn?: (row: TData) => unknown;
  cellRenderer?: (value: unknown, row: TData) => VNodeChild;
  /**
   * Controls drawn after the cell's value at the table's control size, in
   * every view: add a note, edit a relation, open a link. See `cell-actions.ts`.
   */
  cellActions?: import("./cell-actions").CellActionDefinition<
    TData,
    Component
  >[];
  /** Adds a copy action that writes the cell's value to the clipboard. */
  copyable?: boolean;
  /**
   * Tag columns: each tag's label, tone, icon and title from the row's data.
   * See `tag-items.ts`.
   */
  tagItem?: import("./tag-items").TagItemColumn<TData, Component>["tagItem"];
  /** Tag columns: each tag becomes a button calling this with its value and row. */
  onTagClick?: (value: unknown, row: TData) => unknown;
  /** Actions for each tag; onTagClick keeps the primary click when both are set. */
  tagActions?: import("./tag-items").TagActionDefinition<TData, Component>[];
  enableFiltering?: boolean;
  enableSorting?: boolean;
  enableGrouping?: boolean;
  /** Allow the user to resize this column. */
  enableResizing?: boolean;
  enableHiding?: boolean;
  /**
   * `false` keeps the column in the table: it never leaves through the Export
   * screen's column lists, `actions.exportFile` requests, the bulk CSV,
   * Connect destinations (`columns`) or connector mappings. Default true.
   */
  enableExport?: boolean;
  /** Set to false to omit this column from raw downloads only. */
  enableRawExport?: boolean;
  /** Native cell display format for spreadsheet exports. */
  spreadsheetNumberFormat?: import("./spreadsheet-format").SpreadsheetNumberFormat;
  /** Allow the native column menu to change this column's pinned position. */
  enablePinning?: boolean;
  enableCalculation?: boolean;
  /**
   * Freeze this column's footer calculation: the footer shows
   * `defaultCalculation` without a menu to change it, and nothing at all (no
   * "Calculate" button) without one. Overrides `table.lockCalculations`.
   */
  lockCalculation?: boolean;
  /** `switch`: a boolean column drawn as a switch, toggled by a click on the cell. */
  displayVariant?: "default" | "tag" | "avatars" | "switch";
  dateDisplayPreset?: DateDisplayPreset;
  dateFormat?: string;
  /** IANA zone used by date presets, e.g. "Europe/Paris". */
  timeZone?: string;
  /**
   * A `date` column whose values are a date and a time, stored as ISO 8601
   * instants (`"2026-10-11T07:30:00.000Z"`): cells show both (the
   * `"dateTime"` preset unless the column sets its own), and forms and inline
   * editing pick both, in the column's (or table's) `timeZone`. Filters still
   * compare the calendar day a value falls on in the viewer's zone.
   * Default false.
   */
  withTime?: boolean;
  /** Force a 12- or 24-hour clock where a date preset shows a time. */
  hour12?: boolean;
  /**
   * The column's value format contract: a format id (`"money"`, `"date"`…,
   * or one added with `defineValueFormat`) or its options, per-row options
   * and per-usage overrides (display, edit, export, sync, filter).
   */
  valueFormat?: import("./value-format").ColumnFormatSpec;
  /**
   * Options of a field type (`money`, `range`, `file`, `richText`…), or of
   * the `choices` editor of a select (`ordered`, `primary`).
   */
  typeOptions?: import("./field-types/registry").FieldTypeOptions;
  defaultCalculation?: CalculationType;
  inlineEdit?: boolean | InlineEditColumnConfig;
  tagColorMap?: Record<string, string>;
  coloredTags?: boolean;
  /**
   * A tags column: with `actions.tags`, its options come from the host's
   * catalog, pickers create tags on the fly and "Manage tags" edits them.
   * `multiSelect` columns hold a list of tag ids, `select` columns one.
   */
  tags?: import("./tag-catalog").TagColumnInput;
  options?: SelectOption[];
  numberFormat?: ColumnNumberFormat;
  size?: number;
  minSize?: number;
  maxSize?: number;
  typeKey?: string;
  customRenderers?: Record<string, (value: unknown, row: TData) => VNodeChild>;
  showQuotes?: boolean;
  urlDisplayMode?: "domain" | "full" | "icon" | "row-link";
  /**
   * Image columns: without an image, show initials with a stable color
   * instead of the image placeholder. `nameColumn` names the column giving
   * them; it defaults to the record's `name`, `title` or `label`.
   * Other columns: an avatar before the value (the image of `imageColumn`,
   * else initials of the value), as a contact list names a record.
   */
  avatar?: import("./initials-avatar").AvatarOption;
  /**
   * A second, quieter line under the cell's value: the value of this column
   * for the same record (a place under a name, a reference under a title).
   * Records without a value there keep a single line.
   */
  subtitleColumn?: string;
  /** Color of the second line for this record; defaults to muted. */
  subtitleTone?: (
    row: TData
  ) => import("./record-cell").RecordSubtitleTone | undefined;
}

export interface TableColumnsConfig<TData extends TableRecord = TableRecord> {
  definitions: ColumnDefinition<TData>[];
  mandatory: string[];
  order: string[];
  sort?: SortingState;
  visible: string[];
}

export interface TableEmptyStateConfig {
  description?: string;
  show?: boolean;
  title?: string;
}

export interface TableKanbanGroupConfig {
  value: string;
  label?: string;
  /**
   * Lane color: a palette name (`"green"`, read from the theme's
   * `--yayaw-tag-green`) or a CSS color. Defaults to the option's color, else
   * an automatic palette color.
   */
  color?: string;
}

export interface TableKanbanConfig extends KanbanDisplayLimits {
  /** Optional remote board with independent lane pagination. Moves use the table update action. */
  server?: import("./server-kanban").ServerKanbanSource;
  groupBy?: string;
  titleColumn?: string;
  cardColumnIds?: string[];
  showCardLabels?: boolean;
  /**
   * Color each lane by its value, as Notion's boards: a tinted lane, its
   * title as a colored pill and a colored count. Colors are the option's,
   * else automatic ones of the theme palette. Defaults to true.
   */
  laneColors?: boolean;
  groups?: TableKanbanGroupConfig[];
  allowDragUpdate?: boolean;
  /**
   * With allowDragUpdate, drag a card from anywhere on it instead of only its
   * grip handle. Focused cards move with Alt+Shift+Left/Right. Defaults to false.
   */
  dragFromCard?: boolean;
  /**
   * Default lane order and hidden lanes, by grouping column id
   * (`{ "stage": { "order": ["won", "lead"], "hidden": ["lost"] } }`).
   * A saved view's `kanban.lanes` replaces a column's settings.
   */
  lanes?: import("./kanban-lanes").KanbanLanes;
  /**
   * Avatar before each card title: the image of `imageColumn`, or initials
   * with a stable color when the record has none. Omitted shows none.
   */
  avatar?: import("./initials-avatar").AvatarOption;
}

/** Rows as single lines: a title followed by compact properties. */
export type TableListViewConfig = import("./list-view").ListViewSettings;

export type TableListConfig = TableListViewConfig;

export interface TableKanbanViewConfig extends KanbanDisplayLimits {
  groupBy?: string;
  titleColumn?: string;
  cardColumnIds?: string[];
  showCardLabels?: boolean;
  /** Color each lane by its value; overrides `table.kanban.laneColors`. */
  laneColors?: boolean;
  /**
   * Lane order and hidden lanes, by grouping column id. Switching views
   * switches lanes; the board's settings edit them.
   */
  lanes?: import("./kanban-lanes").KanbanLanes;
  /** Avatar before each card title (see TableKanbanConfig.avatar). */
  avatar?: import("./initials-avatar").AvatarOption;
}

export interface TableGalleryConfig extends GalleryDisplayLimits {
  media?: TableGalleryMediaConfig;
  previewSize?: TableGalleryPreviewSize;
  renderMedia?: (context: TableGalleryRenderContext) => VNodeChild;
  renderProperties?: (context: TableGalleryRenderContext) => VNodeChild;
  imageColumn?: string;
  titleColumn?: string;
  cardColumnIds?: string[];
  aspectRatio?: TableGalleryAspectRatio;
  imageFit?: TableGalleryImageFit;
  cardSize?: TableGalleryCardSize;
  showCardLabels?: boolean;
  /**
   * Cards without an image show initials with a stable color instead of the
   * image placeholder. `nameColumn` defaults to the card title.
   */
  avatar?: import("./initials-avatar").AvatarOption;
}

export type TableGalleryViewConfig = Omit<
  TableGalleryConfig,
  "media" | "renderMedia" | "renderProperties"
>;
export interface TableGalleryRenderContext {
  row: Record<string, unknown>;
  title: string;
  source?: string;
  imageFit: TableGalleryImageFit;
  aspectRatio: TableGalleryAspectRatio;
}

/** Per-mode defaults (`list`, …) come from the display mode registry. */
export interface TableBehaviorConfig<TData extends TableRecord = TableRecord>
  extends GenericModeTableConfigs,
    ActionAppearanceConfig<Component> {
  coloredTags?: boolean;
  /**
   * Offer "Manage tags" (rename, recolor, merge, delete) on tags columns when
   * `actions.tags` can; default true. Creating tags in pickers stays available.
   */
  canManageTags?: boolean;
  allowCreate: boolean;
  allowEdit: boolean;
  allowDuplicate: boolean;
  allowDelete: boolean;
  allowBulkEdit: boolean;
  /** Bulk edit preview, confirmation threshold and undo. */
  bulkEdit?: TableBulkEditConfig;
  allowBulkDelete: boolean;
  allowInlineEdit: boolean;
  allowViewSave?: boolean;
  allowViewSharing?: boolean;
  /**
   * Saved views as tabs above the table (desktop). `false` keeps the view
   * menu only; `{ maxVisible }` sets how many tabs show before "More".
   */
  viewTabs?: import("./view-tabs").ViewTabsConfig;
  canEditRow?: (row: TData) => boolean;
  canDeleteRow?: (row: TData) => boolean;
  canDuplicateRow?: (row: TData) => boolean;
  canSelectRow?: (row: TData) => boolean;
  /**
   * Typed confirmation of row, bulk and record deletions: the delete button
   * enables once the user typed the record's title, a column's value, a fixed
   * word or, for bulk deletion, the number of records.
   */
  deleteConfirmation?: import("./record-details").DeleteConfirmationConfig;
  /**
   * Where the multi-selection action bar shows: under the table, then pinned
   * to the bottom of the screen (`"bottom"`, default), or pinned to the top of
   * the screen (`"top"`), for short screens where the bottom bar gets cut off.
   */
  bulkActionsPosition?: "bottom" | "top";
  /** Distance in px between the top of the screen and the `"top"` bar [24]. */
  bulkActionsTopOffset?: number;
  showToolbar: boolean;
  showToolbarHeader: boolean;
  /** Clear search and filters while preserving display options. */
  /** Ordered static-option, boolean or date (a period) columns shown in the optional filter bar. */
  filterBarColumns?: string[];
  /**
   * A date column whose period stays in the toolbar, as a calendar button that
   * shows it ("This month · 1 – 31 Oct") and edits it in one click.
   */
  toolbarDateFilter?: string;
  /** Show the filter bar by default; a component prop can override this. */
  showFilterBar?: boolean;
  /**
   * The facet panel beside the records: for these columns (select, lists,
   * yes/no, the file tree's parent column), each value with its number of
   * records; a click filters (`isAnyOf`, `contains` for lists). A toolbar
   * button shows and hides it; phones open it as a sheet.
   */
  facets?: import("./facets-model").TableFacetsConfig | false;
  showClearFilters?: boolean;
  /** Backwards-compatible alias for `showClearFilters`. */
  showResetFilters?: boolean;
  /**
   * Where the "Reset view" icon lives: `"menu"` (default) in the View settings
   * header, or `"toolbar"` beside the settings button, like the other toolbar
   * icons. Phones keep it in the menu.
   */
  viewResetPlacement?: "menu" | "toolbar";
  export: boolean;
  /** Formats the Export screen offers (default CSV and PDF, Excel with `actions.exportFile` or `excelWriter`). */
  exportFormats?: import("./export-model").ExportFormat[];
  /** Separator of CSV files written in the browser: ",", ";" (French Excel) or tab; default ",". */
  exportCsvSeparator?: import("./export-model").CsvSeparator;
  /**
   * Writes Excel files in the browser: pass `writeXlsx` from the optional
   * Excel item (`yayaw-table-vue-excel`). The Export screen then offers Excel
   * without `actions.exportFile`; with it, the server still builds the files.
   */
  excelWriter?: import("./export-model").ExcelWriter;
  /** Offer "Share" (copy the link to the view); default true. */
  share?: boolean;
  /** Offer scheduling settings for Connect destinations that declare `schedule`; default true. */
  schedule?: boolean;
  /** Open the connector screens of Connect destinations that declare `connector`; default true. */
  connectors?: boolean;
  /** Offer the pull and two-way directions of connectors that declare them; default true. */
  sync?: boolean;
  /**
   * Beta: simpler connector screens. The view's visible columns are sent
   * under their own names with one "Values" choice, and Send adds missing
   * columns instead of asking. Default false.
   */
  simpleConnectors?: boolean;
  /** Offer Data › Import when rows can be created or updated; default true. */
  import?: boolean;
  bulkExport: boolean;
  actionsAsIcons: boolean;
  /**
   * The create button's label, e.g. "New invoice". With it the button shows
   * its label even with `actionsAsIcons`, and folds to its icon when the
   * toolbar is compact. Without it: the `add_an_item` text, as an icon with
   * `actionsAsIcons`.
   */
  createLabel?: string;
  density: TableDensity;
  layoutPreset?: TableLayoutPreset;
  displayModes?: TableDisplayMode[];
  defaultDisplayMode?: TableDisplayMode;
  /**
   * The segmented control beside the filters that changes the view's display
   * mode in one click, shown when `displayModes` has more than one mode;
   * `false` leaves the modes in the view settings only. Default true.
   */
  displayModeSwitch?: boolean;
  /**
   * The built-in "Default view": settings over the catalogue's defaults, e.g.
   * filters on the signed-in user's records. Choosing it, resetting it and
   * deleting the active view apply them; the table also starts from them when
   * no link or view (saved, favorite or the host's initial one) sets its state.
   */
  defaultView?: TableViewConfig;
  planning?: import("./planning/types").TablePlanningConfig;
  gantt?: import("./planning/types").TableGanttConfig;
  kanban?: TableKanbanConfig;
  gallery?: TableGalleryConfig;
  /** Offer "Manual order" in the sort menu; each view keeps its own order via `actions.reorder`. */
  manualOrder?: boolean;
  emptyState?: TableEmptyStateConfig;
  /**
   * One quiet line above the records, with an optional action, that the
   * person can dismiss (a hint, a clean-up to offer).
   */
  notice?: import("./table-notice").TableNoticeConfig;
  defaultPageSize: number;
  /** Enable the column drag-and-drop feature and its controls. */
  enableColumnDnd?: boolean;
  /** Order for field choosers. A number sorts lists longer than that threshold (default 12). */
  fieldChoiceOrder?: FieldChoiceOrder;
  /** Initial column drag-and-drop preference when no saved preference exists. */
  enableColumnDragDropByDefault: boolean;
  /** Enable interactive column resizing and persist widths in views. */
  enableColumnResizing?: boolean;
  enableColumnFilters: boolean;
  /** Catalogue defaults; explicit component props take precedence. */
  enableAdvancedFilters?: boolean;
  syncUrl?: boolean;
  searchDebounceMs?: number;
  enableColumnPinning?: boolean;
  enableMultiRowSelection: boolean;
  enablePagination: boolean;
  enableRowSelection: boolean;
  enableRowClickEdit?: boolean;
  rowClickMode?: TableRowClickMode;
  enableSorting: boolean;
  enableViews?: boolean;
  enableAutoPageSize?: boolean;
  /** Start table views in Automatic mode when automatic pagination is enabled. */
  defaultAutoPageSize?: boolean;
  pageSizeOptions: number[];
  dateDisplayPreset?: DateDisplayPreset;
  /**
   * IANA zone such as `"Europe/Paris"` for the dates of date columns without
   * a `timeZone` of their own, e.g. so a server rendering shows the viewer's
   * times. The runtime's zone when omitted.
   */
  timeZone?: string;
  /**
   * Table-level value formats: defaults (locale, currency, separators, date
   * order, empty values…) over the library's, under each column's own, and
   * formats registered for this table.
   */
  formats?: import("./value-format").TableFormatsConfig;
  /**
   * First day of the week for relative date filters (`"$thisWeek"`…):
   * 0 Sunday, 1 Monday … 6 Saturday. The table locale's first day when
   * omitted.
   */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /**
   * The signed-in person's id, provided by the host: filter rules holding
   * `"$viewer"` ("Assigned to me") compare with it, in the table and in the
   * rules handed to `actions.list`. Without it `"$viewer"` is sent as is,
   * for the server to substitute its own signed-in user.
   */
  viewerId?: string | number;
  inlineEdit?: TableInlineEditConfig;
  enableCalculations?: boolean;
  /**
   * Freeze every column's footer calculation on its `defaultCalculation`;
   * columns without one show no "Calculate" button. A column's
   * `lockCalculation` overrides it. Default false.
   */
  lockCalculations?: boolean;
  enableGrouping?: boolean;
  /**
   * Rows that grouping covers. `"page"` groups the page that is shown;
   * `"all"` loads every row matching the search and filters (up to
   * `groupingMaxRows`) while a grouping is active, and the groups replace
   * pagination. Default "page".
   */
  groupingScope?: "all" | "page";
  /**
   * Rows loaded at most with `groupingScope: "all"`; past it, the table says
   * that the groups cover part of the rows. Default 2000.
   */
  groupingMaxRows?: number;
  /** Keep selected row IDs when search, filters, sorting, or grouping changes. */
  preserveSelectionOnQuery?: boolean;
  /**
   * Rows that "Select all" may load at most. Past it, the action stays visible
   * but disabled and asks to narrow the filters. Unset: no limit.
   */
  selectAllMaxRows?: number;

  /**
   * Records the Export screen may export at most (all matching or selected).
   * Past it, the export stops and asks to narrow the filters. Unset: no limit.
   */
  exportMaxRows?: number;
}

export interface TableTranslationsConfig {
  keys: Record<string, string>;
  namespace: string;
}

export type FormMode = "create" | "edit";
export type FormPresentation = RecordPresentationConfig;
export type FormFieldType =
  | "checkbox"
  | "collection"
  | "custom"
  | "date"
  | "dynamic-value"
  | "dynamicValue"
  | "location"
  | "multiSelect"
  | "number"
  | "radio"
  | "select"
  | "select-with-add-new"
  | "switch"
  | "tablePicker"
  | "text"
  | "json"
  | "textarea"
  | "url"
  | "value-type"
  /** A field type of the kit (money, dateRange, color, file…). */
  | import("./field-types/registry").FieldTypeId;

/**
 * The rules a form evaluates (`FormConfig.rules`, plus the legacy `hidden`
 * predicates converted at load) and its fields as the engine sees them.
 */
export interface FormRuleSet {
  rules: FormRule[];
  fields: ConditionField[];
}

export interface FormFieldContext<TData extends TableRecord = TableRecord> {
  /** Present only in the generated bulk editor; the normal edit form stays independent. */
  bulkEdit?: {
    ids: readonly string[];
    rows: readonly TData[];
    fields: readonly string[];
  };
  formType?: string;
  initialData?: Partial<TableRecord>;
  /** Locale inherited from the table that owns the generated form. */
  locale?: string;
  mode: FormMode;
  row?: TData;
  tableId?: string;
  tableType?: string;
  values: TableRecord;
  setFieldValue?: (name: string, value: unknown) => void;
  touchField?: (name: string) => void;
  /** Resolved table translations inherited by nested declarative fields. */
  translations?: DataTableTranslations;
  /** Set by the form runtime: the rules evaluated against `values`. */
  formRules?: FormRuleSet;
}

export interface VueFormFieldApi {
  handleBlur: () => void;
  handleChange: (value: unknown) => void;
  name: string;
  state: {
    meta: { errors: string[]; isValid: boolean; isTouched?: boolean };
    value: unknown;
  };
}

export interface CollectionFieldCreateAction {
  id?: string;
  label: string;
  createItem: (items: readonly TableRecord[]) => TableRecord;
}

export interface CollectionFieldColumnDefinition {
  id: string;
  header: string;
  render?: (item: TableRecord, index: number) => VNodeChild;
}

export interface TablePickerFieldConfig<
  TRow extends TableRecord = TableRecord,
  TFormData extends TableRecord = TableRecord,
> {
  /** The nested table catalogue identifier. */
  tableType: string;
  /**
   * `linked` (default): the chosen records as chips with a Browse button
   * opening the table in a stacked panel; `table`: the table inside the form.
   */
  display?: "linked" | "table";
  /** The chip label of a row (its `name`, `title` or `label` by default). */
  getLabel?: (row: TRow) => string;
  /** A complete table catalogue, optionally derived from the current form. */
  config:
    | TableConfig<TRow>
    | ((context: FormFieldContext<TFormData>) => TableConfig<TRow>);
  /** Optional local rows, optionally derived from the current form. */
  data?: TRow[] | ((context: FormFieldContext<TFormData>) => TRow[]);
  /** Optional server and view contracts for the nested table. */
  actions?:
    | TableActions<TRow>
    | ((
        context: FormFieldContext<TFormData>
      ) => TableActions<TRow> | undefined);
  /** Convert a table row to the stable string ID used by table selection. */
  getRowId?: (row: TRow) => string;
  /** Convert a selected string row ID to the value stored in the form. */
  parseValue?: (id: string) => unknown;
  /** Allow several selected values. Defaults to true. */
  multiple?: boolean;
  /** Toggle a row when its non-interactive area is clicked. Defaults to true. */
  selectOnRowClick?: boolean;
  /** Limit the scrolling table body height. */
  maxHeight?: string;
  /** Keep the nested table state out of the page URL by default. */
  syncUrl?: boolean;
  locale?: string;
  translations?: DataTableTranslations;
  initialViews?: TableView[];
  initialActiveViewId?: string;
}

export interface FormFieldDefinition<TData extends TableRecord = TableRecord>
  extends FormFieldExperience<FormFieldContext<TData>, FormFieldDefinition> {
  /** Exclude unique or otherwise unsafe fields from the generated bulk editor. */
  bulkEdit?: boolean;
  /**
   * Bulk editing: `false` keeps the field out; `{ ops }` lists the operations
   * offered (see `bulk-operations.ts`), `{ irreversible: true }` always confirms.
   */
  bulk?: import("./bulk-operations").BulkFieldSetting;
  /**
   * `true`: values unique per row (codes, e-mails…) are never bulk edited.
   * On a collection, the item fields that must not repeat.
   */
  unique?: boolean | string[];
  /** Shown but never edited, bulk included. */
  readOnly?: boolean;
  name: string;
  label: string;
  type: FormFieldType;
  /** Options of a field type (money, ranges, files, rich text…) or of the `choices` editor. */
  typeOptions?: import("./field-types/registry").FieldTypeOptions;
  description?: string;
  labelKey?: string;
  descriptionKey?: string;
  placeholderKey?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean | ((context: FormFieldContext<TData>) => boolean);
  hidden?: boolean | ((context: FormFieldContext<TData>) => boolean);
  defaultValue?: unknown;
  options?:
    | SelectOption[]
    | ((context: FormFieldContext<TData>) => MaybePromise<SelectOption[]>);
  /** `select` and `multiSelect`: a button opening a list that filters as you type, for long option lists. */
  searchable?: boolean;
  /** Only these value changes reload dependent options. */
  optionDependencies?: string[];
  /** Change this key when the tenant or permission scope changes. */
  optionsScope?: string | number;
  searchOptions?: (
    query: string,
    context: FormFieldContext<TData>,
    signal: AbortSignal
  ) => MaybePromise<SelectOption[]>;
  resolveOptions?: (
    values: unknown[],
    context: FormFieldContext<TData>,
    signal: AbortSignal
  ) => MaybePromise<SelectOption[]>;
  createOption?: (
    label: string,
    context: FormFieldContext<TData>,
    signal: AbortSignal
  ) => MaybePromise<SelectOption>;
  searchMinLength?: number;
  searchDebounceMs?: number;
  schema?: ZodType;
  inputType?: "email" | "password" | "search" | "tel" | "text";
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  itemFields?: FormFieldDefinition[];
  collectionMode?: "inline" | "dialog";
  createItem?: (items: readonly TableRecord[]) => TableRecord;
  createActions?: CollectionFieldCreateAction[];
  columns?: CollectionFieldColumnDefinition[];
  tablePicker?: TablePickerFieldConfig<TableRecord, TData>;
  addLabel?: string;
  emptyLabel?: string;
  itemLabel?: string;
  getItemKey?: (item: TableRecord, index: number) => string;
  renderItemForm?: (props: {
    disabled?: boolean;
    index: number | null;
    item: TableRecord;
    onChange: (item: TableRecord) => void;
  }) => VNodeChild;
  validateItem?: (item: TableRecord, index: number | null) => string[];
  validateItems?: (items: readonly TableRecord[]) => string[];
  component?: Component;
  renderField?: (props: {
    field: VueFormFieldApi;
    form: {
      getFieldValue: (name: string) => unknown;
      setFieldValue: (name: string, value: unknown) => void;
    };
  }) => VNodeChild;
  dependsOn?: { field: string; transform: (value: unknown) => unknown };
  valueTypeField?: string;
  supportedTypes?: Array<"boolean" | "json" | "number" | "string">;
  optionsLoader?: () => Promise<string[]>;
  onAddNew?: () => void;
  optionKeys?: string[];
  minDate?: Date | string;
  maxDate?: Date | string;
  /**
   * `date` fields: pick a time as well as a date; the value is an ISO 8601
   * instant (`"2026-10-11T07:30:00.000Z"`) instead of a `YYYY-MM-DD` day.
   */
  withTime?: boolean;
  /** `date` fields with a time: IANA zone they are picked in (the runtime's by default). */
  timeZone?: string;
  /** `number` fields: the column's number format (currency, unit, decimals…). */
  numberFormat?: import("./value-format").NumberFormatConfig;
  /** `date` fields: the column's date pattern and preset. */
  dateFormat?: string;
  dateDisplayPreset?: import("./value-format").DateDisplayPreset;
  /** The column's value format contract, for the field kit's editors. */
  valueFormat?: import("./value-format").ColumnFormatSpec;
  format?: string;
  variant?: "checkbox" | "switch";
  showMetaPreview?: boolean;
}

export type FormBlockContext<TData extends TableRecord = TableRecord> =
  FormFieldContext<TData> & FormLayoutRuntime;
export type FormBlock<TData extends TableRecord = TableRecord> =
  FormLayoutBlock<FormBlockContext<TData>, VNodeChild>;
export type FormAction<TData extends TableRecord = TableRecord> =
  FormLayoutAction<FormBlockContext<TData>>;

export interface FormSectionDefinition {
  id: string;
  title?: string;
  titleKey?: string;
  description?: string;
  descriptionKey?: string;
  fields: string[];
  columns?: 1 | 2 | 3;
  /** The section can be folded; its title becomes a button. */
  collapsible?: boolean;
  /** `"auto"`: open when it holds a required field or an error, or comes first. */
  defaultOpen?: boolean | "auto";
}

export interface FormConfig<TData extends TableRecord = TableRecord>
  extends FormExperienceOptions {
  id: string;
  title?: string | ((mode: FormMode, row?: TData) => string);
  description?: string;
  fields: FormFieldDefinition<TData>[];
  /**
   * Declarative conditions (shared with the Form view): show, hide, require
   * or set fields from other values. Conditions point at field names
   * (`fieldId`), effects at `then.fieldIds`. Fields keep their `hidden`
   * predicate too; it is converted to a rule when the form loads.
   */
  rules?: FormRule[];
  /** Default values, or a function of the context (mode, row, table). */
  defaultValues?:
    | Partial<TableRecord>
    | ((context: FormFieldContext<TData>) => Partial<TableRecord>);
  sections?: FormSectionDefinition[];
  blocks?: FormBlock<TData>[];
  presentation?: FormPresentation;
  width?: string;
  submitLabel?: string;
  cancelLabel?: string;
  /** Full values remain the default; patch mode sends only changed declared fields. */
  submitMode?: "full" | "patch";
  loadInitialValues?: (
    row: TData | undefined,
    context: FormFieldContext<TData>,
    signal: AbortSignal
  ) => MaybePromise<TableRecord>;
  schema?: ZodType;
  translations?: { keys: Record<string, string>; namespace: string };
  transform?: (
    values: TableRecord,
    context: FormFieldContext<TData>
  ) => MaybePromise<TableRecord>;
}

export interface TableFormConfig extends FormExperienceOptions {
  /** Legacy layout alias shared with React. Prefer TableConfig.presentation. */
  layout?: { mode?: "drawer" | "modal"; width?: string };
  blocks?: FormBlock[];
  /** Defaults to catalogue when getFormConfig is supplied, otherwise JSON. */
  bulkEditMode?: "catalogue" | "json";
  createFormType?: string;
  editFormType?: string;
  resolveEditFormType?: (row: TableRecord) => string | undefined;
  presentation?: FormPresentation;
  width?: string;
}

export interface TableConfig<TData extends TableRecord = TableRecord> {
  id: string;
  icon?: string;
  columns: TableColumnsConfig<TData>;
  table: TableBehaviorConfig<TData>;
  translations: TableTranslationsConfig;
  /** Shared record presentation; defaults to drawer on desktop and mobile. */
  presentation?: RecordPresentationConfig;
  form?: TableFormConfig;
  toolbarActions?: ToolbarActionsInput<TData>;
  toolbarActionsPlacement?: ToolbarActionsPlacement;
}

export interface SortItem {
  id: string;
  desc: boolean;
}
export type SortingState = SortItem[];
export interface ColumnFilter {
  id: string;
  value: unknown;
}
export type ColumnFiltersState = ColumnFilter[];
export type ColumnVisibilityState = Record<string, boolean>;
export interface ColumnPinningState {
  left: string[];
  right: string[];
}
export interface PaginationState {
  pageIndex: number;
  pageSize: number;
}

export type AdvancedFilterOperator =
  | "after"
  | "before"
  | "between"
  | "contains"
  | "endsWith"
  | "equals"
  | "greaterThan"
  | "greaterThanOrEqual"
  | "in"
  | "is"
  | "isNot"
  | "isAnyOf"
  | "isNoneOf"
  | "containsAll"
  | "containsNone"
  | "isEmpty"
  | "isFalse"
  | "isNotEmpty"
  | "isTrue"
  | "lessThan"
  | "lessThanOrEqual"
  | "notContains"
  | "notEquals"
  | "notIn"
  | "startsWith"
  /** Location columns: `[lat, lng, km]`. */
  | "withinDistance"
  /** Location columns: `[west, south, east, north]`. */
  | "withinBounds";

export interface AdvancedFilter {
  id: string;
  columnId: string;
  operator: AdvancedFilterOperator;
  values?: unknown;
  isActive?: boolean;
  type?: ColumnType;
}

export interface AdvancedFiltersState {
  filters: AdvancedFilter[];
  joinOperator: "and" | "or";
}

/** Generic per-mode settings (`list`, …) come from the display mode registry. */
/**
 * Settings a host asks a running table to show (`YayawDataTable`'s
 * `viewRequest`), e.g. a dashboard number that filters the table beside it.
 */
export interface TableViewRequest {
  /** Identifies the request: the same settings apply again under a new key. */
  key: number | string;
  /** View settings, as a saved view's `config`. */
  config: ViewConfig;
  /**
   * Replace the whole view with `config` (a saved view) instead of laying
   * `config` over the view the table shows (its filters only, say).
   */
  replace?: boolean;
  /** The saved view to mark active; the table keeps its active view without one. */
  viewId?: null | string;
}

export interface TableViewConfig extends GenericModeViewConfigs {
  /** Visibility of table footer calculations; legacy snapshots inherit the initial setting. */
  footerCalculationsVisible?: boolean;
  /** Row and header spacing restored when applying the view. */
  density?: TableDensity;
  /** Canonical aliases shared with React; historical Vue names remain supported. */
  globalSearch?: string;
  columnFilters?: ColumnFiltersState;
  columnPinning?: ColumnPinningState;
  search?: string;
  filters?: ColumnFiltersState;
  advancedFilters?: AdvancedFiltersState | AdvancedFilter[];
  sorting?: SortingState;
  columnVisibility?: ColumnVisibilityState;
  columnOrder?: string[];
  columnSizing?: Record<string, number>;
  displayMode?: TableDisplayMode;
  gantt?: import("./planning/types").TableGanttViewConfig;
  kanban?: TableKanbanViewConfig;
  gallery?: TableGalleryViewConfig;
  grouping?: string[];
  pinning?: ColumnPinningState;
  pageSize?: number;
}

export interface TableView {
  /** Optional badge for this saved view. The loader runs when its tab or menu item mounts. */
  count?: number | (() => Promise<number>);
  /** Host-resolved edit permission. Omission preserves the existing non-system behavior. */
  canEdit?: boolean;
  /** Host-resolved delete permission, independent from edit and personal favorites. */
  canDelete?: boolean;
  id: string;
  tableId: string;
  name: string;
  config: TableViewConfig;
  isDefault?: boolean;
  isGlobal?: boolean;
  isSystem?: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface CreateTableViewInput {
  tableId: string;
  tableType?: string;
  name: string;
  config: TableViewConfig;
  isGlobal?: boolean;
}

export interface UpdateTableViewInput {
  tableId?: string;
  tableType?: string;
  name?: string;
  config?: TableViewConfig;
  isGlobal?: boolean;
}

export interface TableViewActionResult<T = TableView> {
  data?: T;
  error?: string;
  success?: boolean;
}

/**
 * What `list` answers, besides a bare array of views: the views and, when the
 * host keeps the user's order (`setOrder`), that order.
 */
export interface TableViewListResult
  extends TableViewActionResult<TableView[]> {
  /**
   * The current user's order of their views: the `viewIds` `setOrder` last
   * received. The table applies it (system and default views first, views it
   * does not name last). Without it, a host with `setOrder` lists the views in
   * that order.
   */
  order?: string[];
}

/** Input of `setOrder`: the user's new order. */
export interface SetTableViewOrderInput {
  tableId: string;
  tableType?: string;
  /**
   * Every view the user orders, first to last: the listed views except
   * system views (`isSystem`) and the default view (`isDefault`).
   */
  viewIds: string[];
}

export interface TableViewActions {
  /** Read the current user's favorite independently of shared view records. */
  getFavorite?: (context: {
    tableId: string;
    tableType?: string;
  }) => MaybePromise<TableViewActionResult<{ viewId: string | null }>>;
  /** Persist one favorite per user, organization, and table; null clears it. */
  setFavorite?: (
    viewId: string | null,
    context: { tableId: string; tableType?: string }
  ) => MaybePromise<TableViewActionResult<{ viewId: string | null }>>;
  list?: (context: {
    tableId: string;
    tableType?: string;
  }) => MaybePromise<TableViewListResult | TableView[]>;
  /**
   * Persist the current user's order of their views (per user, organization,
   * table type and table id); `list` answers with it next time. Without it,
   * the order stays in this browser's localStorage.
   */
  setOrder?: (
    input: SetTableViewOrderInput
  ) => MaybePromise<TableViewActionResult<{ viewIds: string[] }>>;
  create?: (input: CreateTableViewInput) => MaybePromise<TableViewActionResult>;
  update?: (
    id: string,
    input: UpdateTableViewInput
  ) => MaybePromise<TableViewActionResult>;
  delete?: (
    id: string,
    context: { tableId: string; tableType?: string }
  ) => MaybePromise<TableViewActionResult>;
}

export interface TableListParams {
  limit?: number;
  orderBy?: Record<string, string>;
  q?: string;
  globalSearch?: string;
  page: number;
  pageSize: number;
  search: string;
  filters: Record<string, unknown>;
  advancedFilters: AdvancedFilter[];
  advancedFilterJoin: "and" | "or";
  sorting: SortingState;
  grouping: string[];
}

/**
 * Why a source has nothing to show (`{ code: "notConfigured", message }`), in
 * a `list` or `aggregate` answer's `meta.notice`: dashboards show it instead
 * of empty data.
 */
export type TableNotice = { code?: string; message?: string } | string;

export interface TableListResult<TData extends TableRecord = TableRecord> {
  data: TData[];
  meta?: {
    pageCount?: number;
    totalCount?: number;
    /** `"applied"` when the list honoured `params.scope` (date range, map area, file tree children…). */
    scope?: string;
    /** File tree: children per folder id, for expanders and counts. */
    childCounts?: Record<string, number>;
    /** File tree: total bytes per folder id. */
    sizes?: Record<string, number>;
    /** File tree `tree-matches` scope: ancestor folders of the matches. */
    ancestors?: TableRecord[];
    /** The rows were capped (`subtree`, `tree-matches`). */
    truncated?: boolean;
    /** Why the source has nothing to show; dashboards show it instead of empty data. */
    notice?: TableNotice;
  };
}

/** Table-wide bulk edit behavior (`table.bulkEdit`). */
export interface TableBulkEditConfig {
  /**
   * Ask for a strong confirmation (a checkbox to tick) when more rows than
   * this change at once. Clearing a value or an irreversible field always
   * asks. Default 50.
   */
  confirmAbove?: number;
  /** Offer "Undo" for 10 seconds after a bulk edit (default true). */
  undo?: boolean | { durationMs?: number };
  /** Show the preview step before applying (default true). */
  preview?: boolean;
  /** "Show row" in the result list; without it, the row is scrolled into view. */
  onShowRow?: (id: string) => void;
}

export interface TableActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** On partial bulk failure, the complete subset of targeted IDs that still need saving. */
  failedIds?: string[];
}

export interface BulkActionResult extends TableActionResult {
  /** One result per row: the dialog names refused rows and offers a retry. */
  results?: import("./bulk-operations").BulkRowResult[];
  /** Clear the rows targeted when the action started without affecting later selections. */
  clearSelection?: boolean;
  /** Dismiss the bulk menu independently from row selection. */
  closeMenu?: boolean;
  /** Display application-provided success or error feedback above the table. */
  message?: string;
}

// biome-ignore lint/suspicious/noConfusingVoidType: Bulk callbacks may let the application own its form, feedback, and follow-up behavior.
export type BulkActionHandlerResult = BulkActionResult | void;

export interface TableAggregateParams {
  advancedFilterJoin?: "and" | "or";
  filters: Record<string, unknown>;
  advancedFilters: AdvancedFilter[];
  search: string;
  calculations: Record<string, CalculationType>;
  locale: string;
  /**
   * Columns whose amounts carry a per-row currency, with the row field
   * holding it: answer their value calculations as `{ byCurrency }`
   * (amounts by ISO 4217 code); the table formats them.
   */
  currencyColumns?: Record<string, string>;
  /**
   * Chart groups: at most two levels (x axis, then series). When present,
   * answer `groups`; `calculations` is then empty. See `chart-model.ts`.
   */
  groupBy?: import("./chart-model").ChartGroupBy[];
  /** Values computed per group, in this order. */
  metrics?: import("./chart-model").ChartMetric[];
  /** IANA zone of date buckets; the browser's zone when omitted. */
  timeZone?: string;
  /** First day of week buckets, 0 = Sunday … 6 = Saturday. */
  weekStartsOn?: number;
}

/** What `actions.aggregate` answers: column calculations, or groups for `groupBy`. */
export interface TableAggregateResponse {
  results?: Record<string, unknown>;
  /** One entry per group when the request has `groupBy`. */
  groups?: import("./chart-model").ChartAggregateGroup[];
  /** The groups were computed over part of the records only. */
  truncated?: boolean;
  meta?: { totalCount?: number; notice?: TableNotice };
}

/** Original displayed row supplied separately from the mutation patch. */
export interface TableMutationContext {
  row: Readonly<TableRecord>;
}

export interface TableActions<TData extends TableRecord = TableRecord> {
  planning?: import("./planning/types").TablePlanningActions;
  list?: (params: TableListParams) => MaybePromise<TableListResult<TData>>;
  aggregate?: (
    params: TableAggregateParams
  ) => MaybePromise<TableAggregateResponse>;
  /** Server operations of the File tree view (path, move, createFolder). */
  tree?: import("./filetree-model").FileTreeActions;
  create?: (data: TableRecord) => MaybePromise<TableActionResult<TData>>;
  update?: (
    id: string,
    data: TableRecord,
    context?: TableMutationContext
  ) => MaybePromise<TableActionResult<TData>>;
  delete?: (
    id: string,
    context?: TableMutationContext
  ) => MaybePromise<TableActionResult>;
  duplicate?: (id: string) => MaybePromise<TableActionResult<TData>>;
  bulkDelete?: (ids: string[]) => MaybePromise<TableActionResult>;
  bulkCopy?: (ids: string[]) => MaybePromise<TableActionResult<TData[]>>;
  /**
   * Bulk edit in one request: every changed row with its own patch (rows of
   * one edit may get different values, e.g. "+10 %"). Answer per row with
   * `results`, or with `failedIds`. Without it, rows sharing a patch go
   * through `bulkUpdate(ids, patch)`, else `update` row by row.
   */
  onBulkUpdate?: (
    changes: import("./bulk-operations").BulkRowChange[]
  ) => Promise<import("./bulk-operations").BulkUpdateResponse>;
  bulkUpdate?: (
    ids: string[],
    data: TableRecord
  ) => MaybePromise<TableActionResult<TData[]>>;
  /**
   * Store a view's manual order. Required for the "Manual order" sort; the
   * host keeps one order per view and applies it when `list` receives the
   * `__manual` sort with `viewId`.
   */
  reorder?: (
    move: import("./manual-order").ManualOrderMove,
    context?: { row: Readonly<TableRecord> }
  ) => Promise<{ success: boolean; error?: string }>;
  /**
   * Custom export and share destinations (webhook, n8n, connector) listed in
   * the view settings "Data" section. `run` receives the current query.
   */
  destinations?: import("./data-destinations").DataDestination<Component>[];
  /**
   * Build export files on the server (CSV, Excel, PDF) from the view's
   * query; return a download link or a Blob. Without it, the browser writes
   * CSV and prints PDF.
   */
  exportFile?: (
    request: import("./export-model").ExportFileRequest
  ) => Promise<import("./export-model").ExportFileResult | undefined>;
  /**
   * Data › Import: extra sources, a server-side bulk write and a key lookup.
   * Without it, CSV imports go through `create` and `update`.
   */
  import?: import("./import-flow").TableImportActions<
    import("./data-destinations").DataDestinationContext
  >;
  /**
   * Share Form views on public links the host serves (publish a snapshot,
   * unpublish, stop accepting responses). Without it, "Share form" is hidden.
   */
  formLinks?: import("./form-view").FormLinkActions;
  /**
   * Places matching a text, best first, for location editors (address
   * suggestions) and imports of addresses. The library ships no geocoder:
   * call your provider (with its key) on your server.
   */
  geocode?: import("./location-model").GeocodeAction;
  /**
   * The host's tag catalogs, for columns with `tags`: their options, created
   * on the fly in pickers, renamed, recolored, merged and deleted in "Manage
   * tags". See `tag-catalog.ts`.
   */
  tags?: import("./tag-catalog").TableTagActions;
  views?: TableViewActions;
  [key: string]: unknown;
}

export interface BulkActionContext<TData extends TableRecord = TableRecord> {
  selectedRows: TData[];
  selectedIds: string[];
  count: number;
  clearSelection: () => void;
  refresh: () => Promise<void>;
  /** The validated values of the action's `params` form. */
  params?: TableRecord;
  /** The rows `check` let through (all selected rows without `check`). */
  readyRows?: TData[];
  readyIds?: string[];
}

/** A row or bulk action's parameters form, on the form engine. */
export interface ActionParamsConfig<TRows> {
  title?: string;
  description?: string;
  submitLabel?: string;
  fields: FormFieldDefinition[];
  defaultValues?: TableRecord | ((rows: TRows) => TableRecord);
}

/** Words of a row action's confirmation. */
export interface RowActionConfirm {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface BulkAction<TData extends TableRecord = TableRecord> {
  id: string;
  label: string;
  icon?: Component;
  variant?: "danger" | "default" | "outline";
  disabled?: boolean | ((context: BulkActionContext<TData>) => boolean);
  color?: string;
  confirm?: { title: string; description?: string; confirmLabel?: string };
  /** Ask for parameters before running, in the confirmation (the form engine). */
  params?: ActionParamsConfig<TData[]>;
  /**
   * Precheck: a reason (or `false`) for a row the action cannot run on. The
   * dialog lists ready and blocked rows; the handler gets `readyRows`.
   */
  check?: (row: TData) => boolean | null | string | undefined;
  handler: (
    context: BulkActionContext<TData>
  ) => MaybePromise<BulkActionHandlerResult>;
}

export interface ToolbarActionContext<TData extends TableRecord = TableRecord>
  extends BulkActionContext<TData> {
  actionsAsIcons: boolean;
  /**
   * The view the table shows now, as a saved view's `config` (the shape
   * `sanitizeViewConfig` accepts; what `view-config-change` reports).
   */
  getViewConfig: () => ViewConfig;
  data: TData[];
  hasListAction: boolean;
  isCreateEnabled: boolean;
  isExportEnabled: boolean;
  isExporting: boolean;
  isFooterCalculationsEnabled: boolean;
  isMobile: boolean;
  selectedCount: number;
  selectedOriginalRows: TData[];
  selectedRowIds: string[];
  tableActions?: TableActions<TData>;
  tableId: string;
  tableType?: string;
}

export interface ToolbarAction<TData extends TableRecord = TableRecord> {
  id: string;
  label: string;
  icon?: Component;
  variant?: "default" | "destructive" | "ghost" | "outline" | "secondary";
  disabled?: boolean | ((context: ToolbarActionContext<TData>) => boolean);
  loading?: boolean;
  showInIconMode?: boolean;
  tooltip?: string;
  /** React-compatible action callback. */
  onClick?: (context: ToolbarActionContext<TData>) => MaybePromise<void>;
  /** @deprecated Use `onClick` for cross-framework catalogues. */
  handler?: (context: ToolbarActionContext<TData>) => MaybePromise<void>;
  requiresFooterCalculations?: boolean;
}

export type ToolbarActionsInput<TData extends TableRecord = TableRecord> =
  | ToolbarAction<TData>[]
  | ((context: ToolbarActionContext<TData>) => ToolbarAction<TData>[]);

export type ToolbarActionsPlacement =
  | "after-export"
  | "before-create"
  | "between-create-export";

export interface DataTableTranslations {
  [key: string]: unknown;
  search?: string;
  create?: string;
  edit?: string;
  delete?: string;
  duplicate?: string;
  export?: string;
  filters?: string;
  columns?: string;
  views?: string;
  saveView?: string;
  noResults?: string;
  noResultsDescription?: string;
  noDataAvailable?: string;
  loading?: string;
  previous?: string;
  next?: string;
  selected?: string;
  rowsPerPage?: string;
  actions?: string;
  openActions?: string;
  options?: string;
  properties?: string;
  sort?: string;
  group?: string;
  calculations?: string;
  calculationsOn?: string;
  calculationsOff?: string;
  editCalculations?: string;
  editCalculationsOn?: string;
  editCalculationsOff?: string;
  reset?: string;
  copyLink?: string;
  ascending?: string;
  descending?: string;
  addSort?: string;
  all?: string;
  none?: string;
  selectAll?: string;
  bulkEdit?: string;
  copy?: string;
  cancel?: string;
  confirm?: string;
}

export interface YayawTableProps<TData extends TableRecord = TableRecord> {
  /** Views rendered by optional registry items, e.g. `{ calendar: calendarRenderer }`. */
  displayModeRenderers?: import("./display-mode-renderer").DisplayModeRenderers;
  /** Built-in record view on row click; fields come from the columns by default, `false` turns it off. */
  details?: import("./record-details").RecordDetailsConfig | false;
  /** Open an application-owned record route or drawer instead of the built-in details. */
  onOpenDetails?: (row: TData) => void;
  onRevertActivity?: import("./record-details").DetailRevertHandler;
  /** Re-applies an undo event (Ctrl/Cmd+Shift+Z, Ctrl+Y) and appends a new event with `redoes: undoEvent.id`. */
  onRedoActivity?: import("./record-details").DetailRevertHandler;
  tableType: string;
  tableId?: string;
  formType?: string;
  className?: string;
  config?: TableConfig<TData>;
  getTableConfig?: (tableType: string) => TableConfig<TData> | undefined;
  getTableActions?: (tableType: string) => TableActions<TData> | undefined;
  getFormConfig?: (
    formType: string,
    context?: FormFieldContext<TData>
  ) => FormConfig<TData> | undefined;
  data?: TData[];
  /**
   * Rows shown before the first request, e.g. a server-rendered first page.
   * They stand for the table's default state (page 1, no filters or search,
   * sorted by `columns.sort` when it is set) and load again on mount unless
   * `initialDataSort` says they were produced in the sort the table starts from.
   */
  initialData?: TData[];
  /**
   * The sort `initialData` was produced with. When it is `columns.sort` (`[]`
   * without one) and the table starts there, the rows are current and do not
   * load again on mount.
   */
  initialDataSort?: SortingState;
  initialRowCount?: number;
  initialPageCount?: number;
  initialViews?: TableView[];
  initialActiveViewId?: string;
  /** The user's favorite view, known by the host; see `initialViewsLoaded`. */
  initialFavoriteViewId?: string | null;
  /** `initialViews` and `initialFavoriteViewId` are complete: the view manager loads neither on mount. */
  initialViewsLoaded?: boolean;
  /** Load the first page during server rendering (`onServerPrefetch`) and render its rows. */
  serverPrefetch?: boolean;
  title?: string;
  description?: string;
  locale?: string;
  translations?: DataTableTranslations;
  enableAdvancedFilters?: boolean;
  enableToolbar?: boolean;
  enableViews?: boolean;
  syncUrl?: boolean;
  customBulkActions?: BulkAction<TData>[];
  searchDebounceMs?: number;
  toolbarActions?: ToolbarActionsInput<TData>;
  toolbarActionsPlacement?: ToolbarActionsPlacement;
  rowSelection?: Record<string, boolean>;
  getRowId?: (row: TData) => string;
  onRowActivate?: (row: TData, event: MouseEvent) => void;
  onRowClick?: (url: string, row: TData, event: MouseEvent) => void;
  onRowSelectionChange?: (selection: Record<string, boolean>) => void;
  activeRowId?: string;
  closeOnError?: boolean;
  showDefaultToastsForCustomHandlers?: boolean;
  onBulkDelete?: (rows: TData[]) => MaybePromise<BulkActionHandlerResult>;
  onBulkEdit?: (
    rows: TData[],
    /** Retained for source compatibility; application-owned callbacks are triggered without a built-in patch. */
    patch?: TableRecord
  ) => MaybePromise<BulkActionHandlerResult>;
  onBulkCopy?: (rows: TData[]) => MaybePromise<BulkActionHandlerResult>;
  onBulkExport?: (rows: TData[]) => MaybePromise<BulkActionHandlerResult>;
  onExport?: (rows: TData[]) => MaybePromise<void>;
  columnTypeMapping?: Record<
    string,
    "date" | "multiSelect" | "number" | "select" | "text"
  >;
  queryClient?: QueryClient;
}

/** Application actions appended to the native row menu. Icons are Vue components. */
export interface RowActionItem<TData extends TableRecord = TableRecord> {
  type?: "custom" | "delete" | "duplicate" | "edit" | "view";
  label: string;
  icon?: Component;
  className?: string;
  disabled?: boolean | ((row: TData) => boolean);
  color?: string;
  variant?: "default" | "destructive";
  onClick?: (
    row: TData,
    params?: TableRecord
  ) => MaybePromise<boolean | undefined>;
  /** Ask before running (`true` uses the default words). */
  confirm?: boolean | RowActionConfirm;
  /** Ask for parameters first; `onClick(row, params)` gets the validated values. */
  params?: ActionParamsConfig<TData>;
}

/** Framework-neutral alias for custom record actions. */
export type ActionItem = RowActionItem;
