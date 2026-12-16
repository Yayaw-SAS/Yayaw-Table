import {
  type QueryClient,
  QueryClientContext,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useHydrateAtoms } from "jotai/utils";
import type React from "react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
} from "react";
// Import atoms with correct paths
import {
  type DataTableColumnsConfig,
  type DataTableConfig,
  tableColumnsConfigAtom,
  tableConfigAtom,
} from "../atoms/config-atoms";
// Import form config type
import type {
  FieldValues,
  FormConfig,
  FormConfigContext,
} from "../components/forms/types";
import type { TableConfig } from "../config/helpers";
import { PlanningContext } from "../planning/react";
import {
  canDeriveRowsPlanning,
  createRowsPlanningAdapter,
} from "../planning/rows-adapter";
import {
  createPlanningSession,
  withPlanningActions,
} from "../planning/session";
import type { CalculationType } from "../types/footer-types";
import type {
  DataTableTranslations,
  TranslationParams,
} from "../types/translations";
import type { TableViewActions } from "../types/view-types";
import { resolveTableQueryClient } from "./query-client-requirements";
import {
  TagCatalogProvider,
  useTagCatalogRuntime,
} from "./tag-catalog-provider";
import { createTranslationFunction } from "./translation-cache";

// Define proper types for the helper functions
export interface TableAggregateResultValue {
  raw: number | string | null;
  label: string;
  /**
   * Amounts by ISO 4217 code, for a column with a `currencyColumn`. A host
   * may answer only this (no label): the table formats one amount per
   * currency, or the converted sum with `currencyConversion`.
   */
  byCurrency?: Record<string, number>;
}

export interface TableAggregateParams {
  advancedFilterJoin?: "and" | "or";
  filters: Record<string, unknown>;
  advancedFilters: unknown[];
  search: string;
  calculations: Record<string, CalculationType>;
  locale: string;
  /**
   * Columns whose amounts carry a per-row currency, with the row field
   * holding it: answer their value calculations as `byCurrency`.
   */
  currencyColumns?: Record<string, string>;
  /**
   * Chart groups: at most two levels (x axis, then series). When present,
   * answer `groups`; `calculations` is then empty. See `utils/chart-model.ts`.
   */
  groupBy?: import("../utils/chart-model").ChartGroupBy[];
  /** Values computed per group, in this order. */
  metrics?: import("../utils/chart-model").ChartMetric[];
  /** IANA zone of date buckets; the browser's zone when omitted. */
  timeZone?: string;
  /** First day of week buckets, 0 = Sunday … 6 = Saturday. */
  weekStartsOn?: number;
}

/**
 * Why a source has nothing to show (`{ code: "notConfigured", message }`), in
 * a `list` or `aggregate` answer's `meta.notice`: dashboards show it instead
 * of empty data.
 */
export type TableNotice = { code?: string; message?: string } | string;

/** What `actions.aggregate` answers: column calculations, or groups for `groupBy`. */
export interface TableAggregateResponse {
  results?: Record<string, TableAggregateResultValue>;
  /** One entry per group when the request has `groupBy`. */
  groups?: import("../utils/chart-model").ChartAggregateGroup[];
  /** The groups were computed over part of the records only. */
  truncated?: boolean;
  meta?: {
    totalCount?: number;
    notice?: TableNotice;
  };
}

/** Original displayed row supplied separately from the mutation patch. */
export interface TableMutationContext {
  row: Readonly<Record<string, unknown>>;
}

