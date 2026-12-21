import type { ComponentType } from "react";
import type { GenericModeTableConfigs } from "../utils/display-modes";
import {
  resolveDisplayMode,
  resolveDisplayModes,
} from "../utils/display-modes";
import type { FieldCreateConfig } from "../utils/form-experience";
import type { RecordPresentationConfig } from "../utils/record-presentation";
import type {
  ActionAppearanceConfig,
  FieldChoiceOrder,
} from "../utils/table-contracts";
/**
 * Helper functions for defining and working with table configurations
 */

import type { DateDisplayPreset } from "../types/date-types";
import type {
  TableDensity,
  TableDisplayMode,
  TableGalleryConfig,
  TableKanbanConfig,
} from "../types/display-types";
import type {
  ToolbarActionsInput,
  ToolbarActionsPlacement,
} from "../types/toolbar-types";
import type {
  InlineEditHint,
  InlineEditSaveMode,
  InlineEditSurface,
} from "../utils/inline-edit";
import {
  applyTableFormats,
  type ColumnValueFormat,
  type TableFormatsConfig,
} from "../utils/value-format";
import { defaultTableConfig, defaultTranslations } from "./defaults";
import type { TableFormConfig } from "./form-config";

/**
 * Supported editor types for inline cell editing.
 */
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
  | import("../utils/field-types/registry").FieldKitEditorId;

/**
 * Option used by inline edit select editors.
 */
export interface InlineEditOption {
  /** URL of a monochrome icon that follows the option label color. */
  iconUrl?: string;
  disabled?: boolean;
  label: string;
  value: boolean | number | string;
  /** Picture of the option (a person's photo) for `displayVariant: "avatars"`; initials otherwise. */
  image?: string;
}

/**
 * Per-column inline editing configuration.
 */
export interface InlineEditColumnConfig {
  /**
   * Enable inline edit for this column.
   */
  enabled?: boolean;

  /**
   * Force a specific inline editor.
   */
  editor?: InlineEditEditor;

  /**
   * Debounce delay before auto-save, in milliseconds.
   */
  debounceMs?: number;

  /**
   * Optional form field name to use instead of column id.
   */
  formField?: string;

  /**
   * Options for select editor.
   */
  options?: InlineEditOption[];

  /**
   * Mark this column as read-only in inline mode.
   */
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
  canEdit?: (row: Record<string, unknown>) => boolean;
  /** The column's own editor, for custom types: shown in the panel like a built-in one. */
  component?: ComponentType<InlineCustomEditorProps>;
  /** Checks a value before it is saved; returns the message to show. */
  validate?: (
    value: unknown,
    row: Record<string, unknown>
  ) => string | undefined;
  /**
   * Creates an option from the text typed in a select or multi-select
   * editor (the "Create “text”" entry). Resolve with the saved option.
   */
  onCreateOption?: (
    label: string,
    context: { row: Record<string, unknown>; signal: AbortSignal }
  ) => InlineEditOption | Promise<InlineEditOption>;
  /**
   * Creation from the cell with the same config as a form field's `create`
   * (`onCreate`, `canCreate`, `prefill`), the row as context. Used when
   * `onCreateOption` is absent, with or without a server search.
   */
  create?: FieldCreateConfig<Record<string, unknown>>;
  /** Multi-select: the first value is the main one; a star on each chip makes it first. */
  primary?: boolean;
}

/** Props of a column's own inline editor (`inlineEdit.component`). */
export interface InlineCustomEditorProps {
  value: unknown;
  row: Record<string, unknown>;
  /** Column label, for the editor's accessible name. */
  label: string;
  /** Message of the last refused value, shown under the editor. */
  error?: string;
  /** Id of that message, for `aria-describedby`. */
  errorId?: string;
  onChange: (value: unknown) => void;
  /** Saves and closes (Enter), with the final value when it is given. */
  onCommit: (value?: unknown) => void;
  onCancel: () => void;
}

/**
 * Table-level inline edit behavior.
 */
export interface TableInlineEditConfig {
  /**
   * Enable inline edit globally for the table.
   */
  enabled?: boolean;

