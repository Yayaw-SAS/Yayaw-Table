"use client";
import {
  type PlanningFormatters,
  planningFormatters,
} from "../planning/format";
import { planningLabelOverrides } from "../planning/labels";
import { PlanningSurface, usePlanningState } from "../planning/react";
import {
  type GenericModeViewConfigs,
  modeDefaultsOf,
  pickGenericModeConfigs,
  withoutDisabledModeRenderers,
} from "../utils/display-modes";
/**
 * New DataTable component using the declarative architecture
 * This component replaces the old DataTable with a more streamlined API
 */

import { createStore, Provider as JotaiProvider, useAtomValue } from "jotai";
import type React from "react";
import type { ReactNode } from "react";
// Import advanced filters hook directly
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import type { TableEmptyStateConfig } from "../config/helpers";
import { withFeedRenderer } from "../feed/feed-renderer";
import { withFileTreeRenderer } from "../filetree/filetree-renderer";
import { withFormRenderer } from "../form/form-renderer";
import { useAutoPageSizeLifetime } from "../hooks/use-auto-page-size";
import type {
  BulkActionCustomHandlerResult,
  BulkDeleteCustomHandlerResult,
} from "../hooks/use-bulk-actions";
import { useDataTable } from "../hooks/use-data-table";
import type {
  TableCatalogueColumnConfig,
  TableCatalogueConfig,
} from "../hooks/use-table-config";
import { useTableConfig } from "../hooks/use-table-config";
import { seedTableViewState } from "../hooks/use-table-url-state";
import {
  type TableViewRequest,
  useViewConfigReport,
  useViewRequest,
} from "../hooks/use-view-config";
import type { TableGanttViewConfig } from "../planning/types";
import { DataTableUIProvider } from "../providers/data-table-ui-provider";
import {
  defaultTranslations,
  TableProvider,
  useTableActions,
  useTableComponents,
  useTranslations,
} from "../providers/table-provider";
import {
  TableInstanceProvider,
  TableStateSyncProvider,
} from "../providers/table-state-sync-provider";
import {
  resolveTranslationsToUiStrings,
  translatedOr,
} from "../providers/translation-cache";
import type { Row } from "../tanstack";
import type { DisplayModeRenderers } from "../types/display-mode-renderer";
import type {
  TableDisplayMode,
  TableGalleryConfig,
  TableKanbanConfig,
  TableListConfig,
} from "../types/display-types";
import type {
  ToolbarActionsInput,
  ToolbarActionsPlacement,
} from "../types/toolbar-types";
import type { DataTableTranslations } from "../types/translations";
import type { TableView, TableViewConfig } from "../types/view-types";
import { resolveFacets } from "../utils/facets-model";
import { isFileTreeAvailable } from "../utils/filetree-model";
import { folderTreeOf } from "../utils/folder-directory";
import { isFormModeEnabled } from "../utils/form-view";
import type {
  DetailRevertHandler,
  RecordDetailsConfig,
} from "../utils/record-details";
import type { ViewConfig } from "../utils/view-config";
import { availableDisplayModes } from "../utils/view-menu";
import type { CustomBulkActionsInput } from "./bulk-actions";
import type { ActionItem } from "./columns/actions-column";
import { DataTableSkeleton } from "./data-table-skeleton";
import { RecordActivityContext } from "./details/record-activity";
import { TableRecordDetails } from "./details/table-record-details";
import { TableFacetsLayout } from "./facets/facet-panel";
// Direct import keeps the toolbar available without a client-only dynamic wrapper.
import { translateWithFallback } from "./filters/i18n-utils";
import { TableFilterBar } from "./filters/table-filter-bar";
// Lazy load heavy components using React.lazy inside './forms/lazy-forms'
import { catalogueFormAtom } from "./forms/atoms/catalogue-form-atoms";
import { useCreateFormFields } from "./forms/hooks/use-create-form-fields";
import { LazyCatalogueFormContainer as CatalogueFormContainer } from "./forms/lazy-forms";
import { LocationProvider } from "./location/location-context";
// Import DataTableClient directly for better SSR compatibility
import { TableComponent as DataTableClient } from "./table-component";
import { TableNotice } from "./table-notice";
import { DataTableAdvancedToolbar } from "./toolbar/data-table-advanced-toolbar";
import { TableDisplayModeSwitcher } from "./toolbar/table-display-mode-switcher";
import { TableGalleryMenu } from "./toolbar/table-gallery-menu";
import { TableGanttSettings } from "./toolbar/table-gantt-settings";
import { TableKanbanGroupingMenu } from "./toolbar/table-kanban-grouping-menu";
import { TableListMenu } from "./toolbar/table-list-menu";
import { TableRendererSettings } from "./toolbar/table-renderer-settings";

// Default UI components
function DefaultTableTitle({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`font-semibold text-foreground text-xl ${className || ""}`}>
      {children}
    </h2>
  );
}

function DefaultTableDescription({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={`text-muted-foreground text-sm ${className || ""}`}>
      {children}
    </p>
  );
}

// Helper hook for creating column options (removed as unused)

// Hook removed - advanced filters are now handled directly in DataTableAdvancedToolbar

const EMPTY_COLUMN_TYPE_MAPPING: Record<string, never> = {};
const KANBAN_GROUPING_SYSTEM_COLUMNS = new Set(["actions", "select"]);
const GALLERY_SYSTEM_COLUMNS = new Set(["actions", "select"]);

interface KanbanGroupingColumn {
  id: string;
  label: string;
  type?: string;
}

interface KanbanGroupingColumnDefinition {
  enableGrouping?: boolean;
  header: string;
  id: string;
  type?: string;
}

interface GalleryControlColumn {
  id: string;
  label: string;
  type?: string;
}

interface GalleryControlColumnDefinition {
  header: string;
  id: string;
  type?: string;
}

