"use client";

/**
 * Advanced toolbar component for DataTable
 * Provides advanced filtering, view management, and other table controls
 */

import { translatedOr } from "../../providers/translation-cache";
import type { TableDisplayMode } from "../../types/display-types";
import { resolveDisplayModes } from "../../utils/display-modes";
import { TableDisplayModeSegments } from "./table-display-mode-switcher";
import type { TableView } from "../../types/view-types";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue, useSetAtom } from "jotai";
import {
  Download,
  FunnelX,
  Loader2,
  MoreHorizontal,
  Link2,
  Plug,
  PlusIcon,
  RotateCcw,
  Send,
  Share2,
  Upload,
  X,
} from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import type {
  ColumnDef,
  ColumnFiltersState,
  ColumnSizingState,
  GroupingState,
  Row,
  SortingState,
  Table,
  VisibilityState,
} from "@/components/ui/yayaw-table/tanstack";
import { cn } from "@/lib/utils";
import { Button } from "@/src/components/ui/button";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
} from "@/src/components/ui/tooltip";
import {
  filterResetVersionAtom,
  selectedRowsAtom,
} from "../../atoms/table-atoms";
import { useDataTable } from "../../hooks/use-data-table";
import {
  useColumnsFilterConfig,
  useDataTableAdvancedFilters,
  useTableAccessors,
} from "../../hooks/use-data-table-advanced-filters";
import { useFolderFilterConfig } from "../../hooks/use-folder-filter-config";
import { useTableConfig } from "../../hooks/use-table-config";
import { useTableInstance } from "../../hooks/use-table-instance";
import { useTableUrlState } from "../../hooks/use-table-url-state";
import { useCurrentViewConfig } from "../../hooks/use-view-config";
import { useToolbarLayout } from "../../hooks/use-toolbar-layout";
import { tableFilterContext } from "../../utils/table-contracts";
import {
  useLocale,
  useTableActions as useProviderTableActions,
  useTranslations,
} from "../../providers/table-provider";
import { useTableInstanceId } from "../../providers/table-state-sync-provider";
import type {
  ColumnDataType,
  ToolbarAction,
  ToolbarActionContext,
  ToolbarActionsInput,
  ToolbarActionsPlacement,
} from "../../types";
import type { DateDisplayPreset } from "../../types/date-types";
import { DATE_DISPLAY_PRESETS } from "../../types/date-types";
import { buildCsvExportColumns, exportRowsAsCsv } from "../../utils/csv-export";
import {
  fetchAllFilteredRows,
  type TableListAction,
  toAdvancedFiltersParam,
  toFiltersParam,
  toOrderByParam,
  toPageSize,
} from "../../utils/filtered-rows";
import { TableTooltip } from "../../utils/table-tooltip";
import {
  areTableViewConfigsEqual,
  resolveTableViewConfig,
  tableViewDefaults,
} from "../../utils/table-view-state";
import { sharePageUrl } from "../../utils/view-menu";
import { FacetsToggle } from "../facets/facet-panel";
import { TableFilterBar } from "../filters/table-filter-bar";
import { NewFolderButton } from "../folders/new-folder";
import {
  catalogueFormAtom,
  openCreateForm,
} from "../forms/atoms/catalogue-form-atoms";
import {
  StackMenuContent,
  StackMenuItem,
} from "@/components/ui/custom/stack-menu";
import { useMobileSettingsScreens } from "./mobile-settings-screens";
import { TableDataMenu } from "./table-data-menu";
import { DestinationScheduleButton } from "./schedule-panel";
import {
  defaultExportFileName,
  downloadExportFile,
  type ExportColumn,
  type ExportColumnChoice,
  type ExportSettings,
  availableExportFormats,
  exportLabels,
  isExportableColumn,
  printExportPage,
  runExport,
} from "../../utils/export-model";
import {
  type DataDestination,
  type DataDestinationContext,
  dataDestinationQuery,
  groupDataDestinations,
  runDataDestination,
} from "../../utils/data-destinations";
import { isSchedulable, scheduleLabel } from "../../utils/schedule-model";
import {
  type ConnectorViewColumn,
  connectorColumnFormats,
  connectorColumnOptions,
  connectorLabels,
  connectorScheduleSuffix,
  hasConnector,
  isConnectorImportSource,
  type SyncDirection,
} from "../../utils/connector-flow";
import { lazyComponent } from "../lazy-component";
import { importScreen } from "./import-screen";
import { SearchBar } from "./sections/search-bar";
import { FilterBarDate } from "../filters/filter-bar-date";
import { FilterChipsBar } from "../filters/menu/filter-chips-bar";
import {
  type FilterMenu,
  useFilterMenu,
  useFilterMenuMounted,
} from "../../hooks/use-filter-menu";
import { TableDensityMenu } from "./table-density-menu";
import { TableMenu } from "./table-menu";
import { DataTableViewManager, tableViewsQueryKey } from "./table-view-manager";
import {
  partitionToolbarActions,
  resolveToolbarActionState,
  resolveToolbarActions,
  shouldRenderToolbarAction,
} from "./toolbar-actions";
import { isCalculationLocked } from "../../types/footer-types";
import {
  TooltipContent,
} from "../layers/layered-content";


// Debug flag to help track issues - activated for debugging

// Define DataTableColumnDef type to fix TypeScript errors
// Panels load when their screen opens, not with the toolbar.
const ConnectorPanel = lazyComponent(
  async () => (await import("./connector-panel")).ConnectorPanel
);
const ExportPanel = lazyComponent(
  async () => (await import("./export-panel")).ExportPanel
);
const SchedulePanel = lazyComponent(
  async () => (await import("./schedule-panel")).SchedulePanel
);

export type DataTableColumnDef<TData> = ColumnDef<TData> & {
  enableHiding?: boolean;
  meta?: {
    label?: string;
  };
};

/**
 * Props for the DataTableAdvancedToolbar component - DEPRECATED: use only tableId
 */
interface DataTableAdvancedToolbarProps<_TData = Record<string, unknown>> {
  viewManagerProps?: Partial<
    Pick<
      ComponentProps<typeof DataTableViewManager>,
      | "enabled"
      | "allowViewSave"
      | "allowViewSharing"
      | "defaultDensity"
      | "defaultDisplayMode"
      | "initialViews"
      | "initialViewsLoaded"
      | "initialFavoriteViewId"
      | "initialActiveViewId"
      | "displayModes"
      | "tabs"
    >
  >;
  quickFiltersVisible?: boolean;
  modeSettings?: ReactNode;
  cardSettings?: Partial<Record<TableDisplayMode, ReactNode>>;
  /**
   * CSS class name
   */
  className?: string;

  /**
   * Column filters state
   */
  columnFilters?: ColumnFiltersState;

  /**
   * Available columns with their metadata
   */
  columns?: {
    canFilter?: boolean;
    canGroup?: boolean;
    canHide?: boolean;
    canSort?: boolean;
    id: string;
    label: string;
  }[];

  /**
   * Column visibility state
   */
  columnVisibility?: VisibilityState;

  /**
   * Grouping state
   */
  grouping?: GroupingState;

  /**
   * Whether to hide the global filter
   */
  hideGlobalFilter?: boolean;

  /**
   * Whether to hide the menu
   */
  hideMenu?: boolean;

  /**
   * Whether to hide view options
   */
  hideViewOptions?: boolean;

  /**
   * Menu button props
   */
  menuButtonProps?: Record<string, unknown>;

  /**
   * Function to set column filters
   */
  setColumnFilters?: (state: ColumnFiltersState) => void;

  /**
   * Function to set column visibility
   */
  setColumnVisibility?: (state: VisibilityState) => void;

  /**
   * Function to set grouping
   */
  setGrouping?: (state: GroupingState) => void;

  /**
   * Function to set sorting
   */
  setSorting?: (state: SortingState) => void;

  /**
   * Sorting state
   */
  sorting?: SortingState;

  /**
   * Table instance
   */
  table?: Table<Record<string, unknown>>;

  /**
   * Table ID for identifying which table this toolbar controls
   */
  tableId: string;

  /**
   * Table configuration type. Defaults to tableId for backwards compatibility.
   */
  tableType?: string;

  /**
   * Default form type for create/edit forms. Defaults to tableType.
   */
  formType?: string;

  /**
   * View options
   */
  viewOptions?: Record<string, unknown>;

  /**
   * Whether to enable advanced filtering
   */
  enableAdvancedFilters?: boolean;

  /**
   * Data for advanced filtering (optional, if not provided, will be fetched)
   */
  data?: Record<string, unknown>[];