export interface TableActions {
  planning?: import("../planning/types").TablePlanningActions;
  list?: (params: Record<string, unknown>) => Promise<{
    data: unknown[];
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
      ancestors?: unknown[];
      /** The rows were capped (`subtree`, `tree-matches`). */
      truncated?: boolean;
      /** Why the source has nothing to show; dashboards show it instead of empty data. */
      notice?: TableNotice;
    };
  }>;
  aggregate?: (params: TableAggregateParams) => Promise<TableAggregateResponse>;
  /** Server operations of the File tree view (path, move, createFolder). */
  tree?: import("../utils/filetree-model").FileTreeActions;
  create?: (data: Record<string, unknown>) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  update?: (
    id: string,
    data: Record<string, unknown>,
    context?: TableMutationContext
  ) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  delete?: (
    id: string,
    context?: TableMutationContext
  ) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  duplicate?: (id: string) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  bulkDelete?: (ids: string[]) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  bulkCopy?: (ids: string[]) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  /**
   * Bulk edit in one request: every changed row with its own patch (rows of
   * one edit may get different values, e.g. "+10 %"). Answer per row with
   * `results`, or with `failedIds`. Without it, rows sharing a patch go
   * through `bulkUpdate(ids, patch)`, else `update` row by row.
   */
  onBulkUpdate?: (
    changes: import("../utils/bulk-operations").BulkRowChange[]
  ) => Promise<import("../utils/bulk-operations").BulkUpdateResponse>;
  bulkUpdate?: (
    ids: string[],
    data: Record<string, unknown>
  ) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
    fieldErrors?: Record<string, string>;
    failedIds?: string[];
  }>;
  /**
   * Store a view's manual order. Required for the "Manual order" sort; the
   * host keeps one order per view and applies it when `list` receives the
   * `__manual` sort with `viewId`.
   */
  reorder?: (
    move: import("../utils/manual-order").ManualOrderMove,
    context?: TableMutationContext
  ) => Promise<{ success: boolean; error?: string }>;
  /**
   * Custom export and share destinations (webhook, n8n, connector) listed in
   * the view settings "Data" section. `run` receives the current query.
   */
  destinations?: import("../utils/data-destinations").DataDestination<ReactNode>[];
  /**
   * Build export files on the server (CSV, Excel, PDF) from the view's
   * query; return a download link or a Blob. Without it, the browser writes
   * CSV and prints PDF.
   */
  exportFile?: (
    request: import("../utils/export-model").ExportFileRequest
  ) => Promise<import("../utils/export-model").ExportFileResult | undefined>;
  /**
   * Data › Import: extra sources, a server-side bulk write and a key lookup.
   * Without it, CSV imports go through `create` and `update`.
   */
  import?: import("../utils/import-flow").TableImportActions<
    import("../utils/data-destinations").DataDestinationContext
  >;
  /**
   * Share Form views on public links the host serves (publish a snapshot,
   * unpublish, stop accepting responses). Without it, "Share form" is hidden.
   */
  formLinks?: import("../utils/form-view").FormLinkActions;
  /**
   * Places matching a text, best first, for location editors (address
   * suggestions) and imports of addresses. The library ships no geocoder:
   * call your provider (with its key) on your server.
   */
  geocode?: import("../utils/location-model").GeocodeAction;
  /**
   * The host's tag catalogs, for columns with `tags`: their options, created
   * on the fly in pickers, renamed, recolored, merged and deleted in "Manage
   * tags". See `utils/tag-catalog.ts`.
   */
  tags?: import("../utils/tag-catalog").TableTagActions;
  views?: TableViewActions;
  [key: string]: unknown;
}

function useOptionalProviderQueryClient(): QueryClient | undefined {
  return useContext(QueryClientContext) ?? undefined;
}

interface TableProviderContextType {
  translations: DataTableTranslations;
  locale: string;
  t: (key: string, params?: TranslationParams) => string;
  getFormConfig?: <TFieldValues extends FieldValues = FieldValues>(
    formType: string,
    context?: FormConfigContext<TFieldValues>
  ) => FormConfig<TFieldValues> | undefined;
  getTableActions?: (tableType: string) => TableActions | undefined;
  getTableConfig?: (
    tableType: string
  ) => TableConfig | DataTableConfig | undefined;

  // UI Components for custom styling
  TitleComponent?: React.ComponentType<{
    children: React.ReactNode;
    className?: string;
  }>;
  DescriptionComponent?: React.ComponentType<{
    children: React.ReactNode;
    className?: string;
  }>;
}

const TableProviderContext = createContext<
  TableProviderContextType | undefined
>(undefined);

interface TableProviderProps {
  tableType?: string;
  children: ReactNode;
  translations: DataTableTranslations;
  locale?: string;
  getFormConfig?: <TFieldValues extends FieldValues = FieldValues>(
    formType: string,
    context?: FormConfigContext<TFieldValues>
  ) => FormConfig<TFieldValues> | undefined;
  getTableActions?: (tableType: string) => TableActions | undefined;
  getTableConfig?: (
    tableType: string
  ) => TableConfig | DataTableConfig | undefined;

  // From data-table-ui-provider
  columnsConfig?: Partial<DataTableColumnsConfig>;
  tableConfig?: Partial<DataTableConfig>;
  tableId: string;

  // Optional QueryClient - create one if not provided
  queryClient?: QueryClient;