function getKanbanGroupingColumns(
  definitions: KanbanGroupingColumnDefinition[]
): KanbanGroupingColumn[] {
  return definitions
    .filter(
      (column) =>
        !KANBAN_GROUPING_SYSTEM_COLUMNS.has(column.id) &&
        column.enableGrouping !== false
    )
    .map((column) => ({
      id: column.id,
      label: column.header,
      type: column.type || "text",
    }));
}

function shouldShowKanbanGroupingControl({
  displayModes,
  enableGrouping,
  groupingColumnsCount,
}: {
  displayModes?: TableDisplayMode[];
  enableGrouping?: boolean;
  groupingColumnsCount: number;
}): boolean {
  return (
    enableGrouping !== false &&
    (displayModes ?? ["table"]).includes("kanban") &&
    groupingColumnsCount > 0
  );
}

function getGalleryControlColumns(
  definitions: GalleryControlColumnDefinition[]
): GalleryControlColumn[] {
  return definitions
    .filter((column) => !GALLERY_SYSTEM_COLUMNS.has(column.id))
    .map((column) => ({
      id: column.id,
      label: column.header,
      type: column.type || "text",
    }));
}

function shouldShowGalleryControl({
  columnsCount,
  displayModes,
}: {
  columnsCount: number;
  displayModes?: TableDisplayMode[];
}): boolean {
  return (displayModes ?? ["table"]).includes("gallery") && columnsCount > 0;
}

function resolveToolbarRuntime({
  config,
  enableAdvancedFilters,
  searchDebounceMs,
  toolbarActions,
  toolbarActionsPlacement,
}: {
  config: TableCatalogueConfig;
  enableAdvancedFilters?: boolean;
  searchDebounceMs?: number;
  toolbarActions?: ToolbarActionsInput;
  toolbarActionsPlacement?: ToolbarActionsPlacement;
}) {
  return {
    resolvedSearchDebounceMs:
      searchDebounceMs ?? config.table.searchDebounceMs ?? 300,
    resolvedToolbarActions: toolbarActions ?? config.toolbarActions,
    resolvedToolbarActionsPlacement:
      toolbarActionsPlacement ??
      config.toolbarActionsPlacement ??
      "between-create-export",
    // Facet clicks are advanced rules: tables with facets show their menu.
    shouldEnableAdvancedFilters:
      (enableAdvancedFilters ?? config.table.enableAdvancedFilters ?? true) ||
      Boolean(
        resolveFacets(config.table.facets, config.columns.definitions, {
          folderColumn: folderTreeOf(
            config.table.filetree,
            config.columns.definitions
          )?.parentColumn,
        })
      ),
  } as const;
}

function resolveDataTableHeaderContent({
  configDescription,
  configTitle,
  description,
  tableType,
  title,
  translate,
  translations,
}: {
  configDescription?: string;
  configTitle?: string;
  description?: string;
  tableType: string;
  title?: string;
  translate: Parameters<typeof translatedOr>[0];
  translations?: DataTableTranslations;
}) {
  const translationText = translations as
    | (DataTableTranslations & { description?: string; title?: string })
    | undefined;

  return {
    displayDescription:
      description ||
      translationText?.description ||
      configDescription ||
      translatedOr(
        translate,
        "table.default_description",
        "Manage your {name}",
        {
          name: tableType,
        }
      ),
    displayTitle:
      title ||
      translationText?.title ||
      configTitle ||
      translatedOr(translate, "table.default_title", "{name} Table", {
        name: tableType,
      }),
  };
}

/** The UI provider's `form` is the create form; the Form mode reads `table.form` itself. On/off flags such as `chart: true` are not settings. */
function uiModeDefaults(table: object) {
  return Object.fromEntries(
    Object.entries(pickGenericModeConfigs(table)).filter(
      ([key, value]) =>
        key !== "form" && Boolean(value) && typeof value === "object"
    )
  ) as Omit<GenericModeViewConfigs, "form">;
}

/** View → Card settings of modes rendered by optional registry items. */
function rendererSettings({
  columns,
  defaultDisplayMode,
  defaults,
  displayModes,
  formFields,
  renderers,
  tableId,
}: {
  columns: TableCatalogueColumnConfig[];
  defaultDisplayMode?: TableDisplayMode;
  defaults: object;
  displayModes?: TableDisplayMode[];
  formFields?: readonly string[];
  renderers?: DisplayModeRenderers;
  tableId: string;
}): Partial<Record<TableDisplayMode, ReactNode>> {
  const settings: Partial<Record<TableDisplayMode, ReactNode>> = {};
  for (const mode of displayModes ?? []) {
    const renderer = renderers?.[mode];
    if (renderer?.Settings) {
      settings[mode] = (
        <TableRendererSettings
          columns={columns}
          defaultDisplayMode={defaultDisplayMode}
          defaults={modeDefaultsOf(defaults, mode)}
          formFields={formFields}
          mode={mode}
          renderer={renderer}
          tableId={tableId}
        />
      );
    }
  }
  return settings;
}