  /**
   * Column type mapping for advanced filters
   */
  columnTypeMapping?: Record<
    string,
    "text" | "number" | "date" | "select" | "multiSelect"
  >;

  /** The host's create flow (DataTable `onCreate`): the create button calls it instead of the form. */
  onCreate?: (initial?: Record<string, unknown>) => void;

  /**
   * Callback to override default toolbar export behavior
   */
  onExport?: (rows: Record<string, unknown>[]) => void | Promise<void>;

  /**
   * Custom actions rendered in toolbar
   */
  toolbarActions?: ToolbarActionsInput;

  /**
   * Placement for custom toolbar actions
   */
  toolbarActionsPlacement?: ToolbarActionsPlacement;

  /** Delay before applying global search, in milliseconds. */
  searchDebounceMs?: number;
}

// Define DataTableState type to handle state properties
interface DataTableState {
  columnFilters?: ColumnFiltersState;
  columns?: Record<string, unknown>[];
  columnVisibility?: VisibilityState;
  grouping?: GroupingState;
  sorting?: SortingState;
}

// Removed unused renderToolbarContent function - was causing import errors

/**
 * Helper function to create column options from table configuration
 */
function createColumnOptions(
  tableConfig: Record<string, unknown>,
  _columnTypeMapping: Record<string, string>,
  t?: (key: string, params?: Record<string, string | number>) => string
) {
  const isDateDisplayPreset = (value: unknown): value is DateDisplayPreset => {
    return (
      typeof value === "string" &&
      DATE_DISPLAY_PRESETS.includes(value as DateDisplayPreset)
    );
  };

  // Get column definitions from table configuration
  const columns = tableConfig.columns as Record<string, unknown> | undefined;
  const table = tableConfig.table as Record<string, unknown> | undefined;
  const tableDateDisplayPreset = isDateDisplayPreset(table?.dateDisplayPreset)
    ? table.dateDisplayPreset
    : undefined;
  const columnDefinitions =
    (columns?.definitions as Record<string, unknown>[]) || [];

  // Create column options from configuration instead of table instance
  const options = columnDefinitions
    .filter((colDef) => colDef.id !== "select" && colDef.id !== "actions") // Skip system columns
    .map((colDef) => {
      const columnDateDisplayPreset = (
        colDef as { dateDisplayPreset?: unknown }
      ).dateDisplayPreset;
      const rawDateFormat =
        (colDef as { dateFormat?: unknown }).dateFormat ??
        (colDef as { meta?: { dateFormat?: unknown } }).meta?.dateFormat;
      // A date and time column keeps its time in exports.
      const fallbackDatePreset =
        colDef.withTime === true ? "dateTime" : tableDateDisplayPreset;
      const resolvedDateDisplayPreset = isDateDisplayPreset(
        columnDateDisplayPreset
      )
        ? columnDateDisplayPreset
        : fallbackDatePreset;
      const resolvedDateFormat =
        typeof rawDateFormat === "string" ? rawDateFormat : undefined;
      const option = {
        canFilter: colDef.enableColumnFilter !== false,
        // Grouping: enable by default for non-system columns unless explicitly disabled via config
        // If a future config flag like enableGrouping exists on colDef, respect it; otherwise default to true
        canGroup:
          (colDef as { enableGrouping?: boolean }).enableGrouping !== false,
        canHide: colDef.enableHiding !== false,
        canSort: colDef.enableSorting !== false,
        id: String(colDef.id),
        label: String(colDef.header || colDef.id),
        // Enhanced properties from column definition
        placeholder: t
          ? t("filters.search", {
              filter: String(colDef.header || colDef.id),
            })
          : `Filter by ${colDef.header || colDef.id}...`,
        options: (colDef as { options?: unknown }).options,
        // Tags columns show their options' colors in filter menus.
        tags: Boolean((colDef as { tags?: unknown }).tags),
        coloredTags:
          (colDef as { coloredTags?: boolean }).coloredTags ??
          (table?.coloredTags as boolean | undefined),
        dateDisplayPreset: resolvedDateDisplayPreset,
        dateFormat: resolvedDateFormat,
        // Filter chips show values in the column's format.
        numberFormat: (colDef as { numberFormat?: unknown }).numberFormat,
        type: colDef.type,
      };
      return option;
    });
  return options;
}

/**
 * Helper function to setup table configuration and state
 */
function useToolbarSetup(tableId: string, tableType: string) {
  const { t } = useTranslations();

  const { state } = useDataTable({
    tableId,
    tableType,
  });

  const { config: tableConfig } = useTableConfig(tableType);

  return { t, state, tableConfig };
}

// Extracted: setup advanced filters related memoized values
function useAdvancedFiltersSetup(
  tableType: string,
  tableId: string,
  data: unknown[],
  columnOptions: {
    [key: string]: unknown;
    id: string;
    label: string;
    canFilter?: boolean;
    dateDisplayPreset?: DateDisplayPreset;
    dateFormat?: string;
  }[],
  columnTypeMapping: Record<
    string,
    "text" | "number" | "date" | "select" | "multiSelect"
  >
) {
  const advancedColumnsConfig = useColumnsFilterConfig(
    columnOptions,
    columnTypeMapping
  );

  const accessors = useTableAccessors(
    data,
    columnOptions.map((col: unknown) =>
      String((col as Record<string, unknown>).id || "")
    )
  );

  const advancedFiltersResult = useDataTableAdvancedFilters({
    tableType,
    tableId,
    strategy: "client",
    data,
    advancedColumnsConfig,
    accessors,
    autoComputeFaceted: true,
  });

  return { advancedColumnsConfig, accessors, advancedFiltersResult };
}

// Extracted: memoize final columns
function useFinalColumns(state: DataTableState, columnOptions: unknown[]) {
  return useMemo(() => state?.columns ?? columnOptions, [columnOptions, state]);
}

// Extracted: memoize final column visibility
function useFinalColumnVisibility(
  state: DataTableState,
  table?: Table<Record<string, unknown>>
) {
  return useMemo(() => {
    if (!table) {
      return {} as VisibilityState;
    }
    return (state?.columnVisibility ??
      table.store.state.columnVisibility) as VisibilityState;
  }, [state?.columnVisibility, table]);
}

// Extracted: stable setter for column visibility
function useFinalSetColumnVisibility(
  propSetter: ((value: VisibilityState) => void) | undefined,
  dataTableSetter: ((value: VisibilityState) => void) | undefined
) {
  return useCallback(
    (value: VisibilityState) => {
      try {
        if (propSetter) {
          propSetter(value);
          return;
        }
        if (dataTableSetter) {
          dataTableSetter(value);
        }
      } catch {
        // ignore
      }
    },
    [propSetter, dataTableSetter]
  );
}

const EMPTY_DATA: never[] = [];
const EMPTY_COLUMN_TYPE_MAPPING: Record<string, never> = {};

/**
 * The create button. A host's label (`createLabel`) keeps it readable among
 * icon actions; a compact toolbar still folds it to its icon.
 */
function ToolbarCreateButton({
  actionsAsIcons,
  compact,
  defaultLabel,
  hostLabel,
  onClick,
}: {
  actionsAsIcons: boolean;
  compact: boolean;
  defaultLabel: string;
  hostLabel: string | undefined;
  onClick: () => void;
}) {
  const named = hostLabel?.trim();
  const label = named || defaultLabel;
  if (compact || (actionsAsIcons && !named)) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label={label}
              className="h-8 w-8"
              onClick={onClick}
              size="icon-sm"
              variant="default"
            >
              <PlusIcon className="size-4" />
            </Button>
          }
        />
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Button
      className="h-8 font-normal text-xs leading-4"
      onClick={onClick}
      size="sm"
      variant="default"
    >
      <PlusIcon className="mr-2 size-4" />
      <span>{label}</span>
    </Button>
  );
}


function createPageShareHandler(
  nativeMobile: boolean,
  t: ReturnType<typeof useTranslations>["t"]
) {
  return async () => {
    try {
      const result = await sharePageUrl(window.location.href, nativeMobile);
      if (result === "copied") {
        toast.success(t("url_state.link_copied"));
      }
    } catch {
      toast.error(t("actions.shareError"));
    }
  };
}

/** Search, application actions (wide screens), settings and create, on the right. */
/** Phones keep "Reset view" in the settings sheet: the toolbar has no room. */
function isViewResetInToolbar(
  placement: "menu" | "toolbar" | undefined,
  isMobile: boolean
): boolean {
  return placement === "toolbar" && !isMobile;
}