  /**
   * Default debounce delay for inline edits, in milliseconds.
   */
  debounceMs?: number;

  /**
   * Inline edit trigger mode.
   */
  trigger?: "doubleClickEnter";

  /**
   * Whether optimistic cache updates are enabled.
   */
  optimistic?: boolean;

  /**
   * Whether to show the debounce progress indicator.
   */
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

/**
 * High-level layout preset for common table surfaces.
 */
export type TableLayoutPreset = "admin" | "catalog" | "default" | "preview";

/**
 * Row click behavior used by table rows.
 */
export type TableRowClickMode =
  | "activate"
  | "default"
  | "edit"
  | "link"
  | "none";

/**
 * Empty/no-results state override for a table.
 */
export interface TableEmptyStateConfig {
  /**
   * Description shown below the empty-state title.
   */
  description?: string;

  /**
   * Whether the empty-state row should be rendered.
   */
  show?: boolean;

  /**
   * Title shown when the table has no rows.
   */
  title?: string;
}

export function resolveTableLayoutPreset(
  layoutPreset: TableLayoutPreset | undefined
): TableLayoutPreset {
  if (
    layoutPreset === "admin" ||
    layoutPreset === "catalog" ||
    layoutPreset === "preview"
  ) {
    return layoutPreset;
  }

  return "default";
}

export function getTableLayoutPresetDefaults(
  layoutPreset: TableLayoutPreset
): Partial<TableBehaviorConfig> {
  if (layoutPreset === "admin") {
    return {
      actionsAsIcons: true,
      defaultPageSize: 20,
      density: "small",
      pageSizeOptions: [10, 20, 50, 100],
    };
  }

  if (layoutPreset === "catalog") {
    return {
      actionsAsIcons: true,
      defaultPageSize: 20,
      density: "medium",
      pageSizeOptions: [10, 20, 50],
    };
  }

  if (layoutPreset === "preview") {
    return {
      actionsAsIcons: true,
      defaultPageSize: 20,
      density: "small",
      pageSizeOptions: [10, 20, 50],
      showToolbarHeader: false,
    };
  }

  return {};
}

export function resolveTableDisplayModes(
  displayModes: TableDisplayMode[] | undefined
): TableDisplayMode[] {
  return resolveDisplayModes(displayModes);
}

export function resolveTableDisplayMode({
  allowedModes,
  displayMode,
}: {
  allowedModes: TableDisplayMode[];
  displayMode?: TableDisplayMode;
}): TableDisplayMode {
  return resolveDisplayMode({ allowed: allowedModes, requested: displayMode });
}

const DATE_PRESET_CACHE = new WeakMap<
  readonly unknown[],
  Map<string, unknown[]>
>();

/**
 * Date columns without a preset or a zone of their own take the table's
 * (`dateDisplayPreset`, `timeZone`), as in Vue, so every surface (cards,
 * charts, exports…) reads one declaration. Date and time columns
 * (`withTime`) without a preset of their own show `"dateTime"`.
 */
export function withTableDatePreset<
  T extends {
    type?: string;
    dateDisplayPreset?: DateDisplayPreset;
    timeZone?: string;
    withTime?: boolean;
    meta?: unknown;
  },
>(
  definitions: T[],
  preset: DateDisplayPreset | undefined,
  timeZone?: string
): T[] {
  const missing = (column: T) =>
    column.type === "date" &&
    (((preset || column.withTime) && !column.dateDisplayPreset) ||
      (timeZone && !column.timeZone));
  if (!definitions.some(missing)) {
    return definitions;
  }
  // The same definitions give the same array: hooks keyed on it stay stable.
  const cacheKey = `${preset ?? ""}|${timeZone ?? ""}`;
  const cached = DATE_PRESET_CACHE.get(definitions)?.get(cacheKey);
  if (cached) {
    return cached as T[];
  }
  const filled = definitions.map((column) => {
    if (!missing(column)) {
      return column;
    }
    const legacy = (column.meta as { dateDisplayPreset?: DateDisplayPreset })
      ?.dateDisplayPreset;
    return {
      ...column,
      dateDisplayPreset:
        column.dateDisplayPreset ??
        legacy ??
        (column.withTime ? ("dateTime" as const) : preset),
      timeZone: column.timeZone ?? timeZone,
    };
  });
  const byKey = DATE_PRESET_CACHE.get(definitions) ?? new Map();
  byKey.set(cacheKey, filled);
  DATE_PRESET_CACHE.set(definitions, byKey);
  return filled;
}

const TABLE_FORMATS_CACHE = new WeakMap<
  object,
  WeakMap<TableFormatsConfig, unknown[]>
>();

/**
 * Columns with the table's `formats` defaults applied (`applyTableFormats`).
 * The same definitions and formats give the same array.
 */
export function withTableFormats<T extends ColumnValueFormat>(
  definitions: T[],
  formats: TableFormatsConfig | undefined
): T[] {
  if (!formats) {
    return definitions;
  }
  const cached = TABLE_FORMATS_CACHE.get(definitions)?.get(formats);
  if (cached) {
    return cached as T[];
  }
  const applied = applyTableFormats(definitions, formats);
  const byFormats = TABLE_FORMATS_CACHE.get(definitions) ?? new WeakMap();
  byFormats.set(formats, applied);
  TABLE_FORMATS_CACHE.set(definitions, byFormats);
  return applied;
}

/**
 * Column definition for a data table
 */
export interface ColumnDefinition {
  /** Title of the form section generated forms put this column's field in. */
  group?: string;
  /** Bulk editing of the generated field: `false`, or `{ ops, irreversible }`. */
  bulk?: import("../utils/bulk-operations").BulkFieldSetting;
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
  }) => React.ReactNode;
  /**
   * Image columns: without an image, show initials with a stable color
   * instead of the image placeholder. `nameColumn` names the column giving
   * them; it defaults to the record's `name`, `title` or `label`.
   * Other columns: an avatar before the value (the image of `imageColumn`,
   * else initials of the value), as a contact list names a record.
   */
  avatar?: import("../utils/initials-avatar").AvatarOption;
  /**
   * A second, quieter line under the cell's value: the value of this column
   * for the same record (a place under a name, a reference under a title).
   * Records without a value there keep a single line.
   */
  subtitleColumn?: string;
  /** Color of the second line for this record; defaults to muted. */
  subtitleTone?: (
    row: Record<string, unknown>
  ) => import("../utils/record-cell").RecordSubtitleTone | undefined;
  /**
   * Additional props for the column
   */
  [key: string]: unknown;

  /**
   * Custom cell renderer for the column
   */
  cellRenderer?: (
    value: unknown,
    row: Record<string, unknown>
  ) => React.ReactNode;

  /**
   * Controls drawn after the cell's value at the table's control size, in
   * every view: add a note, edit a relation, open a link. See `utils/cell-actions.ts`.
   */
  cellActions?: import("../utils/cell-actions").CellActionDefinition<
    Record<string, unknown>,
    React.ReactNode
  >[];

  /** Adds a copy action that writes the cell's value to the clipboard. */
  copyable?: boolean;

  /**
   * Tag columns: each tag's label, tone, icon and title from the row's data.
   * See `utils/tag-items.ts`.
   */
  tagItem?: import("../utils/tag-items").TagItemColumn<
    Record<string, unknown>,
    React.ReactNode
  >["tagItem"];

  /** Tag columns: each tag becomes a button calling this with its value and row. */
  onTagClick?: (value: unknown, row: Record<string, unknown>) => unknown;

  /** Contextual actions for each tag, beside an optional primary onTagClick. */
  tagActions?: import("../utils/tag-items").TagActionDefinition<
    Record<string, unknown>,
    React.ReactNode
  >[];

  /**
   * Whether the column can be filtered
   */
  enableFiltering?: boolean;

  /**
   * Whether the column can be sorted
   */
  enableSorting?: boolean;

  /**
   * Whether the column can be used as a table or Kanban grouping field.
   */
  enableGrouping?: boolean;

  /** Allow the user to resize this column. */
  enableResizing?: boolean;
  /** Allow the user to show or hide this column from the column menu. */
  enableHiding?: boolean;

  /**
   * `false` keeps the column in the table: it never leaves through the Export
   * screen's column lists, `actions.exportFile` requests, the bulk CSV,
   * Connect destinations (`columns`) or connector mappings.
   * @default true
   */
  enableExport?: boolean;
  /** Set to false to omit this column from raw downloads only. */
  enableRawExport?: boolean;
  /** Native cell display format for spreadsheet exports. */
  spreadsheetNumberFormat?: import("../utils/spreadsheet-format").SpreadsheetNumberFormat;

  /**
   * Translation key for the column header
   */
  header: string;

  /**
   * Unique identifier for the column
   */
  id: string;

  /**
   * Type of column (text, number, date, boolean, code, select, etc.)
   * Used to determine how to render and filter the column.
   */
  type?: import("../utils/table-contracts").TableDataType;

  /**
   * Visual rendering variant for option-like columns.
   * Use "tag" to render a pill/badge style while keeping type as select/multiSelect.
   * Use "avatars" for people: each value as its option's `image`, or its
   * initials, overlapping, with the option's label in a tooltip.
   */
  displayVariant?: "default" | "tag" | "avatars" | "switch";

  /**
   * Date display preset for date columns
   */
  dateDisplayPreset?: DateDisplayPreset;

  /**
   * Legacy date-fns format string for date columns
   */
  dateFormat?: string;

  /** IANA zone used by date presets, e.g. "Europe/Paris". */
  timeZone?: string;

  /**
   * A `date` column whose values are a date and a time, stored as ISO 8601
   * instants (`"2026-10-11T07:30:00.000Z"`): cells show both (the
   * `"dateTime"` preset unless the column sets its own), and forms and inline
   * editing pick both, in the column's (or table's) `timeZone`. Filters still
   * compare the calendar day a value falls on in the viewer's zone.
   * @default false
   */
  withTime?: boolean;

  /** Force a 12- or 24-hour clock where a date preset shows a time. */
  hour12?: boolean;

  /**
   * Number, currency, percent, compact or unit display for number columns.
   * Presets "space" | "dot" | "comma" | "locale" remain accepted.
   */
  numberFormat?: import("../utils/value-format").NumberFormatConfig;

  /**
   * The column's value format contract: a format id (`"money"`, `"date"`…,
   * or one added with `defineValueFormat`) or its options, per-row options
   * and per-usage overrides (display, edit, export, sync, filter).
   */
  valueFormat?: import("../utils/value-format").ColumnFormatSpec;

  /**
   * Options of a field type (`money`, `range`, `file`, `richText`…), or of
   * the `choices` editor of a select (`ordered`, `primary`). Forms, inline
   * cells, bulk editing, exports and imports read them.
   */
  typeOptions?: import("../utils/field-types/registry").FieldTypeOptions;

  /**
   * Inline edit configuration for this column.
   */
  inlineEdit?: boolean | InlineEditColumnConfig;

  /**
   * Allow the column to be pinned from the column menu.
   */
  enablePinning?: boolean;

  /**
   * Optional map of tag value -> Tailwind class used by tag columns.
   */
  tagColorMap?: Record<string, string>;
  /** Inherits table.coloredTags; omitted keeps colored tags. */
  coloredTags?: boolean;

  /**
   * A tags column: with `actions.tags`, its options come from the host's
   * catalog, pickers create tags on the fly and "Manage tags" edits them.
   * `multiSelect` columns hold a list of tag ids, `select` columns one.
   */
  tags?: import("../utils/tag-catalog").TagColumnInput;

  /**
   * Preferred column width in pixels.
   */
  size?: number;

  /**
   * Minimum allowed column width in pixels.
   */
  minSize?: number;

  /**
   * Maximum allowed column width in pixels.
   */
  maxSize?: number;

  /**
   * Key that contains the type information for dynamicType columns
   * Only used when type is "dynamicType"
   */
  typeKey?: string;

  /**
   * Display mode for URL columns.
   * - "icon": clickable favicon/icon
   * - "domain": shortened to domain name
   * - "full": truncated full URL
   * Only used when type is "url"
   */
  urlDisplayMode?: "domain" | "full" | "icon" | "row-link";

  /**
   * Whether to enable footer calculations for this column.
   * @default true
   */
  enableCalculation?: boolean;

  /**
   * Freeze this column's footer calculation: the footer shows
   * `defaultCalculation` without a menu to change it, and nothing at all
   * (no "Calculate" button) when the column has no `defaultCalculation`.
   * Overrides `table.lockCalculations`.
   * @default table.lockCalculations
   */
  lockCalculation?: boolean;

  /**
   * Default calculation to show in the footer for this column.
   * If set, the footer will display this calculation on first load
   * (until the user explicitly changes it).
   * @example "sum" for a price column, "count_all" for any column
   */
  defaultCalculation?:
    | "none"
    | "average"
    | "count_all"
    | "count_empty"
    | "count_not_empty"
    | "count_true"
    | "count_false"
    | "count_unique"
    | "count_values"
    | "max"
    | "median"
    | "min"
    | "percent_empty"
    | "percent_not_empty"
    | "percent_true"
    | "percent_false"
    | "range"
    | "sum";
}