  // Custom UI components
  TitleComponent?: React.ComponentType<{
    children: React.ReactNode;
    className?: string;
  }>;
  DescriptionComponent?: React.ComponentType<{
    children: React.ReactNode;
    className?: string;
  }>;
}

// Note: Translation functions moved to separate translation-cache.ts file for optimization

export function TableProvider({
  children,
  translations,
  locale = "en",
  getFormConfig,
  getTableActions,
  getTableConfig,
  columnsConfig,
  tableConfig,
  tableId: _tableId,
  tableType: planningTableType,
  queryClient,
  TitleComponent,
  DescriptionComponent,
}: TableProviderProps) {
  // Create optimized translation function using cache
  const t = useMemo(
    () => createTranslationFunction(translations),
    [translations]
  );
  const providerQueryClient = useOptionalProviderQueryClient();
  const resolvedQueryClient = useMemo(
    () =>
      resolveTableQueryClient({
        explicitQueryClient: queryClient,
        providerQueryClient,
      }),
    [queryClient, providerQueryClient]
  );

  // Prepare table configuration (from data-table-ui-provider)
  const defaultTableConfig = useAtomValue(tableConfigAtom);
  const mergedTableConfig = useMemo(() => {
    if (!tableConfig) {
      return defaultTableConfig;
    }

    return {
      ...defaultTableConfig,
      ...tableConfig,
      inlineEdit: {
        ...defaultTableConfig.inlineEdit,
        ...tableConfig.inlineEdit,
      },
    };
  }, [defaultTableConfig, tableConfig]);

  // Prepare columns configuration (from data-table-ui-provider)
  const defaultColumnsConfig = useAtomValue(tableColumnsConfigAtom);
  const mergedColumnsConfig = useMemo(() => {
    return columnsConfig
      ? { ...defaultColumnsConfig, ...columnsConfig }
      : defaultColumnsConfig;
  }, [defaultColumnsConfig, columnsConfig]);

  // Hydrate all atoms with the provided values
  useHydrateAtoms([
    [tableConfigAtom, mergedTableConfig],
    [tableColumnsConfigAtom, mergedColumnsConfig],
  ]);

  const planningType = planningTableType ?? _tableId;
  const planningCatalogue = useMemo(
    () => getTableConfig?.(planningType),
    [getTableConfig, planningType]
  );
  /**
   * A catalogue entry states its behaviour either nested under `table` or flat
   * at the top level, and resolveTableCatalogueConfig reads both. Planning has
   * to read both as well, or a flat entry loses its planning and gantt mapping
   * here and the Gantt is withheld from a table that had configured it.
   */
  const planningBehavior = useMemo(() => {
    if (!planningCatalogue) {
      return mergedTableConfig;
    }
    const behavior =
      "table" in planningCatalogue
        ? planningCatalogue.table
        : planningCatalogue;
    return { ...behavior, ...tableConfig };
  }, [planningCatalogue, tableConfig, mergedTableConfig]);
  const rawPlanningActions = useMemo(
    () => getTableActions?.(planningType),
    [getTableActions, planningType]
  );
  /**
   * A table that maps its own start/end columns gets a Gantt from its existing
   * list/update actions, the way Kanban and Gallery need only column mappings.
   * An explicit planning adapter always wins.
   */
  const derivedPlanning = useMemo(() => {
    const planning = planningBehavior?.planning;
    if (
      !planning?.enabled ||
      rawPlanningActions?.planning ||
      !rawPlanningActions?.list ||
      !canDeriveRowsPlanning(planningBehavior?.gantt)
    ) {
      return undefined;
    }
    return createRowsPlanningAdapter({
      config: planning,
      gantt: planningBehavior?.gantt,
      list: rawPlanningActions.list,
      update: rawPlanningActions.update,
    });
  }, [planningBehavior, rawPlanningActions]);
  const planningSession = useMemo(() => {
    const planningActions =
      rawPlanningActions?.planning ?? derivedPlanning?.actions;
    if (!(planningBehavior?.planning?.enabled && planningActions)) {
      return undefined;
    }
    return createPlanningSession({
      // Rows carry dates and hierarchy, never relationships.
      config: derivedPlanning
        ? { ...planningBehavior.planning, allowDependencyEdit: false }
        : planningBehavior.planning,
      actions: planningActions,
      allowEdit: planningBehavior.allowEdit,
      canEditRow:
        "canEditRow" in planningBehavior
          ? planningBehavior.canEditRow
          : undefined,
      onChanged: async () => {
        await resolvedQueryClient.queryClient.invalidateQueries({
          queryKey: ["tableData"],
        });
        await resolvedQueryClient.queryClient.invalidateQueries({
          queryKey: ["tableColumnCalculations"],
        });
      },
    });
  }, [
    derivedPlanning,
    planningBehavior,
    rawPlanningActions,
    resolvedQueryClient.queryClient,
  ]);
  useEffect(() => {
    planningSession?.connect();
    return () => planningSession?.dispose();
  }, [planningSession]);
  const resolvedActions = useMemo(
    () =>
      planningSession && rawPlanningActions
        ? withPlanningActions(rawPlanningActions, planningSession)
        : rawPlanningActions,
    [planningSession, rawPlanningActions]
  );
  const getResolvedTableActions = useMemo(
    () => (type: string) =>
      type === planningType ? resolvedActions : getTableActions?.(type),
    [planningType, resolvedActions, getTableActions]
  );
  // Tags columns take their options from the host's catalogs (`actions.tags`).
  const tagCatalogs = useTagCatalogRuntime({
    getTableActions: getResolvedTableActions,
    getTableConfig,
    locale,
    queryClient: resolvedQueryClient.queryClient,
    tableId: _tableId ?? planningType ?? "",
    tableType: planningType ?? "",
    translate: t,
  });

  // Stabilize the context value to prevent unnecessary re-renders
  const value = useMemo(
    () => ({
      translations,
      locale,
      t,
      getFormConfig,
      getTableActions: getResolvedTableActions,
      getTableConfig: tagCatalogs.getTableConfig,
      TitleComponent,
      DescriptionComponent,
    }),
    [
      translations,
      locale,
      t,
      getFormConfig,
      getResolvedTableActions,
      tagCatalogs.getTableConfig,
      TitleComponent,
      DescriptionComponent,
    ]
  );

  const content = (
    <TableProviderContext.Provider value={value}>
      <TagCatalogProvider value={tagCatalogs.api}>
        <PlanningContext.Provider value={planningSession}>
          {children}
        </PlanningContext.Provider>
      </TagCatalogProvider>
    </TableProviderContext.Provider>
  );

  if (resolvedQueryClient.shouldProvideQueryClient) {
    return (
      <QueryClientProvider client={resolvedQueryClient.queryClient}>
        {content}
      </QueryClientProvider>
    );
  }

  return content;
}