/** "Reset view" as a toolbar icon (`viewResetPlacement: "toolbar"`). */
function ToolbarViewResetButton({
  disabled,
  label,
  onReset,
  visible,
}: {
  disabled: boolean;
  label: string;
  onReset: () => unknown;
  visible: boolean;
}) {
  if (!visible) {
    return null;
  }
  return (
    <TableTooltip label={label}>
      <Button
        aria-label={label}
        className="h-8 w-8"
        data-view-reset
        disabled={disabled}
        onClick={() => {
          onReset();
        }}
        size="icon-sm"
        type="button"
        variant="outline"
      >
        <RotateCcw className="size-4" />
      </Button>
    </TableTooltip>
  );
}

function ToolbarEnd({
  applicationActions,
  createButton,
  dataMenu,
  facetsToggle,
  filterControls,
  isMobile,
  newFolderButton,
  renderToolbarAction,
  search,
  settingsMenu,
  viewResetButton,
}: {
  /** The toolbar's date period. */
  filterControls?: ReactNode;
  /** Shows and hides the facet panel (a sheet on phones). */
  facetsToggle?: ReactNode;
  /** "New folder" outside the File tree. */
  newFolderButton?: ReactNode;
  applicationActions: {
    beforeCreate: ToolbarAction[];
    betweenCreateAndExport: ToolbarAction[];
    afterExport: ToolbarAction[];
  };
  createButton: ReactNode;
  isMobile: boolean;
  renderToolbarAction: (action: ToolbarAction) => ReactNode;
  dataMenu: ReactNode;
  search: {
    enabled: boolean;
    hidden?: boolean;
    debounceMs?: number;
    placeholder: string;
    resetVersion: number;
    tableId: string;
  };
  settingsMenu: ReactNode;
  /** "Reset view" beside the settings button (`viewResetPlacement: "toolbar"`). */
  viewResetButton?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "ml-auto flex shrink-0 items-center gap-2",
        isMobile && "flex-1 flex-wrap justify-end [&>button]:size-11"
      )}
    >
      {search.enabled && !search.hidden ? (
        <SearchBar
          alwaysExpanded={!isMobile}
          debounceMs={search.debounceMs}
          key={search.resetVersion}
          placeholder={search.placeholder}
          tableId={search.tableId}
        />
      ) : null}
      {isMobile
        ? null
        : [
            ...applicationActions.beforeCreate,
            ...applicationActions.betweenCreateAndExport,
            ...applicationActions.afterExport,
          ].map(renderToolbarAction)}
      {filterControls}
      {facetsToggle}
      {viewResetButton}
      {settingsMenu}
      {dataMenu}
      {newFolderButton}
      {createButton}
    </div>
  );
}

type TableDataDestination = DataDestination<ReactNode>;

/** The built-in "copy the link to this view" entry. */
function renderShareLinkItem(
  enabled: boolean,
  onShare: () => Promise<void>,
  label: string
) {
  if (!enabled) {
    return null;
  }
  return (
    <StackMenuItem
      icon={<Link2 className="size-4" />}
      onClick={() => {
        onShare().catch(() => {
          /* share errors are reported by the handler */
        });
      }}
    >
      {label}
    </StackMenuItem>
  );
}

/** Scheduling for Connect destinations that declare it. */
interface DestinationScheduling {
  enabled: boolean;
  label: (destination: TableDataDestination) => string;
  panel: (destination: TableDataDestination) => ReactNode;
}

/** Connector screens for Connect destinations that declare `connector`. */
interface DestinationConnectors {
  enabled: boolean;
  /** `table.sync`: offer pull and two-way. */
  syncEnabled: boolean;
  panel: (
    destination: TableDataDestination,
    direction?: SyncDirection
  ) => ReactNode;
}

const connectorScreen = (destination: TableDataDestination) =>
  `connector:${destination.id}`;

/** The connector screen opened from Data › Import, with the direction preset to pull. */
const connectorPullScreen = (destination: { id: string }) =>
  `connector-pull:${destination.id}`;

/** Connect destinations Data › Import lists as sources ("From Notion"). */
const connectorImportSources = (
  destinations: readonly TableDataDestination[],
  connectors: Pick<DestinationConnectors, "enabled" | "syncEnabled">
) =>
  destinations.filter(
    (destination) =>
      hasConnector(destination, connectors.enabled) &&
      destination.connector !== undefined &&
      isConnectorImportSource(destination.connector, connectors.syncEnabled)
  );

const scheduleScreen = (destination: TableDataDestination) =>
  `schedule:${destination.id}`;

/** A Connect row: clicking runs it now; the clock opens its schedule. */
function renderConnectItem(
  destination: TableDataDestination,
  item: (destination: TableDataDestination) => ReactNode,
  scheduling: DestinationScheduling
) {
  if (!isSchedulable(destination, scheduling.enabled)) {
    return item(destination);
  }
  return (
    <div className="flex min-w-0 items-center gap-1" key={destination.id}>
      <div className="min-w-0 flex-1">{item(destination)}</div>
      <DestinationScheduleButton
        label={scheduling.label(destination)}
        screen={scheduleScreen(destination)}
      />
    </div>
  );
}

/** Connect and Share screens: the host destinations, after the share link. */
function destinationScreens({
  destinations,
  isShareEnabled,
  onDestination,
  onShare,
  pendingDestination,
  scheduling,
  connectors,
  t,
}: {
  destinations: Record<"connect" | "share", TableDataDestination[]>;
  isShareEnabled: boolean;
  onDestination: (destination: TableDataDestination) => Promise<void>;
  onShare: () => Promise<void>;
  pendingDestination?: string;
  scheduling: DestinationScheduling;
  connectors: DestinationConnectors;
  t: ReturnType<typeof useTranslations>["t"];
}) {
  const item = (destination: TableDataDestination) =>
    renderDestinationItem(
      destination,
      pendingDestination,
      onDestination,
      hasConnector(destination, connectors.enabled)
        ? connectorScreen(destination)
        : undefined
    );
  const screens: { name: string; title: string; content: ReactNode }[] = [];
  if (destinations.connect.length > 0) {
    screens.push({
      name: "connect",
      title: t("destinations.connect"),
      content: (
        <StackMenuContent>
          {destinations.connect.map((destination) =>
            renderConnectItem(destination, item, scheduling)
          )}
        </StackMenuContent>
      ),
    });
    for (const destination of destinations.connect) {
      if (hasConnector(destination, connectors.enabled)) {
        screens.push({
          name: connectorScreen(destination),
          title: destination.label,
          content: connectors.panel(destination),
        });
      }
      if (connectorImportSources([destination], connectors).length > 0) {
        screens.push({
          name: connectorPullScreen(destination),
          title: destination.label,
          content: connectors.panel(destination, "pull"),
        });
      }
      if (isSchedulable(destination, scheduling.enabled)) {
        screens.push({
          name: scheduleScreen(destination),
          title: scheduling.label(destination),
          content: scheduling.panel(destination),
        });
      }
    }
  }
  if (destinations.share.length > 0) {
    screens.push({
      name: "share",
      title: t("url_state.share"),
      content: (
        <StackMenuContent>
          {renderShareLinkItem(isShareEnabled, onShare, t("destinations.copyLink"))}
          {destinations.share.map(item)}
        </StackMenuContent>
      ),
    });
  }
  return screens;
}

/**
 * A host destination; one runs at a time and shows its progress. A connector
 * opens its screen instead of running.
 */
function renderDestinationItem(
  destination: TableDataDestination,
  pendingDestination: string | undefined,
  onDestination: (destination: TableDataDestination) => Promise<void>,
  screen?: string
) {
  if (screen) {
    return (
      <StackMenuItem
        data-connector-trigger
        icon={destination.icon ?? <Send className="size-4" />}
        key={destination.id}
        navigateTitle={destination.label}
        navigateTo={screen}
      >
        {destination.label}
      </StackMenuItem>
    );
  }
  const running = pendingDestination === destination.id;
  return (
    <StackMenuItem
      aria-busy={running}
      disabled={Boolean(pendingDestination)}
      icon={
        running ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          (destination.icon ?? <Send className="size-4" />)
        )
      }
      key={destination.id}
      onClick={() => {
        onDestination(destination).catch(() => {
          /* failures are reported by the runner */
        });
      }}
    >
      {destination.label}
    </StackMenuItem>
  );
}