/**
 * Configuration for the table behavior
 */
/** Per-mode defaults (`list`, …) come from the display mode registry. */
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

export interface TableBehaviorConfig
  extends GenericModeTableConfigs,
    ActionAppearanceConfig<
      ComponentType<{ className?: string; size?: number }>
    > {
  /** Use neutral badges when false; columns can override this setting. */
  coloredTags?: boolean;
  /**
   * Offer "Manage tags" (rename, recolor, merge, delete) on tags columns when
   * `actions.tags` can; default true. Creating tags in pickers stays available.
   */
  canManageTags?: boolean;
  planning?: import("../planning/types").TablePlanningConfig;
  gantt?: import("../planning/types").TableGanttConfig;
  /**
   * Allow opening the create flow from table UI actions
   */
  allowCreate: boolean;

  /**
   * Allow row edit actions
   */
  allowEdit: boolean;

  /**
   * Allow row duplicate actions
   */
  allowDuplicate: boolean;

  /**
   * Allow row delete actions
   */
  allowDelete: boolean;

  /**
   * Allow bulk edit action
   */
  allowBulkEdit: boolean;

  /** Bulk edit preview, confirmation threshold and undo. */
  bulkEdit?: TableBulkEditConfig;

  /**
   * Allow bulk delete action
   */
  allowBulkDelete: boolean;

  /**
   * Allow inline editing
   */
  allowInlineEdit: boolean;

  /**
   * Allow users to create, update, and delete saved table views.
   */
  allowViewSave?: boolean;

  /**
   * Allow users to save views as shared team views.
   */
  allowViewSharing?: boolean;

  /**
   * Saved views as tabs above the table (desktop). `false` keeps the view
   * menu only; `{ maxVisible }` sets how many tabs show before "More".
   */
  viewTabs?: import("../utils/view-tabs").ViewTabsConfig;

  /**
   * Row-aware guard for standard edit actions.
   * Return false to disable the built-in edit action for that row.
   */
  canEditRow?: (row: Record<string, unknown>) => boolean;

  /**
   * Row-aware guard for standard delete actions.
   * Return false to disable the built-in delete action for that row.
   */
  canDeleteRow?: (row: Record<string, unknown>) => boolean;

  /**
   * Row-aware guard for standard duplicate actions.
   * Return false to disable the built-in duplicate action for that row.
   */
  canDuplicateRow?: (row: Record<string, unknown>) => boolean;

  /**
   * Typed confirmation of row, bulk and record deletions: the delete button
   * enables once the user typed the record's title, a column's value, a fixed
   * word or, for bulk deletion, the number of records.
   */
  deleteConfirmation?: import("../utils/record-details").DeleteConfirmationConfig;

  /**
   * Where the multi-selection action bar shows: under the table, then pinned
   * to the bottom of the screen (`"bottom"`, default), or pinned to the top of
   * the screen (`"top"`), for short screens where the bottom bar gets cut off.
   */
  bulkActionsPosition?: "bottom" | "top";
  /** Distance in px between the top of the screen and the `"top"` bar [24]. */
  bulkActionsTopOffset?: number;

  /**
   * Row-aware guard for selection checkboxes.
   * Return false to prevent selecting that row.
   */
  canSelectRow?: (row: Record<string, unknown>) => boolean;

  /**
   * Show the table toolbar (search and actions)
   */
  showToolbar: boolean;

  /**
   * Show the toolbar header block (title and description)
   */
  showToolbarHeader: boolean;

  /** Show an icon in the toolbar to clear filters and global search. */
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
  facets?: import("../utils/facets-model").TableFacetsConfig | false;
  showClearFilters?: boolean;
  /** Backwards-compatible alias for `showClearFilters`. */
  showResetFilters?: boolean;
  /**
   * Where the "Reset view" icon lives: `"menu"` (default) in the View settings
   * header, or `"toolbar"` beside the settings button, like the other toolbar
   * icons. Phones keep it in the menu.
   */
  viewResetPlacement?: "menu" | "toolbar";

  /**
   * Enable toolbar CSV export button
   */
  export: boolean;

  /** Formats the Export screen offers (default CSV and PDF, Excel with `actions.exportFile` or `excelWriter`). */
  exportFormats?: import("../utils/export-model").ExportFormat[];
  /** Separator of CSV files written in the browser: ",", ";" (French Excel) or tab; default ",". */
  exportCsvSeparator?: import("../utils/export-model").CsvSeparator;
  /**
   * Writes Excel files in the browser: pass `writeXlsx` from the optional
   * Excel item (`yayaw-table-excel`). The Export screen then offers Excel
   * without `actions.exportFile`; with it, the server still builds the files.
   */
  excelWriter?: import("../utils/export-model").ExcelWriter;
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

  /**
   * Enable CSV export in bulk actions menu
   */
  bulkExport: boolean;

  /**
   * Render toolbar action buttons as icons with tooltips
   */
  actionsAsIcons: boolean;

  /**
   * Table density mode
   */
  density: TableDensity;

  /**
   * Opinionated layout preset for common admin/catalog surfaces.
   */
  layoutPreset?: TableLayoutPreset;

  /**
   * Display modes available to users.
   */
  displayModes?: TableDisplayMode[];

  /**
   * Display mode used when no URL/view state overrides it.
   */
  defaultDisplayMode?: TableDisplayMode;

  /**
   * The segmented control beside the filters that changes the view's display
   * mode in one click, shown when `displayModes` has more than one mode;
   * `false` leaves the modes in the view settings only. Default true.
   */
  displayModeSwitch?: boolean;

  /**
   * The create button's label, e.g. "New invoice". With it the button shows
   * its label even with `actionsAsIcons`, and folds to its icon when the
   * toolbar is compact. Without it: the `add_an_item` text, as an icon with
   * `actionsAsIcons`.
   */
  createLabel?: string;

  /**
   * The built-in "Default view": settings over the catalogue's defaults, e.g.
   * filters on the signed-in user's records. Choosing it, resetting it and
   * deleting the active view apply them; the table also starts from them when
   * no link or view (saved, favorite or the host's initial one) sets its state.
   */
  defaultView?: import("../types/view-types").TableViewConfig;

  /**
   * Kanban display mode configuration.
   */
  kanban?: TableKanbanConfig;

  /**
   * Gallery display mode configuration.
   */
  gallery?: TableGalleryConfig;

  /**
   * Offer "Manual order" in the sort menu. Each view keeps its own order,
   * stored by `actions.reorder`; records are never modified.
   */
  manualOrder?: boolean;

  /**
   * Empty/no-results state behavior.
   */
  emptyState?: TableEmptyStateConfig;

  /**
   * One quiet line above the records, with an optional action, that the
   * person can dismiss (a hint, a clean-up to offer).
   */
  notice?: import("../utils/table-notice").TableNoticeConfig;

  /**
   * Default number of rows per page
   */
  defaultPageSize: number;

  /**
   * Enable the column drag-and-drop feature and its controls.
   */
  enableColumnDnd?: boolean;
  /** Order for field choosers. A number sorts lists longer than that threshold (default 12). */
  fieldChoiceOrder?: FieldChoiceOrder;

  /**
   * Enable drag and drop for columns
   */
  enableColumnDragDropByDefault: boolean;

  /** Enable interactive column resizing and persist widths in views. */
  enableColumnResizing?: boolean;

  /**
   * Enable column filters
   */
  enableColumnFilters: boolean;

  /**
   * Enable the advanced filter builder.
   */
  enableAdvancedFilters?: boolean;

  /**
   * Enable column pinning
   */
  enableColumnPinning?: boolean;

  /**
   * Enable selection of multiple rows
   */
  enableMultiRowSelection: boolean;

  /**
   * Enable pagination
   */
  enablePagination: boolean;

  /**
   * Enable row selection
   */
  enableRowSelection: boolean;

  /**
   * Open the edit drawer when a row is clicked.
   * Incompatible with URL columns configured with `urlDisplayMode: "row-link"`.
   * Incompatible with inline edit (`table.inlineEdit` / column `inlineEdit`).
   */
  enableRowClickEdit?: boolean;

  /**
   * Row click behavior. `default` edits when `enableRowClickEdit` is set, follows a row-link column, and otherwise opens the record view.
   */
  rowClickMode?: TableRowClickMode;

  /**
   * Enable sorting
   */
  enableSorting: boolean;

  /**
   * Enable saved table views in the toolbar header
   */
  enableViews?: boolean;

  /**
   * Available options in the page size selector
   */
  pageSizeOptions: number[];

  /**
   * Default date display preset for date columns in this table
   */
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
  formats?: import("../utils/value-format").TableFormatsConfig;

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

  /**
   * Inline edit behavior configuration.
   */
  inlineEdit?: TableInlineEditConfig;

  /**
   * Enable footer row with column calculations (sum, count, average, etc.)
   * @default false
   */
  enableCalculations?: boolean;

  /**
   * Freeze every column's footer calculation: columns show their
   * `defaultCalculation` without a menu, and columns without one show no
   * "Calculate" button. A column's `lockCalculation` overrides it.
   * @default false
   */
  lockCalculations?: boolean;

  /**
   * Enable grouping controls and grouped rows.
   */
  enableGrouping?: boolean;

  /**
   * Rows that grouping covers. `"page"` groups the page that is shown;
   * `"all"` loads every row matching the search and filters (up to
   * `groupingMaxRows`) while a grouping is active, and the groups replace
   * pagination.
   * @default "page"
   */
  groupingScope?: "all" | "page";

  /**
   * Rows loaded at most with `groupingScope: "all"`; past it, the table says
   * that the groups cover part of the rows.
   * @default 2000
   */
  groupingMaxRows?: number;

  /**
   * Keep selected row IDs when search, filters, sorting, or grouping changes.
   */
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

  /**
   * Delay before applying global search, in milliseconds.
   */
  searchDebounceMs?: number;

  /**
   * Synchronize table state with the URL.
   */
  syncUrl?: boolean;
}