function DataTableHeaderControls({
  defaultDensity,
  allowViewSave,
  allowViewSharing,
  baseData,
  columnTypeMapping,
  defaultDisplayMode,
  defaultFormType,
  displayModes,
  displayModeRenderers,
  rendererColumns,
  rendererDefaults,
  formFields,
  enableKanbanGrouping,
  enableGalleryControl,
  enableAdvancedFilters,
  searchDebounceMs,
  galleryColumns,
  galleryConfig,
  ganttConfig,
  initialActiveViewId,
  listConfig,
  initialViews,
  initialFavoriteViewId,
  initialViewsLoaded,
  kanbanConfig,
  kanbanControlColumns,
  kanbanDefaultGroupBy,
  kanbanGroupingColumns,
  onCreate,
  onExport,
  shouldShowViewControls: _shouldShowViewControls,
  shouldShowViews,
  quickFiltersVisible,
  tableId,
  tableType,
  toolbarActions,
  toolbarActionsPlacement,
}: {
  allowViewSave?: boolean;
  allowViewSharing?: boolean;
  baseData: Record<string, unknown>[];
  columnTypeMapping: Record<
    string,
    "date" | "multiSelect" | "number" | "select" | "text"
  >;
  defaultDisplayMode?: TableDisplayMode;
  defaultDensity?: TableView["config"]["density"];
  defaultFormType: string;
  displayModes?: TableDisplayMode[];
  displayModeRenderers?: DisplayModeRenderers;
  rendererColumns: TableCatalogueColumnConfig[];
  rendererDefaults: object;
  formFields?: readonly string[];
  enableKanbanGrouping: boolean;
  enableGalleryControl: boolean;
  enableAdvancedFilters: boolean;
  searchDebounceMs: number;
  galleryColumns: GalleryControlColumn[];
  galleryConfig?: TableGalleryConfig;
  ganttConfig?: TableGanttViewConfig;
  listConfig?: TableListConfig;
  initialActiveViewId?: string;
  initialViews?: TableView[];
  initialFavoriteViewId?: null | string;
  initialViewsLoaded?: boolean;
  kanbanConfig?: TableKanbanConfig;
  kanbanControlColumns: KanbanGroupingColumn[];
  kanbanDefaultGroupBy?: string;
  kanbanGroupingColumns: KanbanGroupingColumn[];
  onCreate?: (initial?: Record<string, unknown>) => void;
  onExport?: (rows: Record<string, unknown>[]) => Promise<void> | void;
  shouldShowViewControls: boolean;
  shouldShowViews: boolean;
  quickFiltersVisible: boolean;
  tableId: string;
  tableType: string;
  toolbarActions?: ToolbarActionsInput;
  toolbarActionsPlacement: ToolbarActionsPlacement;
}) {
  return (
    <DataTableAdvancedToolbar
      cardSettings={{
        kanban: enableKanbanGrouping ? (
          <TableKanbanGroupingMenu
            columns={kanbanGroupingColumns}
            controlColumns={kanbanControlColumns}
            defaultConfig={kanbanConfig}
            defaultDisplayMode={defaultDisplayMode}
            defaultGroupBy={kanbanDefaultGroupBy}
            embedded
            laneColumns={rendererColumns}
            laneRows={baseData}
            tableId={tableId}
          />
        ) : undefined,
        gallery: enableGalleryControl ? (
          <TableGalleryMenu
            columns={galleryColumns}
            defaultConfig={galleryConfig}
            defaultDisplayMode={defaultDisplayMode}
            embedded
            tableId={tableId}
          />
        ) : undefined,
        list: (displayModes ?? []).includes("list") ? (
          <TableListMenu
            columns={galleryColumns}
            defaultConfig={listConfig}
            defaultDisplayMode={defaultDisplayMode}
            tableId={tableId}
          />
        ) : undefined,
        gantt: (displayModes ?? []).includes("gantt") ? (
          <TableGanttSettings
            defaultConfig={ganttConfig}
            defaultDisplayMode={defaultDisplayMode}
            tableId={tableId}
          />
        ) : undefined,
        ...rendererSettings({
          columns: rendererColumns,
          defaultDisplayMode,
          defaults: rendererDefaults,
          displayModes,
          formFields,
          renderers: displayModeRenderers,
          tableId,
        }),
      }}
      columnTypeMapping={columnTypeMapping}
      data={baseData}
      enableAdvancedFilters={enableAdvancedFilters}
      formType={defaultFormType}
      modeSettings={
        <TableDisplayModeSwitcher
          defaultDisplayMode={defaultDisplayMode}
          displayModes={displayModes}
          tableId={tableId}
        />
      }
      onCreate={onCreate}
      onExport={onExport}
      quickFiltersVisible={quickFiltersVisible}
      searchDebounceMs={searchDebounceMs}
      tableId={tableId}
      tableType={tableType}
      toolbarActions={toolbarActions}
      toolbarActionsPlacement={toolbarActionsPlacement}
      viewManagerProps={{
        enabled: shouldShowViews,
        allowViewSave,
        allowViewSharing,
        defaultDensity,
        defaultDisplayMode,
        initialActiveViewId,
        initialViews,
        initialFavoriteViewId,
        initialViewsLoaded,
        displayModes,
      }}
    />
  );
}

/** Record view derived from the columns, used when no `details` are given. */
const DEFAULT_DETAILS: RecordDetailsConfig = {};

function resolveRecordDetails(
  details: RecordDetailsConfig | false | undefined
): RecordDetailsConfig | undefined {
  return details === false ? undefined : (details ?? DEFAULT_DETAILS);
}

/** Opens the record view, then the host's handler; none when neither exists. */
function rowActivationHandler(
  openDetails: ((row: Record<string, unknown>) => void) | undefined,
  onRowActivate:
    | ((row: Record<string, unknown>, event: React.MouseEvent) => void)
    | undefined
) {
  if (!(openDetails || onRowActivate)) {
    return;
  }
  return (row: Record<string, unknown>, event: React.MouseEvent) => {
    openDetails?.(row);
    onRowActivate?.(row, event);
  };
}

function detailViewHandler(
  details: RecordDetailsConfig | undefined,
  open: (row: Record<string, unknown>) => void,
  onOpenDetails?: (row: Record<string, unknown>) => void
) {
  return onOpenDetails ?? (details ? open : undefined);
}

function useRecordView(
  tableId: string,
  details?: RecordDetailsConfig,
  onOpenDetails?: (row: Record<string, unknown>) => void
) {
  const [viewedRow, setViewedRow] = useState<Record<string, unknown>>();
  const recordForm = useAtomValue(catalogueFormAtom);
  const formOpen = recordForm.isOpen && recordForm.tableId === tableId;
  const standaloneFormOpen = formOpen && recordForm.surfaceOwner !== "details";
  useEffect(() => {
    if (standaloneFormOpen) {
      setViewedRow(undefined);
    }
  }, [standaloneFormOpen]);
  const open = useCallback(
    (row: Record<string, unknown>) => {
      // Keep an inline editor attached to its original record until it closes.
      if (!formOpen) {
        setViewedRow(row);
      }
    },
    [formOpen]
  );
  const openDetails = detailViewHandler(details, open, onOpenDetails);

  return {
    viewedRow: standaloneFormOpen ? undefined : viewedRow,
    setViewedRow,
    openDetails,
  };
}