/** Export, share and, on touch layouts, application actions as settings entries. */
function renderMenuDataActions({
  t,
  isMobile,
  toolbarActions,
  toolbarActionContext,
  pendingToolbarActionIds,
  onToolbarAction,
  isExportEnabled,
  isExporting,
  exportLabel,
  exportScreen,
  importLabel,
  onShare,
  isShareEnabled,
  destinations,
  pendingDestination,
}: {
  /** Label of the Import entry, when the table can import. */
  importLabel?: string;
  isShareEnabled: boolean;
  destinations: Record<"connect" | "share", TableDataDestination[]>;
  pendingDestination?: string;
  t: ReturnType<typeof useTranslations>["t"];
  isMobile: boolean;
  toolbarActions: ToolbarAction[];
  toolbarActionContext: Parameters<typeof resolveToolbarActionState>[0]["context"];
  pendingToolbarActionIds: Parameters<
    typeof resolveToolbarActionState
  >[0]["pendingActionIds"];
  onToolbarAction: (action: ToolbarAction) => Promise<void>;
  isExportEnabled: boolean;
  isExporting: boolean;
  exportLabel: string;
  /** The export options screen the Export entry opens. */
  exportScreen: string;
  onShare: () => Promise<void>;
}) {
  const applicationActions = isMobile
    ? toolbarActions.flatMap((action) => {
        const state = resolveToolbarActionState({
          action,
          context: toolbarActionContext,
          pendingActionIds: pendingToolbarActionIds,
        });
        if (!shouldRenderToolbarAction({ actionsAsIcons: false, state })) {
          return [];
        }
        return [
          <StackMenuItem
            disabled={state.disabled || state.loading}
            icon={
              state.loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                action.icon
              )
            }
            key={action.id}
            onClick={() => {
              onToolbarAction(action).catch(() => {
                /* ignore custom action errors */
              });
            }}
          >
            {action.label}
          </StackMenuItem>,
        ];
      })
    : [];
  return (
    <>
      {applicationActions}
      {isExportEnabled ? (
        <StackMenuItem
          aria-busy={isExporting}
          icon={
            isExporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )
          }
          navigateTitle={exportLabel}
          navigateTo={exportScreen}
        >
          {exportLabel}
        </StackMenuItem>
      ) : null}
      {importLabel ? (
        <StackMenuItem
          data-import-trigger
          icon={<Upload className="size-4" />}
          navigateTitle={importLabel}
          navigateTo="import"
        >
          {importLabel}
        </StackMenuItem>
      ) : null}
      {destinations.connect.length > 0 ? (
        <StackMenuItem
          aria-busy={Boolean(pendingDestination)}
          icon={<Plug className="size-4" />}
          navigateTitle={t("destinations.connect")}
          navigateTo="connect"
        >
          {t("destinations.connect")}
        </StackMenuItem>
      ) : null}
      {destinations.share.length > 0 ? (
        <StackMenuItem
          icon={<Share2 className="size-4" />}
          navigateTitle={t("url_state.share")}
          navigateTo="share"
        >
          {t("url_state.share")}
        </StackMenuItem>
      ) : (
        renderShareLinkItem(isShareEnabled, onShare, t("url_state.share"))
      )}
    </>
  );
}

/** The toolbar's filter menu, offered when advanced filters have columns. */
function useToolbarFilterMenu({
  enabled,
  ...options
}: Parameters<typeof useFilterMenu>[0] & { enabled: boolean[] }) {
  const filterMenu = useFilterMenu(options);
  const isFilterMenuEnabled =
    enabled.every(Boolean) && filterMenu.columns.length > 0;
  useFilterMenuMounted(options.tableId, isFilterMenuEnabled);
  return { filterMenu, isFilterMenuEnabled };
}

/**
 * The toolbar's date period (`table.toolbarDateFilter`). Filters are added
 * from the view settings' Filter screen and show as chips under the toolbar.
 */
function ToolbarFilterControls({
  advanced,
  compact,
  config,
  menu,
  tableId,
  tableType,
}: {
  advanced: boolean;
  compact: boolean;
  config: ReturnType<typeof useTableConfig>["config"];
  menu: FilterMenu;
  tableId: string;
  tableType: string;
}) {
  const id = config.table.toolbarDateFilter;
  const column = id
    ? config.columns.definitions.find((item) => item.id === id)
    : undefined;
  const dated =
    advanced &&
    column?.type === "date" &&
    column.enableFiltering !== false;
  if (!(dated && column)) {
    return null;
  }
  return (
    <FilterBarDate
      column={{ id: column.id, header: column.header ?? column.id, type: "date" }}
      compact={compact}
      menu={menu}
      tableId={tableId}
      tableType={tableType}
      variant="toolbar"
    />
  );
}

/**
 * The row under the toolbar: the filters' chips, and the display mode switch
 * at its end when the table offers several modes (not in the compact toolbar,
 * whose view menu lists them, nor with `displayModeSwitch: false`).
 */
function ToolbarFilterRow({
  chips,
  compact,
  configuredModes,
  defaultDisplayMode,
  enabled,
  modes: shownModes,
  tableId,
}: {
  chips: ReactNode;
  /** The config's modes, when the view manager gives none. */
  configuredModes: TableDisplayMode[] | undefined;
  compact: boolean;
  defaultDisplayMode: TableDisplayMode | undefined;
  enabled: boolean;
  modes: TableDisplayMode[] | undefined;
  tableId: string;
}) {
  const modes = shownModes ?? configuredModes ?? [];
  if (compact || !enabled || resolveDisplayModes(modes).length <= 1) {
    return chips;
  }
  return (
    <div
      className="flex min-w-0 flex-wrap items-start gap-2"
      data-toolbar-filter-row=""
    >
      <div className="min-w-0 flex-1">{chips}</div>
      <div className="ms-auto">
        <TableDisplayModeSegments
          defaultDisplayMode={defaultDisplayMode}
          displayModes={modes}
          tableId={tableId}
        />
      </div>
    </div>
  );
}

/**
 * `canCreateRows`: the table saves rows itself (Import uses it), as in Vue.
 * `isCreateEnabled`: the create button shows, also for the host's own flow.
 */
const createAvailability = (
  allowCreate: boolean | undefined,
  create: unknown,
  onCreate: unknown
) => {
  const allowed = allowCreate !== false;
  const canCreateRows = allowed && typeof create === "function";
  return {
    canCreateRows,
    isCreateEnabled: canCreateRows || (allowed && typeof onCreate === "function"),
  };
};