/**
 * Hook to use translations in components
 */
export function useTranslations() {
  const context = useContext(TableProviderContext);

  if (context === undefined) {
    throw new Error("useTranslations must be used within a TableProvider");
  }

  return context;
}

/** The table's translations and locale, or `undefined` outside a provider. */
export function useOptionalTranslations() {
  return useContext(TableProviderContext);
}

/**
 * Hook to get the current locale
 */
export function useLocale() {
  const context = useContext(TableProviderContext);

  if (context === undefined) {
    throw new Error("useLocale must be used within a TableProvider");
  }

  return context.locale;
}

/**
 * Hook to get form configuration
 */
export function useFormConfig() {
  const context = useContext(TableProviderContext);

  if (context === undefined) {
    throw new Error("useFormConfig must be used within a TableProvider");
  }

  return context.getFormConfig;
}

/**
 * Hook to get table actions
 */
export function useTableActions() {
  const context = useContext(TableProviderContext);

  if (context === undefined) {
    throw new Error("useTableActions must be used within a TableProvider");
  }

  return context.getTableActions;
}

/**
 * Hook to get table configuration
 */
export function useTableConfig() {
  const context = useContext(TableProviderContext);

  if (context === undefined) {
    throw new Error("useTableConfig must be used within a TableProvider");
  }

  return context.getTableConfig;
}

/**
 * Hook to get custom UI components
 */
export function useTableComponents() {
  const context = useContext(TableProviderContext);

  if (context === undefined) {
    throw new Error("useTableComponents must be used within a TableProvider");
  }

  return {
    TitleComponent: context.TitleComponent,
    DescriptionComponent: context.DescriptionComponent,
  };
}

/**
 * Default English translations
 */