function PlanningRecordOverlay({
  session,
  locale,
  labels,
  formatters,
  onOpen,
}: {
  session: ReturnType<typeof usePlanningState>["session"];
  locale: string;
  labels?: ReturnType<typeof planningLabelOverrides>;
  formatters?: PlanningFormatters;
  onOpen?: (row: Record<string, unknown>) => void;
}) {
  if (!session) {
    return null;
  }
  return (
    <PlanningSurface
      formatters={formatters}
      labels={labels}
      locale={locale}
      onOpenRecord={
        onOpen
          ? (task) => {
              if (task.record) {
                onOpen(task.record);
              }
            }
          : undefined
      }
      session={session}
    />
  );
}

function isFilterBarVisible(
  prop: boolean | undefined,
  configured: boolean | undefined
): boolean {
  return prop ?? configured ?? false;
}

/** Reports the view the table shows to `onViewConfigChange`. */
function ViewConfigReporter({
  config,
  onChange,
  tableId,
}: {
  config: TableCatalogueConfig;
  onChange: (config: ViewConfig) => void;
  tableId: string;
}) {
  useViewConfigReport(tableId, config, onChange);
  return null;
}

/** Applies the host's `viewRequest` to the running table. */
function ViewRequestApplier({
  config,
  request,
  tableId,
}: {
  config: TableCatalogueConfig;
  request: TableViewRequest | undefined;
  tableId: string;
}) {
  useViewRequest(tableId, config, request);
  return null;
}