export function DataTableAdvancedToolbar<TData>({
  viewManagerProps,
  quickFiltersVisible,
  modeSettings: _modeSettings,
  cardSettings,
  className: _className,
  hideGlobalFilter: _hideGlobalFilter,
  hideMenu: _hideMenu,
  hideViewOptions: _hideViewOptions,
  menuButtonProps: _menuButtonProps,
  table,
  viewOptions: _viewOptions,
  enableAdvancedFilters = true,
  data = EMPTY_DATA,
  columnTypeMapping = EMPTY_COLUMN_TYPE_MAPPING,
  onCreate,
  onExport,
  toolbarActions,
  toolbarActionsPlacement = "between-create-export",
  searchDebounceMs = 300,
  ...props
}: DataTableAdvancedToolbarProps<TData>) {
  // Ensure tableId is available
  const tableId = props.tableId ?? "default";
  const tableType = props.tableType ?? tableId;
  const formType = props.formType ?? tableType;
  const filterResetVersion = useAtomValue(filterResetVersionAtom(tableId));

  // Setup configuration and state
  const { t, state, tableConfig } = useToolbarSetup(tableId, tableType);
  const toolbarLocale = useLocale();
  const [isExporting, setIsExporting] = useState(false);
  const [pendingToolbarActionIds, setPendingToolbarActionIds] = useState<
    Set<string>
  >(() => new Set());
  const pendingToolbarActionIdsRef = useRef<Set<string>>(new Set());
  const getTableActions = useProviderTableActions();
  const tableActions = useMemo(
    () => getTableActions?.(tableType),
    [getTableActions, tableType]
  );
  const selectedRows = useAtomValue(selectedRowsAtom(tableId)) as Row<
    Record<string, unknown>
  >[];
  const defaultViewConfig = tableViewDefaults(tableConfig).config;
  const {
    applyViewConfig,
    getCurrentViewConfig,
    advancedFiltersParam,
    displayModeParam,
    filtersParam,
    globalSearchParam,
    orderParam,
    pageSizeParam,
    resetFilters,
    sortParam,
    viewParam,
    visibilityParam,
  } = useTableUrlState({
    defaultDensity: tableConfig.table.density,
    defaultGantt: defaultViewConfig.gantt,
    defaultDisplayMode: tableConfig.table.defaultDisplayMode,
    defaultPageSize: defaultViewConfig.pageSize,
    tableId,
  });

  // Advanced filters setup - create column options and configs
  const columnOptions = useMemo(
    () =>
      createColumnOptions(
        tableConfig as unknown as Record<string, unknown>,
        columnTypeMapping,
        t
      ),
    [tableConfig, columnTypeMapping, t]
  );

  const { advancedColumnsConfig, advancedFiltersResult } =
    useAdvancedFiltersSetup(
      tableType,
      tableId,
      data,
      columnOptions,
      columnTypeMapping
    );
  // The file tree's parent column filters with a folder picker.
  const filterColumnsConfig = useFolderFilterConfig({
    advancedFilters: advancedFiltersParam,
    columnsConfig: advancedColumnsConfig,
    tableId,
    tableType,
  });

  // Get final columns and visibility
  const finalColumns = useFinalColumns(state, columnOptions);
  const finalColumnVisibility = useFinalColumnVisibility(state, table);

  // QueryClient for invalidating queries
  const queryClient = useQueryClient();
  const instanceId = useTableInstanceId();

  // Use data table hook to get all table state
  const {
    setColumnFilters,
    setColumnVisibility: dataTableSetColumnVisibility,
    setGrouping,
    setSorting,
    state: dataTableState,
  } = useDataTable({
    tableId,
    tableType,
  });

  // Create a table instance to use with the TableMenu
  const _tableInstance = useTableInstance({
    columns: [], // Empty columns since we only need the table structure for the menu
    data: [],
    publishSelection: false,
    tableId,
  });

  // Use props if provided (for backwards compatibility) or values from useDataTable
  const finalColumnFilters = props.columnFilters || state?.columnFilters || [];
  const finalGrouping = props.grouping || state?.grouping || [];
  const finalSetColumnFilters = props.setColumnFilters || setColumnFilters;

  // Specific handler for column visibility with debugging
  const finalSetColumnVisibility = useFinalSetColumnVisibility(
    props.setColumnVisibility,
    dataTableSetColumnVisibility
  );

  const finalSetGrouping = props.setGrouping || setGrouping;
  const finalSetSorting = props.setSorting || setSorting;
  const finalSorting =
    props.sorting || dataTableState?.sorting || state?.sorting || [];

  // Get the setter for the form state atom
  const setFormState = useSetAtom(catalogueFormAtom);

  // Get table configuration from hook
  const _tableConfig = tableConfig;

  // Count active filters
  const _activeFiltersCount = finalColumnFilters.length;

  // Helper function to convert column to TableMenu format
  const getColumnIdAndLabel = (raw: Record<string, unknown>) => {
    const id =
      (raw.id as string) ||
      (raw.accessorKey as string) ||
      (typeof raw.header === "string" ? (raw.header as string) : "") ||
      "";
    const label =
      (raw.label as string) ||
      (typeof raw.header === "string" ? (raw.header as string) : "") ||
      id ||
      "Column";
    return { id, label };
  };

  const getBooleanFlag = (
    raw: Record<string, unknown>,
    key: "canFilter" | "canGroup" | "canHide" | "canSort",
    defaultValue: boolean
  ) => {
    // Special handling for sorting capability
    if (key === "canSort") {
      const id = (raw.id as string) || "";
      const meta = (raw.meta || {}) as Record<string, unknown>;
      const isSelectionColumn =
        id === "select" ||
        (meta.isSelectionColumn as boolean | undefined) === true;
      const isActionsColumn =
        id === "actions" ||
        (meta.isActionsColumn as boolean | undefined) === true;

      // Never allow sorting on selection or actions columns
      if (isSelectionColumn || isActionsColumn) {
        return false;
      }

      // Prefer explicit flags if present
      const explicitCanSort = raw.canSort as boolean | undefined;
      if (explicitCanSort !== undefined) {
        return explicitCanSort;
      }

      const enableSorting = raw.enableSorting as boolean | undefined;
      if (enableSorting !== undefined) {
        return enableSorting;
      }

      return defaultValue;
    }
    if (key === "canHide") {
      return (raw.canHide as boolean | undefined) !== false;
    }
    const value = raw[key] as boolean | undefined;
    return value === undefined ? defaultValue : value;
  };

  const getSelectionColumnLabel = () => {
    const translated = t("menu.selection_column");
    return translated === "menu.selection_column" ? "Selection" : translated;
  };

  const convertColumnForTableMenu = (col: unknown) => {
    const raw = (col || {}) as Record<string, unknown>;
    const { id, label } = getColumnIdAndLabel(raw);

    const canFilter = getBooleanFlag(raw, "canFilter", true);
    const canGroup = getBooleanFlag(raw, "canGroup", true);
    const canHide = getBooleanFlag(raw, "canHide", true);
    const canSort = getBooleanFlag(raw, "canSort", true);
    const resolvedLabel = id === "select" ? getSelectionColumnLabel() : label;

    return {
      canFilter,
      canGroup,
      canHide,
      canSort,
      id,
      label: resolvedLabel,
    };
  };

  // Convert finalColumns to the format expected by TableMenu
  const tableMenuColumns = Array.isArray(finalColumns)
    ? finalColumns.map(convertColumnForTableMenu)
    : [];

  const normalizedColumnOrder = useMemo(() => {
    return Array.isArray(orderParam) && orderParam.length > 0
      ? (orderParam as string[])
      : tableConfig.columns.order || [];
  }, [orderParam, tableConfig.columns.order]);

  const normalizedVisibility = useMemo(() => {
    const visibilityFromUrl =
      visibilityParam && typeof visibilityParam === "object"
        ? (visibilityParam as Record<string, boolean>)
        : {};

    if (Object.keys(visibilityFromUrl).length > 0) {
      return visibilityFromUrl;
    }

    return (
      (state?.columnVisibility as Record<string, boolean> | undefined) || {}
    );
  }, [visibilityParam, state?.columnVisibility]);

  // The view's visible columns that may leave the table (`enableExport`): the
  // Export screen, Connect destinations and connector mappings.
  const csvExportColumns = useMemo(() => {
    return buildCsvExportColumns({
      columnDefinitions: tableConfig.columns.definitions
        .filter(isExportableColumn)
        .map((definition) => ({
          header: definition.header,
          id: definition.id,
        })),
      columnOrder: normalizedColumnOrder,
      defaultVisibleColumns: tableConfig.columns.visible || [],
      visibility: normalizedVisibility,
    });
  }, [
    tableConfig.columns.definitions,
    tableConfig.columns.visible,
    normalizedColumnOrder,
    normalizedVisibility,
  ]);

  const exportLabel = useMemo(() => {
    const translated = t("actions.export");
    return translated === "actions.export" ? "Export" : translated;
  }, [t]);
  const addItemLabel = useMemo(() => {
    const translated = t("add_an_item");
    return translated === "add_an_item" ? "Add item" : translated;
  }, [t]);
  const {
    compact: isMobile,
    root: toolbarRoot,
    mobile: nativeMobile,
  } = useToolbarLayout(tableId);
  const actionsAsIcons = tableConfig.table.actionsAsIcons === true && !isMobile;
  const { canCreateRows, isCreateEnabled } = createAvailability(
    tableConfig.table.allowCreate,
    tableActions?.create,
    onCreate
  );
  const isExportEnabled = tableConfig.table.export !== false;
  const isColumnFiltersEnabled =
    tableConfig.table.enableColumnFilters !== false;
  // Notion's filters: the settings' Filter screen, the rules' chips and a date period.
  const { filterMenu, isFilterMenuEnabled } = useToolbarFilterMenu({
    columnsConfig: filterColumnsConfig,
    enabled: [enableAdvancedFilters, isColumnFiltersEnabled],
    tableId,
    tableType,
  });
  const isSortingEnabled = tableConfig.table.enableSorting !== false;
  const isGroupingEnabled = tableConfig.table.enableGrouping !== false;
  const createFormType = tableConfig.form?.createFormType ?? formType;
  const handleOpenCreateForm = useCallback(() => {
    if (!isCreateEnabled) {
      return;
    }
    if (onCreate) {
      onCreate();
      return;
    }

    setFormState(
      openCreateForm(
        createFormType,
        tableId,
        (_data) => {
          queryClient.invalidateQueries({
            queryKey: ["tableData", tableId],
          });
        },
        tableType
      )
    );
  }, [
    createFormType,
    isCreateEnabled,
    onCreate,
    queryClient,
    setFormState,
    tableId,
    tableType,
  ]);

  const hasListAction = typeof tableActions?.list === "function";


  const [pendingDestination, setPendingDestination] = useState<string>();
  // Every record matching the view's query, for destinations that need rows.
  const loadMatchingRows = useCallback(async (options?: { maxRows?: number }) => {
    if (!hasListAction) {
      return data ?? [];
    }
    const filterContext = tableFilterContext(tableConfig.table, toolbarLocale);
    return await fetchAllFilteredRows({
      advancedFilters: toAdvancedFiltersParam(
        advancedFiltersParam,
        filterContext
      ),
      filters: toFiltersParam(filtersParam),
      filterContext,
      listAction: tableActions?.list as TableListAction,
      orderBy: toOrderByParam(sortParam),
      pageSize: toPageSize(pageSizeParam || "100"),
      search: globalSearchParam?.trim() || "",
      maxRows: options?.maxRows,
    });
  }, [
    tableConfig.table,
    toolbarLocale,
    advancedFiltersParam,
    data,
    filtersParam,
    globalSearchParam,
    hasListAction,
    pageSizeParam,
    sortParam,
    tableActions?.list,
  ]);
  // Toolbar actions read the live view when they run.
  const viewConfig = useCurrentViewConfig(tableId, tableConfig);
  const viewConfigRef = useRef(viewConfig);
  viewConfigRef.current = viewConfig;
  const getViewConfig = useCallback(() => viewConfigRef.current, []);
  const toolbarActionContext = useMemo<ToolbarActionContext>(
    () => ({
      actionsAsIcons,
      getViewConfig,
      hasListAction,
      isCreateEnabled,
      isExportEnabled,
      isExporting,
      isFooterCalculationsEnabled:
        tableConfig.table.enableCalculations === true,
      isMobile,
      selectedCount: selectedRows.length,
      selectedOriginalRows: selectedRows.map((row) => row.original),
      selectedRowIds: selectedRows.map((row) => row.id),
      selectedRows,
      tableActions,
      tableId,
      tableType,
    }),
    [
      actionsAsIcons,
      getViewConfig,
      hasListAction,
      isCreateEnabled,
      isExportEnabled,
      isExporting,
      isMobile,
      selectedRows,
      tableActions,
      tableId,
      tableType,
      tableConfig.table.enableCalculations,
    ]
  );

  const resolvedToolbarActions = useMemo(
    () =>
      resolveToolbarActions({
        context: toolbarActionContext,
        toolbarActions,
      }),
    [toolbarActionContext, toolbarActions]
  );

  const toolbarActionsByPlacement = useMemo(
    () =>
      partitionToolbarActions({
        actions: resolvedToolbarActions,
        placement: toolbarActionsPlacement,
      }),
    [resolvedToolbarActions, toolbarActionsPlacement]
  );

  const setToolbarActionPending = useCallback(
    (actionId: string, isPending: boolean): boolean => {
      if (isPending) {
        if (pendingToolbarActionIdsRef.current.has(actionId)) {
          return false;
        }

        const nextPendingIds = new Set(pendingToolbarActionIdsRef.current);
        nextPendingIds.add(actionId);
        pendingToolbarActionIdsRef.current = nextPendingIds;
        setPendingToolbarActionIds(nextPendingIds);
        return true;
      }

      if (!pendingToolbarActionIdsRef.current.has(actionId)) {
        return false;
      }

      const nextPendingIds = new Set(pendingToolbarActionIdsRef.current);
      nextPendingIds.delete(actionId);
      pendingToolbarActionIdsRef.current = nextPendingIds;
      setPendingToolbarActionIds(nextPendingIds);
      return true;
    },
    []
  );

  const handleToolbarActionClick = useCallback(
    async (action: ToolbarAction) => {
      const hasStarted = setToolbarActionPending(action.id, true);
      if (!hasStarted) {
        return;
      }

      try {
        await Promise.resolve(action.onClick(toolbarActionContext));
      } finally {
        setToolbarActionPending(action.id, false);
      }
    },
    [setToolbarActionPending, toolbarActionContext]
  );

  const renderToolbarAction = useCallback(
    (action: ToolbarAction) => {
      const resolvedState = resolveToolbarActionState({
        action,
        context: toolbarActionContext,
        pendingActionIds: pendingToolbarActionIds,
      });

      if (
        !shouldRenderToolbarAction({
          actionsAsIcons,
          state: resolvedState,
        })
      ) {
        return null;
      }

      const iconContent = resolvedState.loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        action.icon
      );

      if (actionsAsIcons) {
        const iconOnlyFallback = action.label.charAt(0).toUpperCase();

        return (
          <Tooltip key={action.id}>
            <TooltipTrigger
              render={
                <Button
                  aria-label={action.label}
                  className="h-8 w-8"
                  disabled={resolvedState.disabled || resolvedState.loading}
                  onClick={() => {
                    handleToolbarActionClick(action).catch(() => {
                      /* ignore custom action errors */
                    });
                  }}
                  size="icon-sm"
                  type="button"
                  variant={resolvedState.variant}
                >
                  {iconContent || (
                    <span className="font-medium text-xs">
                      {iconOnlyFallback}
                    </span>
                  )}
                </Button>
              }
            />
            <TooltipContent>{resolvedState.tooltip}</TooltipContent>
          </Tooltip>
        );
      }

      return (
        <TableTooltip key={action.id} label={action.tooltip ?? action.label}>
          <Button
            className="h-8 gap-2 px-3 font-normal text-xs leading-4"
            disabled={resolvedState.disabled || resolvedState.loading}
            onClick={() => {
              handleToolbarActionClick(action).catch(() => {
                /* ignore custom action errors */
              });
            }}
            size="sm"
            type="button"
            variant={resolvedState.variant}
          >
            {iconContent}
            <span>{action.label}</span>
          </Button>
        </TableTooltip>
      );
    },
    [
      actionsAsIcons,
      handleToolbarActionClick,
      pendingToolbarActionIds,
      toolbarActionContext,
    ]
  );

  // What a destination receives: the view, its query, columns and selection.
  const destinationContext = useCallback(
    (): DataDestinationContext => ({
      tableId,
      tableType,
      viewId: viewParam ?? null,
      query: dataDestinationQuery({
        search: globalSearchParam,
        filters: toFiltersParam(filtersParam),
        advancedFilters: advancedFiltersParam,
        sorting: sortParam as { id: string; desc?: boolean }[],
      }),
      columns: csvExportColumns.map((column) => ({
        id: column.id,
        header: column.label,
      })),
      selectedRowIds: toolbarActionContext.selectedRowIds,
      url: window.location.href,
      loadRows: loadMatchingRows,
    }),
    [
      advancedFiltersParam,
      csvExportColumns,
      filtersParam,
      globalSearchParam,
      loadMatchingRows,
      sortParam,
      tableId,
      tableType,
      toolbarActionContext.selectedRowIds,
      viewParam,
    ]
  );
  const runDestination = useCallback(
    async (destination: TableDataDestination) => {
      if (pendingDestination) {
        return;
      }
      setPendingDestination(destination.id);
      const result = await runDataDestination(
        destination,
        destinationContext()
      );
      setPendingDestination(undefined);
      if (result.ok) {
        toast.success(result.message ?? t("destinations.done"));
      } else {
        toast.error(result.error);
      }
    },
    [destinationContext, pendingDestination, t]
  );
  const { locale } = useTranslations();
  const tableTitle = tableConfig.translations?.keys?.title ?? tableType;
  const exportColumnsFor = useCallback(
    (ids?: string[]): ExportColumn[] => {
      const byId = new Map(
        tableConfig.columns.definitions.map((column) => [column.id, column])
      );
      const pick = ids ?? tableConfig.columns.definitions.map((c) => c.id);
      return pick.flatMap((columnId) => {
        const column = byId.get(columnId);
        if (!column || columnId === "select" || columnId === "actions") {
          return [];
        }
        return [
          {
            id: column.id,
            header: column.header,
            type: column.type,
            typeKey: column.typeKey,
            options: (column as { options?: unknown }).options,
            numberFormat: column.numberFormat,
            spreadsheetNumberFormat: column.spreadsheetNumberFormat,
            enableRawExport: column.enableRawExport,
            dateDisplayPreset: column.dateDisplayPreset,
            dateFormat: column.dateFormat,
            timeZone: column.timeZone,
            hour12: column.hour12,
            value: column.accessorFn as ExportColumn["value"],
          },
        ];
      });
    },
    [tableConfig.columns.definitions]
  );
  // The Export screen's columns: the exportable ones in display order.
  const exportChoices = useMemo((): ExportColumnChoice[] => {
    const visible = new Set(csvExportColumns.map((column) => column.id));
    const definitions = tableConfig.columns.definitions.filter(isExportableColumn);
    const rawExcluded = new Set(
      definitions.filter((column) => column.enableRawExport === false).map((column) => column.id)
    );
    return buildCsvExportColumns({
      columnDefinitions: definitions.map(({ header, id }) => ({ header, id })),
      columnOrder: normalizedColumnOrder,
    }).map((column) => ({
      id: column.id,
      header: column.label,
      visible: visible.has(column.id),
      enableRawExport: !rawExcluded.has(column.id),
    }));
  }, [csvExportColumns, normalizedColumnOrder, tableConfig.columns.definitions]);
  // Built-in English or French labels, which `exportScreen.<key>` overrides.
  const exportT = useMemo(
    () =>
      exportLabels(locale, (key, fallback) => {
        const translated = t(`exportScreen.${key}`);
        return translated === `exportScreen.${key}` ? fallback : translated;
      }),
    [locale, t]
  );
  // The active saved view names the file, as in Vue.
  const viewsKey = tableViewsQueryKey(tableId, tableType, instanceId);
  const readSavedViews = () => queryClient.getQueryData<TableView[]>(viewsKey);
  const savedViews = useSyncExternalStore(
    useCallback(
      (notify: () => void) => queryClient.getQueryCache().subscribe(notify),
      [queryClient]
    ),
    readSavedViews,
    readSavedViews
  );
  const activeView = savedViews?.find((view) => view.id === viewParam);
  const activeViewName = activeView?.name;
  // The view's columns for connector mappings: visible ones in display order,
  // then the others, never `enableExport: false` ones.
  const connectorColumns = useMemo((): ConnectorViewColumn[] => {
    const visible = new Set(csvExportColumns.map((column) => column.id));
    const ordered = [
      ...visible,
      ...tableConfig.columns.definitions
        .filter(isExportableColumn)
        .map((column) => column.id)
        .filter((id) => !visible.has(id)),
    ];
    const definitions = new Map(
      tableConfig.columns.definitions.map((column) => [column.id, column])
    );
    return exportColumnsFor(ordered).map((column) => {
      // Static options let the target check spot options the target lacks.
      const options = connectorColumnOptions(
        (definitions.get(column.id) as { options?: unknown } | undefined)
          ?.options
      );
      return {
        id: column.id,
        header: String(column.header),
        ...(column.type ? { type: String(column.type) } : {}),
        ...(options ? { options } : {}),
        // Previews and conflicts show values in the column's format.
        ...(column.typeKey ? { typeKey: column.typeKey } : {}),
      ...connectorColumnFormats(column),
        visible: visible.has(column.id),
      };
    });
  }, [csvExportColumns, exportColumnsFor, tableConfig.columns.definitions]);
  // Server first through `actions.exportFile`; otherwise CSV or print here.
  const handleExport = useCallback(
    async (settings: ExportSettings) => {
      if (isExporting) {
        return;
      }
      setIsExporting(true);
      try {
        await runExport({
          settings,
          viewId: viewParam ?? null,
          query: dataDestinationQuery({
            search: globalSearchParam,
            filters: toFiltersParam(filtersParam),
            advancedFilters: advancedFiltersParam,
            sorting: sortParam as { id: string; desc?: boolean }[],
          }),
          allColumns: exportColumnsFor(
            tableConfig.columns.definitions
              .filter(isExportableColumn)
              .map((column) => column.id)
          ),
          visibleColumns: exportColumnsFor(
            exportChoices
              .filter((column) => column.visible)
              .map((column) => column.id)
          ),
          selectedRowIds: toolbarActionContext.selectedRowIds,
          selectedRows: toolbarActionContext.selectedOriginalRows,
          loadRows: loadMatchingRows,
          maxRows: tableConfig.table.exportMaxRows,
          locale,
          labels: exportT,
          csvSeparator: tableConfig.table.exportCsvSeparator,
          title: tableTitle,
          exportFile: tableActions?.exportFile,
          writeExcel: tableConfig.table.excelWriter,
          onRows: onExport,
          download: downloadExportFile,
          print: printExportPage,
        });
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Failed to export rows."
        );
      } finally {
        setIsExporting(false);
      }
    },
    [
      advancedFiltersParam,
      exportChoices,
      exportColumnsFor,
      exportT,
      filtersParam,
      globalSearchParam,
      isExporting,
      loadMatchingRows,
      locale,
      onExport,
      sortParam,
      tableActions?.exportFile,
      tableConfig.columns.definitions,
      tableConfig.table.excelWriter,
      tableConfig.table.exportCsvSeparator,
      tableConfig.table.exportMaxRows,
      tableTitle,
      toolbarActionContext.selectedOriginalRows,
      toolbarActionContext.selectedRowIds,
      viewParam,
    ]
  );
  const shareLink = createPageShareHandler(nativeMobile, t);
  // Host translations override the built-in English and French schedule labels.
  const scheduleTranslate = (key: string, fallback: string) => {
    const translated = t(`schedule.${key}`);
    return translated === `schedule.${key}` ? fallback : translated;
  };
  // Host translations override the built-in English and French connector labels.
  const connectorTranslate = (key: string, fallback: string) => {
    const translated = t(`connector.${key}`);
    return translated === `connector.${key}` ? fallback : translated;
  };
  const destinationGroups = groupDataDestinations(
    tableActions?.destinations,
    toolbarActionContext.selectedRowIds.length
  );
  const connectorSettings = {
    enabled: tableConfig.table.connectors !== false,
    syncEnabled: tableConfig.table.sync !== false,
  };
  const connectorT = connectorLabels(locale, connectorTranslate);
  const reloadTable = () => {
    queryClient
      .invalidateQueries({ queryKey: ["tableData", tableId] })
      .catch(() => undefined);
  };
  // "Every day at 09:00 · Keep in sync": the direction the saved settings run.
  const scheduleSuffix = (destination: TableDataDestination) => {
    const connector = destination.connector;
    if (!(connector && hasConnector(destination, connectorSettings.enabled))) {
      return;
    }
    return async () =>
      connectorScheduleSuffix(
        (await connector.load?.(destinationContext())) ?? null,
        { connector, t: connectorT, syncEnabled: connectorSettings.syncEnabled }
      );
  };
  const importEntry = importScreen({
    table: tableConfig.table,
    actions: tableActions,
    canCreate: canCreateRows,
    columns: tableConfig.columns.definitions,
    locale,
    t,
    context: destinationContext,
    rows: data,
    tableOptions: table?.options,
    onImported: reloadTable,
    connectorSources: connectorImportSources(
      destinationGroups.connect,
      connectorSettings
    ).map((destination) => ({
      id: destination.id,
      label: connectorT("importFrom", { name: destination.label }),
      description: connectorT("importFromHint"),
      screen: connectorPullScreen(destination),
      title: destination.label,
    })),
  });
  const menuDataActions = renderMenuDataActions({
    t,
    isMobile,
    toolbarActions: [
      ...toolbarActionsByPlacement.beforeCreate,
      ...toolbarActionsByPlacement.betweenCreateAndExport,
      ...toolbarActionsByPlacement.afterExport,
    ],
    toolbarActionContext,
    pendingToolbarActionIds,
    onToolbarAction: handleToolbarActionClick,
    isExportEnabled,
    isExporting,
    exportLabel,
    exportScreen: "export",
    importLabel: importEntry.menuLabel,
    onShare: shareLink,
    isShareEnabled: tableConfig.table.share !== false,
    destinations: destinationGroups,
    pendingDestination,
  });
  const createButton = isCreateEnabled ? (
    <ToolbarCreateButton
      actionsAsIcons={actionsAsIcons}
      compact={isMobile}
      defaultLabel={addItemLabel}
      hostLabel={tableConfig.table.createLabel}
      onClick={handleOpenCreateForm}
    />
  ) : null;
  const settingsScreens = useMobileSettingsScreens({
    enabled: isMobile,
    defaultDensity: tableConfig.table.density,
    defaultDisplayMode: tableConfig.table.defaultDisplayMode,
    displayModes: viewManagerProps?.displayModes,
    tableId,
  });
  const dataScreens = [
        ...destinationScreens({
          destinations: destinationGroups,
          isShareEnabled: tableConfig.table.share !== false,
          onDestination: runDestination,
          onShare: shareLink,
          pendingDestination,
          connectors: {
            ...connectorSettings,
            panel: (destination, direction) =>
              destination.connector ? (
                <ConnectorPanel
                  columns={connectorColumns}
                  connector={destination.connector}
                  context={destinationContext}
                  direction={direction}
                  locale={locale}
                  name={destination.label}
                  onSynced={reloadTable}
                  selectedRows={
                    toolbarActionContext.selectedOriginalRows as Record<
                      string,
                      unknown
                    >[]
                  }
                  simple={tableConfig.table.simpleConnectors === true}
                  syncEnabled={connectorSettings.syncEnabled}
                  translate={connectorTranslate}
                />
              ) : null,
          },
          scheduling: {
            enabled: tableConfig.table.schedule !== false,
            label: (destination) =>
              scheduleLabel("scheduleFor", locale, scheduleTranslate, {
                name: destination.label,
              }),
            panel: (destination) =>
              destination.schedule ? (
                <SchedulePanel
                  context={destinationContext}
                  locale={locale}
                  onError={(message) => toast.error(message)}
                  onRunNow={() => runDestination(destination)}
                  onSaved={(message) => toast.success(message)}
                  running={pendingDestination === destination.id}
                  schedule={destination.schedule}
                  summarySuffix={scheduleSuffix(destination)}
                  translate={scheduleTranslate}
                />
              ) : null,
          },
          t,
        }),
        ...importEntry.screens,
        ...(isExportEnabled
          ? [
              {
                name: "export",
                title: exportLabel,
                content: (
                  <ExportPanel
                    busy={isExporting}
                    columns={exportChoices}
                    defaultFileName={defaultExportFileName(
                      tableTitle,
                      activeViewName
                    )}
                    formats={availableExportFormats(
                      tableConfig.table.exportFormats,
                      Boolean(
                        tableActions?.exportFile ||
                          tableConfig.table.excelWriter
                      )
                    )}
                    label={exportT}
                    onExport={handleExport}
                    selectedCount={toolbarActionContext.selectedRowIds.length}
                  />
                ),
              },
            ]
          : []),
      ];
  const viewDefaults = {
    config: defaultViewConfig,
    density: tableConfig.table.density,
    displayMode: tableConfig.table.defaultDisplayMode,
  };
  const defaultView = { ...defaultViewConfig, ...tableConfig.table.defaultView };
  const resolveView = (config: typeof defaultView = defaultView) =>
    resolveTableViewConfig(config, viewDefaults);
  const resetViewConfig = resolveView(activeView?.config);
  const viewResetInToolbar = isViewResetInToolbar(
    tableConfig.table.viewResetPlacement,
    isMobile
  );
  const isViewResetDisabled = areTableViewConfigsEqual(
    resolveView(getCurrentViewConfig()),
    resetViewConfig
  );
  const runViewReset = () =>
    applyViewConfig(resetViewConfig, {
      viewId: activeView?.id,
      history: "push",
    });
  // A render function keeps the menu's option conditions out of the toolbar body.
  const renderSettingsMenu = () => (
    <TableMenu
      viewReset={{
        disabled: isViewResetDisabled,
        inToolbar: viewResetInToolbar,
        run: runViewReset,
      }}
      defaultView={defaultView}
      advancedFiltersConfig={
        enableAdvancedFilters
          ? {
              filters: advancedFiltersResult.advancedFilters,
              actions: advancedFiltersResult.advancedActions,
              columnsConfig: filterColumnsConfig,
              onConvertToAdvanced:
                advancedFiltersResult.convertLegacyToAdvanced as (
                  columnId: string,
                  type: ColumnDataType
                ) => void,
            }
          : undefined
      }
      cardSettings={
        cardSettings?.[displayModeParam as keyof typeof cardSettings]
      }
      columns={tableMenuColumns}
      compact={isMobile}
      defaultDisplayMode={tableConfig.table.defaultDisplayMode}
      enableCalculations={
        tableConfig.table.enableCalculations === true &&
        // Some column's calculation can change: not every one is frozen.
        tableConfig.columns.definitions.some(
          (column) =>
            column.enableCalculation !== false &&
            !isCalculationLocked(column, tableConfig.table.lockCalculations)
        )
      }
      enableColumnFilters={isColumnFiltersEnabled}
      enableGrouping={isGroupingEnabled}
      enableSorting={isSortingEnabled}
      filterExtras={
        <div className="space-y-2 p-2">
          {isMobile ? (
            <TableFilterBar
              inMenu
              tableId={tableId}
              tableType={tableType}
              visible={
                quickFiltersVisible ??
                tableConfig.table.showFilterBar === true
              }
            />
          ) : null}
          {[
            tableConfig.table.showResetFilters,
            tableConfig.table.showClearFilters,
          ].includes(true) ? (
            <Button
              onClick={resetFilters}
              type="button"
              variant="ghost"
            >
              <FunnelX className="size-4" />
              {t("filters.clear")}
            </Button>
          ) : null}
        </div>
      }
      invalidateTable={async () => {
        await queryClient.invalidateQueries({
          queryKey: ["tableData", tableId],
        });
      }}
      modeSettings={
        isMobile ? undefined : (
          <div className="space-y-2 px-2 py-2">
            <TableDensityMenu
              defaultDensity={tableConfig.table.density}
              defaultDisplayMode={tableConfig.table.defaultDisplayMode}
              inline
              tableId={tableId}
            />
          </div>
        )
      }
      screens={settingsScreens}
      setColumnFilters={finalSetColumnFilters}
      setColumnVisibility={finalSetColumnVisibility}
      setGrouping={finalSetGrouping}
      setSorting={finalSetSorting}
      state={{
        columnFilters: finalColumnFilters as ColumnFiltersState,
        columnOrder: [],
        columnPinning: { end: [], start: [] },
        columnSizing: {} as ColumnSizingState,
        columnResizing: {
          columnSizingStart: [],
          deltaOffset: null,
          deltaPercentage: null,
          isResizingColumn: false,
          startOffset: null,
          startSize: null,
        },
        columnVisibility: finalColumnVisibility as VisibilityState,
        expanded: {},
        globalFilter: "",
        grouping: finalGrouping as GroupingState,
        pagination: { pageIndex: 0, pageSize: 10 },
        rowSelection: {},
        sorting: finalSorting as SortingState,
      }}
      tableId={tableId}
      tableType={tableType}
      useAdvancedFilters={enableAdvancedFilters}
    />
  );
  return (
    <TooltipProvider>
      <div
        className={
          isMobile
            ? "flex w-full min-w-0 items-center gap-2 [&>button]:size-11"
            : "flex w-full min-w-0 items-center gap-2"
        }
        data-compact={isMobile}
        data-table-toolbar
        ref={toolbarRoot}
      >
        <DataTableViewManager
          allowViewSave={tableConfig.table.allowViewSave}
          allowViewSharing={tableConfig.table.allowViewSharing}
          defaultDensity={tableConfig.table.density}
          defaultDisplayMode={tableConfig.table.defaultDisplayMode}
          enabled={tableConfig.table.enableViews !== false}
          tabs={tableConfig.table.viewTabs}
          {...viewManagerProps}
          compact={isMobile}
          defaultViewConfig={defaultViewConfig}
          displayLimitDefaults={tableConfig.table}
          hostDefaultView={tableConfig.table.defaultView}
          tableId={tableId}
          tableType={tableType}
        />
        <ToolbarEnd
          applicationActions={toolbarActionsByPlacement}
          createButton={createButton}
          filterControls={
            <ToolbarFilterControls
              advanced={enableAdvancedFilters}
              compact={isMobile}
              config={tableConfig}
              menu={filterMenu}
              tableId={tableId}
              tableType={tableType}
            />
          }
          facetsToggle={
            <FacetsToggle
              compact={isMobile}
              tableId={tableId}
              tableType={tableType}
            />
          }
          isMobile={isMobile}
          newFolderButton={
            <NewFolderButton
              actionsAsIcons={actionsAsIcons}
              compact={isMobile}
              tableId={tableId}
              tableType={tableType}
            />
          }
          renderToolbarAction={renderToolbarAction}
          search={{
            enabled: isColumnFiltersEnabled,
            hidden: _hideGlobalFilter,
            debounceMs: searchDebounceMs,
            placeholder: t("search.placeholder"),
            resetVersion: filterResetVersion,
            tableId,
          }}
          settingsMenu={renderSettingsMenu()}
          viewResetButton={
            <ToolbarViewResetButton
              disabled={isViewResetDisabled}
              label={t("views.reset")}
              onReset={runViewReset}
              visible={viewResetInToolbar}
            />
          }
          dataMenu={
            <TableDataMenu
              compact={isMobile}
              label={translatedOr(
                t,
                "menu.data",
                locale.toLowerCase().startsWith("fr") ? "Données" : "Data"
              )}
              rows={menuDataActions}
              screens={dataScreens}
              tableId={tableId}
            />
          }
        />
      </div>
      <ToolbarFilterRow
        chips={
          isFilterMenuEnabled ? (
            <FilterChipsBar compact={isMobile} menu={filterMenu} />
          ) : null
        }
        compact={isMobile}
        defaultDisplayMode={tableConfig.table.defaultDisplayMode}
        enabled={tableConfig.table.displayModeSwitch !== false}
        configuredModes={tableConfig.table.displayModes}
        modes={viewManagerProps?.displayModes}
        tableId={tableId}
      />
    </TooltipProvider>
  );
}