export const defaultTranslations: DataTableTranslations = {
  actions: {
    dataActions: "Data actions",
    shareError: "Unable to share the link",
    close: "Close",
    create: "Create",
    delete: "Delete",
    edit: "Edit",
    copy: "Copy",
    copied: "Copied",
    export: "Export",
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    title: "Actions",
    view: "Info",
  },
  bulk: {
    close_menu: "Close bulk actions menu",
    confirm_copy_description:
      "You are about to copy {count} {count, plural, one {item} other {items}}.",
    confirm_delete_description: "This action cannot be undone.",
    confirm_title:
      "{action} {count} {count, plural, one {item} other {items}}?",
    select_all: "Select all {count} rows",
    select_all_limit: "Narrow the filters to select all ({max} rows at most)",
  },
  columns: {
    title: "Columns",
    hide: "Hide column",
    show: "Show column",
    visible: "Visible columns",
    hidden: "Hidden columns",
    drag: "Drag {column} column",
    resetOrder: "Reset column order",
    toggleVisibility: "Toggle columns",
    hideAll: "Hide all columns",
    showAll: "Show all columns",
    edit_property: "Edit Property",
    filter: "Filter",
    hide_in_view: "Hide in View",
    pin_left: "Pin left",
    pin_right: "Pin right",
    reorder: "Drag to Reorder",
    resize: "Resize column",
    reset_width: "Reset width",
    sort_ascending: "Sort Ascending",
    sort_descending: "Sort Descending",
    unpin: "Unpin",
  },
  common: {
    none: "None",
    true: "True",
    false: "False",
    loading: "Loading...",
    error: "Error",
    success: "Success",
    reset: "Reset",
    search: "Search",
  },
  collection: {
    actions: "Actions",
    cancel: "Cancel",
    deleteItem: "Delete",
    editItem: "Edit",
    moveDown: "Move down",
    moveUp: "Move up",
    save: "Save",
  },
  inline: {
    edit_hint: "Click or press Enter to edit",
    invalid_value: "Invalid value",
    missing_row_id: "Cannot save inline edit: missing row id.",
    missing_update_action:
      "Inline edit requires actions.update in getTableActions.",
    save_error: "Failed to save inline changes.",
    save_scheduled: "Save scheduled",
    saving: "Saving...",
    select_no_options: "No options available",
    create_option: 'Create "{label}"',
  },
  filters: {
    title: "Filters",
    add: "Add filter",
    remove: "Remove filter",
    apply: "Apply filters",
    clear: "Clear filters",
    select_all: "Select all",
    noResults: "No results found",
    noFilters: "No filters applied",
    search: "Search {filter}...",
    selectedCount: "{count} {count, plural, one {selected} other {selected}}",
    active_count:
      "{count} {count, plural, one {active filter} other {active filters}}",
    column: "Column",
    value: "Value",
    value_to: "Value to",
    select_operator: "Select operator",
    error: "Filter error",
    operators: {
      contains: "Contains",
      equals: "Equals",
      starts_with: "Starts with",
      ends_with: "Ends with",
      not_contains: "Does not contain",
      empty: "Is empty",
      not_empty: "Is not empty",
      greater_than: "Greater than",
      less_than: "Less than",
      greater_than_or_equal: "Greater than or equal",
      less_than_or_equal: "Less than or equal",
      between: "Between",
      not_equals: "Not equals",
      is: "Is",
      is_not: "Is not",
      is_any_of: "Is any of",
      is_none_of: "Is none of",
      contains_all: "Contains all",
      contains_none: "Contains none",
      before: "Before",
      after: "After",
      on_or_before: "On or before",
      on_or_after: "On or after",
      within_distance: "Within distance of",
      within_bounds: "Within area",
    },
    types: {
      text: "Text",
      number: "Number",
      date: "Date",
      select: "Select",
      multiSelect: "Multiple options",
      option: "Option",
      multiOption: "Multiple options",
    },
    date_shortcuts: {
      today: "Today",
      yesterday: "Yesterday",
      last_7_days: "Last 7 days",
      last_30_days: "Last 30 days",
      this_month: "This month",
    },
    advanced: {
      title: "Advanced filters",
      basic_title: "Basic filters",
      convert_to_advanced: "Convert to advanced filter",
      filter_options: "Filter options",
      edit_filter: "Edit filter",
      enable_filter: "Enable filter",
      disable_filter: "Disable filter",
      edit_filter_for: "Edit filter for {column}",
      editing: "Editing",
      done: "Done",
      reset_filters: "Reset filters",
      empty_description: "Add filters to narrow down the results.",
      add_first_filter: "Add your first filter to get started.",
      quick_start: "Quick start",
      quick_start_search: "Search specific columns",
      quick_start_status: "Filter by status",
      quick_start_date: "Limit by date range",
      load_error_title: "Could not load filters",
      load_error_description:
        "There was a problem loading advanced filters. Please retry.",
      retry: "Try again",
      results_count: "{count} results",
      no_results_with_search:
        'No items match "{search}" with the current filters.',
      no_results_description: "No items match the current filter criteria.",
      adjust_filters_hint: "Try adjusting your filters or search terms.",
      modify_filters: "Modify filters",
      filtered_in: "Filtered in {time}",
      search_columns: "Search columns...",
      no_columns_found: "No columns found",
      no_columns_available: "No columns available",
      no_popular_filters: "No popular filters available",
      no_recent_filters: "No recent filters",
      try_different_search: "Try a different search term.",
      add_column: "Add {column}",
      active: "Active",
      activate: "Activate",
      off: "Off",
    },
    faceted: {
      sort_by_label: "Sort by label",
      sort_by_count: "Sort by count",
      sort_by_value: "Sort by value",
      sort_by_trending: "Sort by trending",
      selected_of_total: "{selected} of {total} selected",
      options_count: "{count} options",
      select_all: "Select all",
      select_none: "Select none",
      top_5: "Top 5",
      trending: "Trending",
      no_options_found: "No options found",
      no_options_available: "No options available",
      try_different_search: "Try a different search term.",
      no_data_for_filter: "No data available for this filter.",
      statistics: "Statistics",
      options: "Options",
      records: "Records",
      coverage: "Coverage: {percentage}% of data",
    },
    add_menu: {
      all: "All",
      popular: "Popular",
      recent: "Recent",
      clear_search_hint: "Clear search to see all columns",
      navigate_hint: "Use arrow keys to navigate",
      categories: {
        recent: "Recently used",
        popular: "Popular",
        text: "Text fields",
        number: "Number fields",
        date: "Date fields",
        select: "Selection fields",
      },
    },
    presets: {
      title: "Presets",
      panel_title: "Filter presets",
      share: "Share",
      duplicate: "Duplicate",
      load: "Load",
      used_times: "Used {count} times",
      last_used: "Last: {date}",
      save_dialog_title: "Save filter preset",
      save_dialog_description: "Save your current filters to reuse them later.",
      name_label: "Name",
      name_placeholder: "My preset",
      description_label: "Description",
      description_placeholder: "What does this preset filter?",
      tags_label: "Tags",
      tags_placeholder: "tag1, tag2, tag3",
      make_public: "Make preset public",
      no_active_filters_to_save: "Add at least one active filter to save.",
      save_preset: "Save preset",
      saving: "Saving...",
      delete_title: "Delete preset",
      delete_description:
        "Are you sure you want to delete this preset? This action cannot be undone.",
      save_current: "Save current filters",
      import: "Import",
      export_all: "Export all",
      search_placeholder: "Search presets...",
      no_presets_found: "No presets found",
      try_different_search: "Try a different search term.",
      create_first_hint: "Create your first preset from current filters.",
      save_first: "Save first preset",
      tabs: {
        all: "All",
        recent: "Recent",
        popular: "Popular",
        system: "System",
      },
    },
  },
  filter_types: {
    option: "Option",
    multiOption: "Multiple options",
  },
  form: "Form",
  value: "Value",
  pagination: {
    first: "Go to first page",
    last: "Go to last page",
    next: "Go to next page",
    previous: "Go to previous page",
    of: "of",
    page: "Page",
    rowsPerPage: "Rows per page",
    autoPageSize: "Automatic",
    showing: "Page {page} of {total}",
    selectedCount:
      "{selected} of {total} {total, plural, one {row} other {rows}} selected",
  },
  search: {
    placeholder: "Search...",
  },
  selection: {
    rows: "{count} {count, plural, one {row} other {rows}} selected",
  },
  sorting: {
    ascending: "Sort ascending",
    descending: "Sort descending",
    choose_column: "Select column",
    current: "Current sort",
  },
  views: {
    view: "View",
    settings: "View settings",
    cardSettings: "Card settings",
    chartSettings: "Chart settings",
    listSettings: "Displayed properties settings",
    modified: "Unsaved changes",
    upToDate: "This view is already up to date",
    readOnly: "This view cannot be modified",
    saveCurrent: "Save this view…",
    reset: "Reset view",
    resetSavedDescription: "Restore the saved settings",
    resetDefaultDescription: "Restore the initial settings",

    title: "Views",
    current: "Current View",
    save: "Save View",
    saveAs: "Save as new view",
    update: "Update view",
    delete: "Delete view",
    rename: "Rename view",
    setDefault: "Set as default",
    favorite: "Favorite view",
    setFavorite: "Use this view on arrival",
    removeFavorite: "Remove favorite view",
    favoriteError: "Could not load or save the favorite view",
    defaultView: "Default view",
    tabs: "Views",
    viewActions: "View actions",
    filterViews: "Find a view",
    more: "More views",
    newView: "New view",
    moveLeft: "Move left",
    moveRight: "Move right",
    moveUp: "Move up",
    moveDown: "Move down",
    moved: "View “{name}” moved to position {position} of {count}",
    orderError: "Could not save the order of the views",
    default_system_view: "Default System View",
    systemView: "System View",
    custom_view: "Custom View",
    temporary_view: "Temporary View",
    viewName: "View Name",
    noViews: "No saved views",
    confirmDelete: "Are you sure you want to delete this view?",
    confirmDeleteWithName: "Are you sure you want to delete the view '{name}'?",
    manage: "Manage Views",
    saveChanges: "Save changes",
    saveChangesTooltip: "Save changes made to this view",
    add_view: "Add view",
    view_options: "View options",
    view_name: "View name",
    cannot_delete_system_view: "Cannot delete system view",
    cannot_update_system_view: "Cannot update system view",
    view_created_successfully: "View created successfully",
    view_updated_successfully: "View updated successfully",
    view_deleted_successfully: "View deleted successfully",
    error_saving_view: "Error saving view",
    error_updating_view: "Error updating view",
    error_deleting_view: "Error deleting view",
    error_loading_views: "Error loading views",
    display: {
      title: "Display mode",
      calendar: "Calendar",
      chart: "Chart",
      feed: "Feed",
      filetree: "File tree",
      map: "Map",
      form: "Form",
      gantt: "Gantt",
      gallery: "Gallery",
      list: "List",
      table: "Table",
      kanban: "Kanban",
    },
    gallery: {
      title: "Gallery settings",
      image: "Image",
      titleColumn: "Title",
      properties: "Properties",
      aspectRatio: "Ratio",
      imageFit: "Image fit",
      cardSize: "Card size",
      previewSize: "Preview size",
      showLabels: "Show property labels",
      wide: "Wide",
      square: "Square",
      video: "Video",
      portrait: "Portrait",
      cover: "Cover",
      contain: "Contain",
      small: "Small",
      medium: "Medium",
      large: "Large",
    },
    kanban: {
      titleColumn: "Title",
      properties: "Properties",
      showLabels: "Show property labels",
      lanes: "Lanes",
      hiddenLanes: "Hidden lanes",
      showLane: "Show {lane}",
      moveLaneUp: "Move {lane} up",
      moveLaneDown: "Move {lane} down",
      resetLanes: "Reset lanes",
    },
    gantt: {
      planning: "Planning",
      task: "Task",
      start: "Start",
      end: "End",
      parent: "Parent",
      root: "No parent",
      source: "Table",
      predecessor: "Predecessor",
      type: "Dependency type",
      lag: "Offset",
      unit: "Count offset in",
      working: "Working days",
      calendar: "Calendar days",
      dependencies: "Dependencies",
      add: "Add dependency",
      edit: "Edit",
      remove: "Remove",
      preview: "Review changes",
      apply: "Apply all changes",
      cancel: "Cancel",
      save: "Preview changes",
      close: "Close",
      loading: "Loading planning…",
      retry: "Reload planning",
      empty: "No tasks match this view",
      clear: "Clear filters",
      unscheduled: "Not scheduled",
      before: "Before",
      after: "After",
      reason: "Reason",
      day: "Day",
      week: "Week",
      month: "Month",
      today: "Today",
      previous: "Previous period",
      next: "Next period",
      weekStart: "First day of week",
      showLinks: "Show dependencies",
      move: "Move",
      resizeStart: "Resize start",
      resizeEnd: "Resize end",
      expand: "Expand",
      collapse: "Collapse",
      noAdapter:
        "Configure table.planning and actions.planning to load this planning.",
      record: "Open record",
      newLink: "New dependency",
      requested: "Requested change",
      summary: "Summary dates",
      group: "Group or calendar adjustment",
      dependency: "Dependency",
      noDates: "—",
      relationsChanged: "Dependency changes are included in this transaction.",
      settings: "Gantt settings",
      zoom: "Zoom",
    },
    history: {
      undo: "Undo change",
      redo: "Redo change",
      nothing_to_undo: "Nothing to undo",
      nothing_to_redo: "Nothing to redo",
    },
    notifications: {
      created: "View created successfully",
      updated: "View updated successfully",
      deleted: "View deleted successfully",
      setAsDefault: "View set as default successfully",
      error: {
        create: "Failed to create view",
        update: "Failed to update view",
        delete: "Failed to delete view",
        setDefault: "Failed to set view as default",
      },
    },
    dialog: {
      save: {
        title: "Save View",
        description: "Save your current configuration as a custom view",
        name: "Name",
        namePlaceholder: "My custom view",
        default: "Set as default view",
        global: "Share with team",
        save: "Save",
        saving: "Saving...",
        layout: "Layout",
      },
      manage: {
        title: "Manage Views",
        description: "Manage your saved table views",
        name: "Name",
        type: "Type",
        created: "Created",
        actions: "Actions",
        rename: "Rename view",
        delete: "Delete view",
        setDefault: "Set as default",
        editColumns: "Edit Columns",
        stopEdit: "Stop Editing",
        editSystemViewWarning: "(Will create a new view)",
      },
    },
  },
  state: {
    loading: "Loading data...",
    noData: "No data available",
    error: "Error loading data",
    error_description: "An error occurred: {message}",
  },
  url_state: {
    copy_link: "Copy link",
    link_copied: "Link copied to clipboard",
    reset: "Reset filters",
    share: "Share",
    auto_save: "Auto-saving...",
    save_success: "View saved successfully",
  },
  demo: {
    title: "URL Table Demo",
    copy_url: "Copy URL",
    save_view: "Save View",
    reset: "Reset",
    view: "View",
    sort_by: "Sort by",
    select_view: "Select a view",
    select_sort: "Select sorting",
    view_name_placeholder: "Enter view name",
    save: "Save",
    current_state: "Current State",
    data: "Data",
    loading: "Loading...",
    name_asc: "Name (A-Z)",
    name_desc: "Name (Z-A)",
    date_asc: "Date (oldest first)",
    date_desc: "Date (newest first)",
  },
  table: {
    no_results: "No results found",
    no_results_description: "No data matches your current filters",
    hide_column: "Hide column",
    show_column: "Show column",
    toggle_columns: "Toggle columns",
    selected_rows: "{count} {count, plural, one {row} other {rows}} selected",
    sort_ascending: "Sort ascending",
    sort_descending: "Sort descending",
    drag_column: "Drag column",
    default_title: "{name} Table",
    default_description: "Manage your {name}",
  },
  calculations: {
    none: "None",
    count: "Count",
    percent: "Percent",
    more: "More options",
    count_all: "Count all",
    count_values: "Count values",
    count_unique: "Count unique",
    count_empty: "Count empty",
    count_not_empty: "Count not empty",
    count_true: "Count true",
    count_false: "Count false",
    percent_empty: "Percent empty",
    percent_not_empty: "Percent not empty",
    percent_true: "Percent true",
    percent_false: "Percent false",
    sum: "Sum",
    average: "Average",
    median: "Median",
    min: "Min",
    max: "Max",
    range: "Range",
    calculate: "Calculate",
    selection: "Selection",
    page: "This page",
    all: "All rows",
  },
  destinations: {
    done: "Sent",
    connect: "Connect",
    copyLink: "Copy link",
  },
  menu: {
    data: "Data",
    back: "Back",
    columns: "Columns",
    columns_visible: "{count} {count, plural, one {visible} other {visibles}}",
    filter: "Filter",
    filters: "Filters",
    group: "Group",
    selection_column: "Selection",
    select_column: "Select column",
    current_groups:
      "{count, plural, one {Current group} other {Current groups}}",
    active_groups:
      "{count} {count, plural, one {active group} other {active groups}}",
    options: "Options",
    density: "Table density",
    properties: "Properties",
    footer_calculations: "Footer calculations",
    footer_calculations_on: "On",
    footer_calculations_off: "Off",
    edit_calculations: "Edit calculations",
    edit_calculations_on: "On",
    edit_calculations_off: "Off",
    sort: "Sort",
    subgroup: "Subgroup",
    title: "Options",
    reset_all: "Reset all",
    reset_all_description:
      "Clear filters, sort, grouping, and show all columns",
  },
  add_an_item: "Add item",
};