/**
 * Configuration for table columns
 */
export interface TableColumnsConfig {
  /**
   * Column definitions
   */
  definitions: ColumnDefinition[];

  /**
   * Columns that cannot be hidden by the user
   */
  mandatory: string[];

  /**
   * Default order of columns (left to right)
   */
  order: string[];

  /**
   * Default sorting configuration
   */
  sort?: Array<{ desc: boolean; id: string }>;

  /**
   * Columns that are visible by default
   */
  visible: string[];
}

/**
 * Complete configuration for a data table
 */
export interface TableConfig {
  /**
   * Configuration for table columns
   */
  columns: TableColumnsConfig;

  /**
   * Form configuration for the table
   */
  /** Shared record presentation; defaults to a right drawer on every viewport. */
  presentation?: RecordPresentationConfig;
  form?: TableFormConfig;

  /**
   * Icon name to use for the table
   */
  icon?: string;

  /**
   * Unique identifier for the table
   */
  id: string;

  /**
   * Configuration for the table behavior
   */
  table: TableBehaviorConfig;

  /** Custom actions rendered with the built-in create and export controls. */
  toolbarActions?: ToolbarActionsInput;

  /** Position of catalogue toolbar actions relative to create and export. */
  toolbarActionsPlacement?: ToolbarActionsPlacement;