function DataTableContent({
  className,
  loadingOverlay,
  enableToolbar = true,
  showFilterBar,
  onRowSelectionChange,
  onRowSelectionStateChange,
  rowSelection,
  onBulkEdit,
  onBulkDelete,
  onBulkCopy,
  onBulkExport,
  customBulkActions,
  closeOnError,
  activeRowId,
  emptyState,
  getRowId,
  onRowClick,
  onRowActivate,
  showDefaultToastsForCustomHandlers,
  onCreate,
  onExport,
  toolbarActions,
  toolbarActionsPlacement,
  tableId: tableIdProp,
  tableType,
  formType,
  title,
  description,
  enableAdvancedFilters,
  searchDebounceMs,
  enableViews = true,
  columnTypeMapping = EMPTY_COLUMN_TYPE_MAPPING,
  initialData,
  initialDataSort,
  initialPageCount,
  initialRowCount,
  initialActiveViewId,
  initialViews,
  initialFavoriteViewId,
  initialViewsLoaded,
  details,
  onOpenDetails,
  onRevertActivity,
  onRedoActivity,
  onViewConfigChange,
  viewRequest,
  rowActions,
  displayModeRenderers,
}: {
  /**
   * Settings to show now, applied once per `key` as a choice of the user:
   * `config` over the current view (its filters, say), or a whole saved view
   * with `replace` and `viewId`. Vue: the `view-request` prop.
   */
  viewRequest?: TableViewRequest;
  /**
   * The view the table shows, as a saved view's `config` (the shape
   * `sanitizeViewConfig` accepts): once the table starts, then after each
   * change of its sort, filters, search, columns, display mode or mode
   * settings. Vue: the `view-config-change` event.
   */
  onViewConfigChange?: (config: ViewConfig) => void;
  rowActions?: ActionItem<Record<string, unknown>>[];
  /**
   * Views rendered by optional registry items, e.g.
   * `{ calendar: calendarRenderer }` from `yayaw-table-calendar`.
   */
  displayModeRenderers?: DisplayModeRenderers;
  /**
   * Built-in record view, shown on row click. Fields come from the columns by
   * default; pass `false` to turn it off. `renderField` and `renderSection`
   * render host-defined fields and sections.
   */
  details?: RecordDetailsConfig | false;
  /** Open an application-owned record route or drawer instead of the built-in details. */
  onOpenDetails?: (row: Record<string, unknown>) => void;
  onRevertActivity?: DetailRevertHandler;
  /**
   * Re-applies an undo event (Ctrl/Cmd+Shift+Z, Ctrl+Y) and appends a new event
   * with `redoes: undoEvent.id`. Redo is off without it.
   */
  onRedoActivity?: DetailRevertHandler;
  className?: string;
  loadingOverlay?: React.ReactNode;
  enableToolbar?: boolean;
  showFilterBar?: boolean;
  onRowSelectionChange?: (rows: Row<Record<string, unknown>>[]) => void;
  onRowSelectionStateChange?: (selection: Record<string, boolean>) => void;
  rowSelection?: Record<string, boolean>;
  onBulkEdit?: (
    rows: Row<Record<string, unknown>>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  onBulkDelete?: (
    rows: Row<Record<string, unknown>>[]
  ) => Promise<BulkDeleteCustomHandlerResult> | BulkDeleteCustomHandlerResult;
  onBulkCopy?: (
    rows: Row<Record<string, unknown>>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  onBulkExport?: (
    rows: Row<Record<string, unknown>>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  customBulkActions?: CustomBulkActionsInput<Record<string, unknown>>;
  closeOnError?: boolean;
  activeRowId?: string;
  emptyState?: TableEmptyStateConfig;
  getRowId?: (row: Record<string, unknown>) => string;
  onRowClick?: (
    url: string,
    row: Record<string, unknown>,
    event: React.MouseEvent
  ) => void;
  onRowActivate?: (
    row: Record<string, unknown>,
    event: React.MouseEvent
  ) => void;
  showDefaultToastsForCustomHandlers?: boolean;
  /**
   * The host's own create flow (a dialog, a wizard, a page): the toolbar's
   * create button and the views' new-row clicks call it instead of the
   * built-in form. The button shows without `actions.create`;
   * `table.allowCreate: false` still hides it. Import keeps `actions.create`.
   */
  onCreate?: (initial?: Record<string, unknown>) => void;
  onExport?: (rows: Record<string, unknown>[]) => void | Promise<void>;
  toolbarActions?: ToolbarActionsInput;
  toolbarActionsPlacement?: ToolbarActionsPlacement;
  /**
   * Stable table instance id used for URL state, cache, selection, and invalidation.
   * Defaults to tableType for backwards compatibility.
   */
  tableId?: string;
  tableType: string; // Required
  /**
   * Default form type used by create/edit forms when the table config does not
   * provide a more specific createFormType/editFormType.
   */
  formType?: string;
  title?: string;
  description?: string;
  /** Whether to enable advanced filtering */
  enableAdvancedFilters?: boolean;
  /** Delay before applying global search, in milliseconds. */
  searchDebounceMs?: number;
  /**
   * Whether to show the saved views manager.
   * Defaults to true and can also be disabled from table config.
   */
  enableViews?: boolean;
  /** Column type mapping for advanced filters */
  columnTypeMapping?: Record<
    string,
    "text" | "number" | "date" | "select" | "multiSelect"
  >;
  /**
   * Server-rendered rows used to hydrate the first table view before the client
   * query refreshes. Pair with initialPageCount and initialRowCount for
   * server-paginated datasets. They stand for the table's default state: page
   * 1 at `table.defaultPageSize`, no filters or search, sorted by
   * `columns.sort` when it is set. Under `columns.sort` they show at once and
   * load again on mount in that sort, unless `initialDataSort` says they were
   * produced in it.
   */
  initialData?: Record<string, unknown>[];
  /**
   * The sort `initialData` was produced with. When it is `columns.sort` (`[]`
   * without one) and the table starts there, the rows are current and do not
   * load again on mount.
   */
  initialDataSort?: { desc: boolean; id: string }[];
  initialPageCount?: number;
  initialRowCount?: number;
  /**
   * Saved view to apply on first render when no URL state is already present.
   */
  initialActiveViewId?: string;
  /**
   * Initial saved views used before the view action list resolves.
   */
  initialViews?: TableView[];
  /**
   * The user's favorite view, known by the host (`views.getFavorite`'s
   * `viewId`); see `initialViewsLoaded`.
   */
  initialFavoriteViewId?: null | string;
  /**
   * `initialViews` are the saved views `views.list` returns, and
   * `initialFavoriteViewId` the favorite: the view manager asks neither on
   * mount, e.g. after a server rendering.
   */
  initialViewsLoaded?: boolean;
}) {
  const tableId = tableIdProp ?? tableType;
  useAutoPageSizeLifetime(tableId);
  const defaultFormType = formType ?? tableType;
  const { session: planningSession } = usePlanningState();
  const { locale: planningLocale, t: planningTranslate } = useTranslations();
  const planningLabels = useMemo(
    () => planningLabelOverrides(planningTranslate),
    [planningTranslate]
  );
  const recordDetails = resolveRecordDetails(details);
  const { viewedRow, setViewedRow, openDetails } = useRecordView(
    tableId,
    recordDetails,
    onOpenDetails
  );

  // Nested translations from TableProvider (used to resolve for DataTableUIProvider)
  const { t: translate, translations: nestedTranslations } = useTranslations();

  // Use our data table hook to get everything we need
  const { columns, config, data, isLoading, pageCount, refetch, rowCount } =
    useDataTable({
      onView: openDetails,
      rowActions,
      recordTitle: recordDetails?.title,
      formType: defaultFormType,
      initialData,
      initialDataSort,
      initialPageCount,
      initialRowCount,
      tableId,
      tableType,
    });
  // The planning dialog reads names, days and fields as the table shows them.
  const planningFormat = useMemo(
    () =>
      planningFormatters(
        config.columns.definitions,
        config.table.gantt,
        planningLocale
      ),
    [config.columns.definitions, config.table.gantt, planningLocale]
  );

  // Use fetched data from API
  const baseData = data || [];

  // Use baseData directly since filtering is handled by the API and DataTableAdvancedToolbar
  const finalData = baseData;

  // Debug logs for advanced filters removed since configuration is now handled in DataTableAdvancedToolbar

  // Get the title and description from props, provider translations, config, or fallback
  const { TitleComponent, DescriptionComponent } = useTableComponents();
  const { displayDescription, displayTitle } = resolveDataTableHeaderContent({
    configDescription: config.translations?.keys?.description,
    configTitle: config.translations?.keys?.title,
    description,
    tableType,
    title,
    translate,
    translations: nestedTranslations,
  });

  // Use custom components if provided, otherwise use defaults
  const Title = TitleComponent || DefaultTableTitle;
  const Description = DescriptionComponent || DefaultTableDescription;
  const shouldShowToolbar = enableToolbar && config.table.showToolbar !== false;
  const shouldShowToolbarHeader = config.table.showToolbarHeader !== false;
  const shouldShowViews =
    enableViews !== false && config.table.enableViews !== false;
  const {
    resolvedSearchDebounceMs,
    resolvedToolbarActions,
    resolvedToolbarActionsPlacement,
    shouldEnableAdvancedFilters,
  } = resolveToolbarRuntime({
    config,
    enableAdvancedFilters,
    searchDebounceMs,
    toolbarActions,
    toolbarActionsPlacement,
  });
  const getTableActions = useTableActions();
  // The Form mode asks what the create form offers, when the host declares it.
  const formFields = useCreateFormFields({
    createFormType: config.form?.createFormType,
    formType: defaultFormType,
    tableId,
    tableType,
  });
  const canCreateRecords =
    config.table.allowCreate !== false &&
    typeof getTableActions?.(tableType)?.create === "function";
  const geocode = getTableActions?.(tableType)?.geocode;
  const locationTranslate = useCallback(
    (key: string, fallback: string) =>
      translateWithFallback(planningTranslate, `location.${key}`, fallback),
    [planningTranslate]
  );
  // The Form mode ships in the table; it is offered when records can be created.
  // The Feed mode ships in the table too; `table.feed: false` withholds it.
  const modeRenderers = useMemo(
    () =>
      withFileTreeRenderer(
        withFormRenderer(
          withoutDisabledModeRenderers(
            withFeedRenderer(displayModeRenderers),
            config.table
          ),
          isFormModeEnabled(config.table.form, canCreateRecords)
        ),
        // The File tree ships in the table; it is offered when rows have a parent column.
        isFileTreeAvailable(config.table.filetree, config.columns.definitions)
      ),
    [
      canCreateRecords,
      config.columns.definitions,
      config.table,
      displayModeRenderers,
    ]
  );
  const offeredDisplayModes = useMemo(
    () =>
      availableDisplayModes(config.table.displayModes, {
        columns: config.columns.definitions,
        planning: Boolean(planningSession),
        renderers: Object.keys(modeRenderers ?? {}),
      }),
    [
      config.columns.definitions,
      config.table.displayModes,
      modeRenderers,
      planningSession,
    ]
  );
  const shouldShowDisplayModes = offeredDisplayModes.length > 1;
  const kanbanGroupingColumns = useMemo(
    () => getKanbanGroupingColumns(config.columns.definitions),
    [config.columns.definitions]
  );
  const galleryColumns = useMemo(
    () => getGalleryControlColumns(config.columns.definitions),
    [config.columns.definitions]
  );
  const shouldShowKanbanGrouping = shouldShowKanbanGroupingControl({
    displayModes: config.table.displayModes,
    enableGrouping: config.table.enableGrouping,
    groupingColumnsCount: kanbanGroupingColumns.length,
  });
  const shouldShowGallery = shouldShowGalleryControl({
    columnsCount: galleryColumns.length,
    displayModes: config.table.displayModes,
  });
  const shouldShowViewControls =
    shouldShowViews ||
    shouldShowDisplayModes ||
    shouldShowKanbanGrouping ||
    shouldShowGallery;

  return (
    <TableStateSyncProvider
      columns={config.columns}
      defaultSorting={config.columns.sort}
      enabled={config.table.syncUrl !== false}
    >
      {onViewConfigChange ? (
        <ViewConfigReporter
          config={config}
          onChange={onViewConfigChange}
          tableId={tableId}
        />
      ) : null}
      <ViewRequestApplier
        config={config}
        request={viewRequest}
        tableId={tableId}
      />
      {/* Location editors (cells, record forms, the Form view) suggest places with `actions.geocode`. */}
      <LocationProvider
        geocode={geocode}
        locale={planningLocale}
        translate={locationTranslate}
      >
        <Suspense fallback={<DataTableSkeleton />}>
          <DataTableUIProvider
            columnsConfig={{
              defaultColumnOrder: config.columns.order || [],
              defaultSort: config.columns.sort || [],
              defaultVisibleColumns: config.columns.visible || [],
              mandatoryColumns: config.columns.mandatory || [],
            }}
            tableConfig={{
              allowBulkDelete: config.table.allowBulkDelete,
              allowBulkEdit: config.table.allowBulkEdit,
              allowCreate: config.table.allowCreate,
              allowDelete: config.table.allowDelete,
              allowDuplicate: config.table.allowDuplicate,
              allowEdit: config.table.allowEdit,
              allowInlineEdit: config.table.allowInlineEdit,
              allowViewSave: config.table.allowViewSave,
              allowViewSharing: config.table.allowViewSharing,
              actionsAsIcons: config.table.actionsAsIcons,
              bulkExport: config.table.bulkExport,
              defaultDisplayMode: config.table.defaultDisplayMode,
              defaultPageSize: config.table.defaultPageSize || 10,
              density: config.table.density,
              displayModes: config.table.displayModes,
              emptyState: config.table.emptyState,
              export: config.table.export,
              showToolbar: config.table.showToolbar,
              showToolbarHeader: config.table.showToolbarHeader,
              enableColumnDragDropByDefault:
                config.table.enableColumnDragDropByDefault,
              enableColumnResizing: config.table.enableColumnResizing,
              enableColumnDnd: config.table.enableColumnDnd,
              enableColumnFilters: config.table.enableColumnFilters,
              enableAdvancedFilters: shouldEnableAdvancedFilters,
              enableColumnPinning: config.table.enableColumnPinning,
              enableCalculations: config.table.enableCalculations,
              enableGrouping: config.table.enableGrouping,
              enableMultiRowSelection:
                config.table.enableMultiRowSelection !== false,
              enablePagination: config.table.enablePagination !== false,
              enableRowSelection: config.table.enableRowSelection,
              enableRowClickEdit: config.table.enableRowClickEdit,
              enableSorting: config.table.enableSorting,
              enableViews: config.table.enableViews,
              preserveSelectionOnQuery: config.table.preserveSelectionOnQuery,
              selectAllMaxRows: config.table.selectAllMaxRows,
              exportMaxRows: config.table.exportMaxRows,
              searchDebounceMs: resolvedSearchDebounceMs,
              syncUrl: config.table.syncUrl,
              inlineEdit: config.table.inlineEdit,
              gallery: config.table.gallery,
              ...uiModeDefaults(config.table),
              manualOrder: config.table.manualOrder,
              planning: config.table.planning,
              gantt: config.table.gantt,
              kanban: config.table.kanban,
              layoutPreset: config.table.layoutPreset,
              enableAutoPageSize: config.table.enableAutoPageSize,
              defaultAutoPageSize: config.table.defaultAutoPageSize,
              pageSizeOptions: config.table.pageSizeOptions || [
                10, 20, 50, 100, 200, 500,
              ],
              rowClickMode: config.table.rowClickMode,
            }}
            tableId={tableId}
            translations={resolveTranslationsToUiStrings(
              (nestedTranslations ??
                defaultTranslations) as DataTableTranslations
            )}
          >
            <div className="flex flex-col gap-4">
              {shouldShowToolbar && shouldShowToolbarHeader && (
                <div className="space-y-1">
                  <Title>{displayTitle}</Title>
                  <Description>{displayDescription}</Description>
                </div>
              )}

              <TableFilterBar
                tableId={tableId}
                tableType={tableType}
                visible={isFilterBarVisible(
                  showFilterBar,
                  config.table.showFilterBar
                )}
              />

              {/* Header with title/description and toolbar */}
              {shouldShowToolbar && (
                <div className="space-y-3">
                  {/* Keep settings mounted while a filter or sort request is loading. */}
                  <DataTableHeaderControls
                    allowViewSave={config.table.allowViewSave}
                    allowViewSharing={config.table.allowViewSharing}
                    baseData={baseData}
                    columnTypeMapping={columnTypeMapping}
                    defaultDensity={config.table.density}
                    defaultDisplayMode={config.table.defaultDisplayMode}
                    defaultFormType={defaultFormType}
                    displayModeRenderers={modeRenderers}
                    displayModes={offeredDisplayModes}
                    enableAdvancedFilters={shouldEnableAdvancedFilters}
                    enableGalleryControl={shouldShowGallery}
                    enableKanbanGrouping={shouldShowKanbanGrouping}
                    formFields={formFields}
                    galleryColumns={galleryColumns}
                    galleryConfig={config.table.gallery}
                    ganttConfig={config.table.gantt}
                    initialActiveViewId={initialActiveViewId}
                    initialFavoriteViewId={initialFavoriteViewId}
                    initialViews={initialViews}
                    initialViewsLoaded={initialViewsLoaded}
                    kanbanConfig={config.table.kanban}
                    kanbanControlColumns={galleryColumns}
                    kanbanDefaultGroupBy={config.table.kanban?.groupBy}
                    kanbanGroupingColumns={kanbanGroupingColumns}
                    listConfig={config.table.list}
                    onCreate={onCreate}
                    onExport={onExport}
                    quickFiltersVisible={isFilterBarVisible(
                      showFilterBar,
                      config.table.showFilterBar
                    )}
                    rendererColumns={config.columns.definitions}
                    rendererDefaults={config.table}
                    searchDebounceMs={resolvedSearchDebounceMs}
                    shouldShowViewControls={shouldShowViewControls}
                    shouldShowViews={shouldShowViews}
                    tableId={tableId}
                    tableType={tableType}
                    toolbarActions={resolvedToolbarActions}
                    toolbarActionsPlacement={resolvedToolbarActionsPlacement}
                  />
                </div>
              )}

              <TableNotice config={config.table.notice} />

              {/* Table content, beside the facet panel when the table has one */}
              <TableFacetsLayout
                tableId={tableId}
                tableType={tableType}
                toolbar={shouldShowToolbar}
              >
                {isLoading ? (
                  <DataTableSkeleton />
                ) : (
                  <DataTableClient
                    activeRowId={activeRowId}
                    className={className}
                    closeOnError={closeOnError}
                    columns={
                      columns as import("../tanstack").ColumnDef<
                        Record<string, unknown>
                      >[]
                    }
                    customBulkActions={customBulkActions}
                    data={finalData}
                    details={recordDetails}
                    displayModeRenderers={modeRenderers}
                    emptyState={emptyState}
                    enableColumnDragDropByDefault={Boolean(
                      config.table.enableColumnDragDropByDefault
                    )}
                    enableColumnFilters={config.table.enableColumnFilters}
                    enableColumnPinning={
                      config.table.enableColumnPinning !== false
                    }
                    enableColumnResizing={
                      config.table.enableColumnResizing === true
                    }
                    enableGrouping={config.table.enableGrouping}
                    enableMultiRowSelection={
                      config.table.enableMultiRowSelection !== false
                    }
                    enablePagination={config.table.enablePagination !== false}
                    enableRowSelection={config.table.enableRowSelection}
                    enableSorting={config.table.enableSorting}
                    formType={defaultFormType}
                    getRowId={getRowId}
                    // Stays mounted when a view or the user changes the column
                    // visibility: the table reads it from the URL state. A table
                    // mounted while those URL writes are pending would keep the
                    // previous URL (nuqs reads it on mount, before it subscribes).
                    key={tableId}
                    loadingOverlay={loadingOverlay}
                    onBulkCopy={onBulkCopy}
                    onBulkDelete={onBulkDelete}
                    onBulkEdit={onBulkEdit}
                    onBulkExport={onBulkExport}
                    onCreate={onCreate}
                    onOpenDetails={openDetails}
                    onRedoActivity={onRedoActivity}
                    onRevertActivity={onRevertActivity}
                    onRowActivate={rowActivationHandler(
                      openDetails,
                      onRowActivate
                    )}
                    onRowClick={onRowClick}
                    onRowSelectionChange={onRowSelectionChange}
                    onRowSelectionStateChange={onRowSelectionStateChange}
                    queryFn={async (_params) => {
                      // For fetched data, use the refetch function
                      await refetch();
                      return {
                        data: finalData,
                        pageCount: pageCount || 1,
                        rowCount: rowCount || finalData.length,
                      };
                    }}
                    rowSelection={rowSelection}
                    showDefaultToastsForCustomHandlers={
                      showDefaultToastsForCustomHandlers
                    }
                    tableId={tableId}
                    tableType={tableType}
                  />
                )}
              </TableFacetsLayout>
            </div>
          </DataTableUIProvider>
        </Suspense>

        <RecordActivityContext.Provider
          value={{
            details: recordDetails,
            getRowId,
            onRevertActivity,
            refresh: refetch,
            rows: finalData,
          }}
        >
          {/* Render the CatalogueForm container to handle form operations */}
          <Suspense fallback={null}>
            <CatalogueFormContainer tableId={tableId} />
          </Suspense>
          <PlanningRecordOverlay
            formatters={planningFormat}
            labels={planningLabels}
            locale={planningLocale}
            onOpen={openDetails}
            session={planningSession}
          />
          <TableRecordDetails
            details={recordDetails}
            formType={defaultFormType}
            getRowId={getRowId}
            onClose={() => setViewedRow(undefined)}
            onRefresh={refetch}
            onRevertActivity={onRevertActivity}
            row={viewedRow}
            rows={finalData}
            tableConfig={config}
            tableId={tableId}
            tableType={tableType}
          />
        </RecordActivityContext.Provider>
      </LocationProvider>
    </TableStateSyncProvider>
  );
}

export function DataTable(
  props: Parameters<typeof DataTableContent>[0] & {
    // Provider props (single entry point API)
    translations?: import("../types/translations").DataTableTranslations;
    locale?: string;
    getFormConfig?: Parameters<typeof TableProvider>[0]["getFormConfig"];
    getTableActions?: Parameters<typeof TableProvider>[0]["getTableActions"];
    getTableConfig?: Parameters<typeof TableProvider>[0]["getTableConfig"];
    columnsConfig?: Parameters<typeof TableProvider>[0]["columnsConfig"];
    tableConfig?: Parameters<typeof TableProvider>[0]["tableConfig"];
    queryClient?: import("@tanstack/react-query").QueryClient;
    TitleComponent?: Parameters<typeof TableProvider>[0]["TitleComponent"];
    DescriptionComponent?: Parameters<
      typeof TableProvider
    >[0]["DescriptionComponent"];
    children?: React.ReactNode;
    /**
     * Isolates this instance on a page with other tables: its URL keys are
     * `<instanceId>-view`, `<instanceId>-historyIndex` and `<instanceId>-…`
     * (instead of `view`, `historyIndex` and `<tableId>-…`) and its state
     * lives in a store of its own. Config, actions and views still use the table.
     */
    instanceId?: string;
    /**
     * Settings an instance with URL sync off starts from, applied before its
     * first request: a saved view (its id becomes the active view) or a view
     * config. For tables embedded without a toolbar, e.g. dashboard widgets,
     * and for hosts that start from a favorite view or default filters.
     * `pageIndex` opens another page than the first (zero-based).
     */
    initialView?: {
      id?: null | string;
      config: TableViewConfig;
      pageIndex?: number;
    };
  }
) {
  const {
    translations,
    locale,
    getFormConfig,
    getTableActions,
    getTableConfig,
    queryClient,
    columnsConfig,
    tableConfig,
    TitleComponent,
    DescriptionComponent,
    tableType,
    tableId,
    formType,
    children,
    instanceId,
    initialView,
    ...rest
  } = props;
  const resolvedTableId = tableId ?? tableType;

  type ContentProps = Parameters<typeof DataTableContent>[0];
  const table = (
    <TableProvider
      columnsConfig={columnsConfig}
      DescriptionComponent={DescriptionComponent}
      getFormConfig={getFormConfig}
      getTableActions={getTableActions}
      getTableConfig={getTableConfig}
      locale={locale}
      queryClient={queryClient}
      TitleComponent={TitleComponent}
      tableConfig={tableConfig}
      tableId={resolvedTableId}
      tableType={tableType}
      translations={
        (translations as DataTableTranslations | undefined) ??
        defaultTranslations
      }
    >
      {children}
      <TableStateScope tableType={tableType}>
        <DataTableContent
          {...(rest as ContentProps)}
          formType={formType}
          tableId={resolvedTableId}
          tableType={tableType}
        />
      </TableStateScope>
    </TableProvider>
  );
  if (!(instanceId || initialView)) {
    return table;
  }
  const sourceConfig = getTableConfig?.(tableType);
  const sourceTable =
    sourceConfig && "table" in sourceConfig ? sourceConfig.table : undefined;
  return (
    <TableInstanceScope
      defaults={{
        density: sourceTable?.density,
        displayMode: sourceTable?.defaultDisplayMode,
        pageSize: sourceTable?.defaultPageSize,
      }}
      initialView={sourceTable?.syncUrl === false ? initialView : undefined}
      instanceId={instanceId}
      tableId={resolvedTableId}
    >
      {table}
    </TableInstanceScope>
  );
}

/**
 * URL sync and the configured sort (`columns.sort`) for every hook of the
 * table, including the ones `DataTableContent` itself calls.
 */
function TableStateScope({
  children,
  tableType,
}: {
  children: ReactNode;
  tableType: string;
}) {
  const { config } = useTableConfig(tableType);
  return (
    <TableStateSyncProvider
      columns={config.columns}
      defaultSorting={config.columns.sort}
      enabled={config.table.syncUrl !== false}
    >
      {children}
    </TableStateSyncProvider>
  );
}

/** A store of the instance's own, started from `initialView` when given. */
function TableInstanceScope({
  children,
  defaults,
  initialView,
  instanceId,
  tableId,
}: {
  children: ReactNode;
  defaults: Parameters<typeof seedTableViewState>[3];
  initialView?: {
    id?: null | string;
    config: TableViewConfig;
    pageIndex?: number;
  };
  instanceId?: string;
  tableId: string;
}) {
  const [store] = useState(() => {
    const instanceStore = createStore();
    if (initialView) {
      seedTableViewState(instanceStore, tableId, initialView, defaults);
    }
    return instanceStore;
  });
  return (
    <JotaiProvider store={store}>
      <TableInstanceProvider instanceId={instanceId}>
        {children}
      </TableInstanceProvider>
    </JotaiProvider>
  );
}

// Simple toolbar component removed as unused