  /**
   * Configuration for table translations
   */
  translations: TableTranslationsConfig;
}

/**
 * Configuration for table translations
 */
export interface TableTranslationsConfig {
  /**
   * Translation keys for this table
   */
  keys: Record<string, string>;

  /**
   * Namespace for translations specific to this table
   */
  namespace: string;
}

/**
 * Define a table configuration with defaults applied
 */
export function defineTableConfig(config: {
  columns: TableColumnsConfig;
  /** Shared record presentation; defaults to a right drawer on every viewport. */
  presentation?: RecordPresentationConfig;
  form?: TableFormConfig;
  icon?: string;
  id: string;
  table?: Partial<TableBehaviorConfig>;
  toolbarActions?: ToolbarActionsInput;
  toolbarActionsPlacement?: ToolbarActionsPlacement;
  translations: TableTranslationsConfig;
}): TableConfig {
  const layoutPreset = resolveTableLayoutPreset(config.table?.layoutPreset);
  const layoutPresetDefaults = getTableLayoutPresetDefaults(layoutPreset);

  // Merge the table behavior config with defaults
  const tableDefaults: TableBehaviorConfig = {
    ...defaultTableConfig,
    ...layoutPresetDefaults,
    ...config.table,
    layoutPreset,
    inlineEdit: {
      enabled:
        config.table?.inlineEdit?.enabled ??
        defaultTableConfig.inlineEdit?.enabled,
      debounceMs:
        config.table?.inlineEdit?.debounceMs ??
        defaultTableConfig.inlineEdit?.debounceMs,
      trigger:
        config.table?.inlineEdit?.trigger ??
        (defaultTableConfig.inlineEdit?.trigger as
          | "doubleClickEnter"
          | undefined),
      optimistic:
        config.table?.inlineEdit?.optimistic ??
        defaultTableConfig.inlineEdit?.optimistic,
      showDelayIndicator:
        config.table?.inlineEdit?.showDelayIndicator ??
        defaultTableConfig.inlineEdit?.showDelayIndicator,
      surface: config.table?.inlineEdit?.surface,
      hint: config.table?.inlineEdit?.hint,
      saveMode: config.table?.inlineEdit?.saveMode,
      paste: config.table?.inlineEdit?.paste,
      fill: config.table?.inlineEdit?.fill,
      undo: config.table?.inlineEdit?.undo,
    },
    emptyState: {
      ...defaultTableConfig.emptyState,
      ...config.table?.emptyState,
    },
    dateDisplayPreset:
      config.table?.dateDisplayPreset ??
      (defaultTableConfig.dateDisplayPreset as DateDisplayPreset | undefined),
  };

  return {
    columns: {
      definitions: withTableFormats(
        withTableDatePreset(
          config.columns.definitions,
          tableDefaults.dateDisplayPreset,
          tableDefaults.timeZone
        ),
        tableDefaults.formats
      ),
      mandatory: config.columns.mandatory,
      order: config.columns.order,
      sort: config.columns.sort || [],
      visible: config.columns.visible,
    },
    presentation: config.presentation,
    form: config.form,
    icon: config.icon,
    id: config.id,
    table: tableDefaults,
    toolbarActions: config.toolbarActions,
    toolbarActionsPlacement: config.toolbarActionsPlacement,
    translations: config.translations,
  };
}

/**
 * Get merged translations for a table
 */
export function getMergedTranslations(_tableConfig: TableConfig) {
  return {
    ...defaultTranslations,
    // Custom translations will be added by the useDataTable hook
  };
}
