/**
 * Hook for managing URL state with nuqs
 * Allows sharing links to specific table states
 */
"use client";

import { atom, useAtom, useAtomValue, useStore } from "jotai";
import { atomFamily } from "jotai-family";
import { createParser, useQueryState, useQueryStates } from "nuqs";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { footerVisibleAtom } from "../atoms/footer-atoms";
import { filterResetVersionAtom, tableDensityAtom } from "../atoms/table-atoms";
import { normalizeGanttView } from "../planning/engine";
import type { TableGanttViewConfig } from "../planning/types";
import {
  tableUrlKeys,
  useTableColumnDefaults,
  useTableDefaultSorting,
  useTableInstanceId,
  useTableStateSync,
} from "../providers/table-state-sync-provider";
import type {
  ColumnFiltersState,
  ColumnPinningState,
  ColumnSizingState,
  SortingState,
  VisibilityState,
} from "../tanstack";
import type {
  TableDisplayMode,
  TableGalleryViewConfig,
  TableKanbanViewConfig,
  TableListViewConfig,
} from "../types/display-types";
import type { AdvancedFiltersState } from "../types/filter-types";
import type { TableViewConfig } from "../types/view-types";
import {
  normalizeDateFilterRule,
  normalizeDateFilterRules,
} from "../utils/date-filter-days";
import {
  GENERIC_MODE_CONFIG_KEYS,
  type GenericModeConfigKey,
  isTableDisplayMode,
  normalizeGenericModeConfigs,
  normalizeModeConfig,
} from "../utils/display-modes";
import {
  normalizeColumnSizing,
  normalizeFilterEnvelope,
  tableQueryKey,
} from "../utils/table-contracts";
import {
  createTableViewConfigSnapshot,
  normalizeColumnPinning,
  normalizeGroupingState,
  normalizeTableViewConfig,
} from "../utils/table-view-state";
import { parseDateValue } from "../utils/value-format";
import { autoPageState } from "./use-auto-page-size";

// Simple debounce implementation to avoid lodash dependency
function debounce<T extends (...args: unknown[]) => void>(
  func: T,
  wait: number
): T & { cancel: () => void; flush: () => void } {
  let timeout: NodeJS.Timeout | null = null;
  let pending: unknown[] | null = null;
  const cancel = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }
    pending = null;
  };
  /** Runs the waiting call now; nothing when none is waiting. */
  const flush = () => {
    const args = pending;
    cancel();
    if (args) {
      func(...args);
    }
  };
  const debounced = ((...args: unknown[]) => {
    cancel();
    pending = args;
    timeout = setTimeout(flush, wait);
  }) as T;
  return Object.assign(debounced, { cancel, flush });
}

/** Keys that may open a page before a search pause ends; typing keeps its pause. */
const NAVIGATION_KEYS = new Set(["Enter", " "]);

// Debug flag to help track sorting issues
const _DEBUG = false;

const parsePositiveInt = (
  value: string | null | undefined,
  fallback: number
) => {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

// Shared empty defaults keep controlled table state stable between renders.
const EMPTY_ARRAY: never[] = [];
const EMPTY_OBJECT = {};
const EMPTY_PINNING = { left: [] as string[], right: [] as string[] };
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_DISPLAY_MODE: TableDisplayMode = "table";

const localTableStateAtom = atomFamily((_tableId: string) =>
  atom<Record<string, unknown>>({})
);

// Table channels contain the JSON-compatible values shared with URL parsers.
const areStateChannelValuesEqual = (left: unknown, right: unknown): boolean =>
  Object.is(left, right) ||
  (left !== null &&
    right !== null &&
    typeof left === "object" &&
    typeof right === "object" &&
    JSON.stringify(left) === JSON.stringify(right));

/** The table's query: what its search, filter and sort controls write. */
type QueryChannel = "advancedFilters" | "filters" | "q" | "sort";

const QUERY_WRITE_OPTIONS = {
  history: "replace",
  scroll: false,
  shallow: true,
} as const;

/** Whether a search, filter or sort write changes the query (see `tableQueryKey`). */
const changesQuery = (current: unknown, next: unknown): boolean =>
  tableQueryKey(current) !== tableQueryKey(next);

// The URL carries only what differs from the table's defaults, without the
// `select` and `actions` columns the table always places, shows and pins:
// short links, and no internal id in the Referer of the page's requests.
const isLockedColumn = (id: string) => id === "select" || id === "actions";

/** The columns shown or hidden differently from the defaults, null when none. */
const ownVisibility = (
  visibility: VisibilityState,
  defaults: VisibilityState
): VisibilityState | null => {
  const changes = Object.entries(visibility).filter(
    ([id, shown]) => !isLockedColumn(id) && shown !== defaults[id]
  );
  return changes.length ? Object.fromEntries(changes) : null;
};

/** The order of the data columns, null when it is the default one. */
const ownOrder = (order: string[], defaults: string[]): string[] | null => {
  const own = order.filter((id) => !isLockedColumn(id));
  return own.length && JSON.stringify(own) !== JSON.stringify(defaults)
    ? own
    : null;
};

/** The pinned data columns, null when none. */
const ownPinning = (
  pinning: ColumnPinningState
): Required<ColumnPinningState> | null => {
  const left = pinning.left?.filter((id) => !isLockedColumn(id)) ?? [];
  const right = pinning.right?.filter((id) => !isLockedColumn(id)) ?? [];
  return left.length || right.length ? { left, right } : null;
};

const useStateChannel = <T>(
  tableId: string,
  shouldSyncUrl: boolean,
  key: string,
  urlValue: T,
  urlSetter: unknown,
  defaultValue: T
): [T, (value: T | null, options?: unknown) => unknown] => {
  const [localState, setLocalState] = useAtom(localTableStateAtom(tableId));
  const latestUrlValue = useRef<T | null>(urlValue);
  latestUrlValue.current = urlValue;
  const setValue = useCallback(
    (value: T | null, options?: unknown) => {
      if (shouldSyncUrl) {
        if (areStateChannelValuesEqual(latestUrlValue.current, value)) {
          return;
        }
        latestUrlValue.current = value;
        return (
          urlSetter as (next: T | null, nextOptions?: unknown) => unknown
        )(value, options);
      }
      // Replayed column-order effects must not notify every subscriber again.
      setLocalState((current) =>
        areStateChannelValuesEqual(current[key], value)
          ? current
          : { ...current, [key]: value }
      );
    },
    [key, setLocalState, shouldSyncUrl, urlSetter]
  );
  let value = defaultValue;
  if (shouldSyncUrl) {
    value = urlValue;
  } else if (Object.hasOwn(localState, key)) {
    value = localState[key] as T;
  }
  return [value, setValue];
};

const normalizePageSize = (value: number | undefined) =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.trunc(value)
    : DEFAULT_PAGE_SIZE;

const normalizeDisplayMode = (
  value: null | string | undefined
): TableDisplayMode | undefined =>
  isTableDisplayMode(value) ? value : undefined;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
};

const stripKanbanGrouping = (
  config: TableKanbanViewConfig | null | undefined
): TableKanbanViewConfig | undefined => {
  if (!config) {
    return;
  }

  const { groupBy: _groupBy, ...rest } = config;
  const normalized: TableKanbanViewConfig = { ...rest };
  for (const key of Object.keys(normalized) as Array<
    keyof TableKanbanViewConfig
  >) {
    if (normalized[key] === undefined) {
      delete normalized[key];
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
};

const toValidDate = (value: unknown): Date | undefined => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }

  if (typeof value === "string" || typeof value === "number") {
    return parseDateValue(value);
  }

  return;
};

/**
 * A rule read from a link or a saved view: its edit timestamps become dates,
 * and its date values the calendar days they name. Older links wrote instants
 * at the viewer's local midnight; they read as the viewer's days.
 */
const normalizeAdvancedFilter = (filter: unknown): unknown => {
  if (!isRecord(filter)) {
    return filter;
  }

  const normalizedFilter: Record<string, unknown> = normalizeDateFilterRule({
    ...filter,
  });

  const createdAt = toValidDate(normalizedFilter.createdAt);
  if (createdAt) {
    normalizedFilter.createdAt = createdAt;
  }

  const updatedAt = toValidDate(normalizedFilter.updatedAt);
  if (updatedAt) {
    normalizedFilter.updatedAt = updatedAt;
  }

  return normalizedFilter;
};

// Create parsers for different types of state
const arrayParser = createParser({
  parse: (value: string) => (value ? JSON.parse(value) : []),
  serialize: (value: unknown[]) => (value?.length ? JSON.stringify(value) : ""),
});

const objectParser = createParser({
  parse: (value: string) => (value ? JSON.parse(value) : {}),
  serialize: (value: object) =>
    Object.keys(value || {}).length ? JSON.stringify(value) : "",
});

const modeConfigParser = createParser({
  parse: (value: string): Record<string, unknown> => {
    try {
      const parsed = value ? JSON.parse(value) : {};
      return isRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  },
  serialize: (value: Record<string, unknown>) =>
    Object.keys(value || {}).length ? JSON.stringify(value) : "",
});

/** One URL parser per generic mode settings key, e.g. `${tableId}-list`. */
const MODE_CONFIG_PARSERS = Object.fromEntries(
  GENERIC_MODE_CONFIG_KEYS.map((key) => [key, modeConfigParser])
) as Record<GenericModeConfigKey, typeof modeConfigParser>;

type ModeConfigsState = Partial<
  Record<GenericModeConfigKey, Record<string, unknown> | null>
>;

const galleryParser = createParser({
  parse: (value: string): TableGalleryViewConfig => {
    try {
      const parsed = value ? JSON.parse(value) : {};
      return isRecord(parsed) ? (parsed as TableGalleryViewConfig) : {};
    } catch {
      return {};
    }
  },
  serialize: (value: TableGalleryViewConfig) =>
    Object.keys(value || {}).length ? JSON.stringify(value) : "",
});

const kanbanParser = createParser({
  parse: (value: string): TableKanbanViewConfig => {
    try {
      const parsed = value ? JSON.parse(value) : {};
      return isRecord(parsed) ? (parsed as TableKanbanViewConfig) : {};
    } catch {
      return {};
    }
  },
  serialize: (value: TableKanbanViewConfig) => {
    const nextValue = stripKanbanGrouping(value);
    return nextValue ? JSON.stringify(nextValue) : "";
  },
});

const ganttParser = createParser({
  parse: (value: string) => {
    try {
      return normalizeGanttView(JSON.parse(value));
    } catch {
      return {};
    }
  },
  serialize: (value: TableGanttViewConfig) =>
    JSON.stringify(normalizeGanttView(value)),
});

// Parser for advanced filters
/** Advanced filters from their URL value; date values become `YYYY-MM-DD` days. */
export function parseAdvancedFiltersParam(value: string): AdvancedFiltersState {
  try {
    const parsedValue = value ? JSON.parse(value) : [];
    return normalizeFilterEnvelope(parsedValue).filters.map(
      normalizeAdvancedFilter
    ) as unknown as AdvancedFiltersState;
  } catch {
    return [];
  }
}

const advancedFiltersParser = createParser({
  parse: parseAdvancedFiltersParam,
  serialize: (value: AdvancedFiltersState) =>
    value?.length ? JSON.stringify(value) : "",
});

// Using URL state as the single source of truth - no Jotai atoms

/**
 * Interface for pagination parameters
 */
interface PaginationParams {
  /**
   * Current page index (0-based)
   */
  pageIndex?: number;

  /**
   * Number of items per page
   */
  pageSize?: number;
}

/**
 * Options for the useTableUrlState hook
 */
interface UseTableUrlStateOptions {
  defaultGantt?: TableGanttViewConfig;
  defaultDensity?: TableViewConfig["density"];
  /**
   * Display mode used when the URL does not already carry table display state.
   * @default "table"
   */
  defaultDisplayMode?: TableDisplayMode;

  /**
   * Page size used when the URL does not already carry table pagination state.
   * @default 10
   */
  defaultPageSize?: number;

  /**
   * Sort used when neither the URL nor the table state carries one: the
   * table's `columns.sort`. Defaults to the enclosing table's configured sort.
   */
  defaultSorting?: SortingState;

  /**
   * Whether URL state management is enabled
   * @default true
   */
  enabled?: boolean;

  /**
   * Unique identifier for the table
   */
  tableId: string;
}

/**
 * Hook for managing table state through URL parameters using nuqs
 * Enables shareable table configurations and server-side processing
 *
 * @param options - Configuration options
 * @returns Object with URL state utilities and parameters
 */
export function useTableUrlState({
  defaultGantt,
  defaultDensity = "medium",
  defaultDisplayMode,
  defaultPageSize,
  defaultSorting: defaultSortingOption,
  enabled,
  tableId,
}: UseTableUrlStateOptions) {
  const store = useStore();
  const [densityOverride, setDensity] = useAtom(tableDensityAtom(tableId));
  const [footerCalculationsVisible, setFooterCalculationsVisible] = useAtom(
    footerVisibleAtom(tableId)
  );
  const inheritedSync = useTableStateSync();
  const inheritedDefaultSorting = useTableDefaultSorting() as SortingState;
  const defaultSortingKey = JSON.stringify(
    defaultSortingOption ?? inheritedDefaultSorting
  );
  // One reference per configured sort, so memoized state stays stable.
  const defaultSorting = useMemo(
    () => JSON.parse(defaultSortingKey) as SortingState,
    [defaultSortingKey]
  );
  const shouldSyncUrl = enabled ?? inheritedSync;
  const columnDefaults = useTableColumnDefaults();
  const autoPage = useAtomValue(autoPageState(tableId));
  const instanceId = useTableInstanceId();
  const urlKeys = useMemo(
    () => tableUrlKeys(tableId, instanceId),
    [instanceId, tableId]
  );
  const urlPrefix = urlKeys.prefix;
  const resetVersionAtom = filterResetVersionAtom(tableId);
  const resolvedDefaultPageSize = normalizePageSize(defaultPageSize);
  const defaultPageSizeParam = resolvedDefaultPageSize.toString();
  const resolvedDefaultDisplayMode =
    normalizeDisplayMode(defaultDisplayMode) ?? DEFAULT_DISPLAY_MODE;

  // Track if we're currently syncing to prevent loops
  const isSyncing = useRef(false);

  // Batch update queue
  const updateQueue = useRef<Array<() => void>>([]);
  const batchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "push" while a user's view choice is queued: Back returns to the state it replaced.
  const batchHistory = useRef<"push" | "replace">("replace");

  // Process batched updates
  const processBatchedUpdates = useCallback(() => {
    if (updateQueue.current.length === 0) {
      return;
    }

    isSyncing.current = true;
    try {
      // Execute all queued updates
      for (const update of updateQueue.current) {
        update();
      }
    } finally {
      updateQueue.current = [];
      batchHistory.current = "replace";
      isSyncing.current = false;
    }
  }, []);

  // Helper function to queue URL parameter updates
  const queueUrlUpdate = useCallback(
    <T>(setter: (value: T) => void, updateValue: T) => {
      if (isSyncing.current) {
        return;
      }

      updateQueue.current.push(() =>
        // Pass shallow replace options to avoid full navigation and keep focus
        (setter as unknown as (value: T, options?: unknown) => void)(
          updateValue,
          { shallow: true, history: batchHistory.current, scroll: false }
        )
      );

      // Clear existing timeout
      if (batchTimeout.current !== null) {
        clearTimeout(batchTimeout.current);
      }

      // Schedule batch update (SSR-safe)
      batchTimeout.current = setTimeout(processBatchedUpdates, 0);
    },
    [processBatchedUpdates]
  );

  // URL parameters using nuqs
  // View and history management
  const [urlViewParam, setUrlViewParam] = useQueryState(urlKeys.view);
  const [viewParam, setViewParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "view",
    urlViewParam,
    setUrlViewParam,
    null
  );
  const [urlHistoryIndexParam, setUrlHistoryIndexParam] = useQueryState(
    urlKeys.historyIndex,
    {
      defaultValue: "0",
    }
  );
  const [historyIndexParam, setHistoryIndexParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "historyIndex",
    urlHistoryIndexParam,
    setUrlHistoryIndexParam,
    "0"
  );

  // Table state parameters
  const [urlSortParam, setUrlSortParam] = useQueryState(
    `${urlPrefix}-sort`,
    arrayParser
  );
  // Without a sort in the URL or the table state, the table's configured
  // `columns.sort` applies (as in the Vue edition); no sort keeps the list order.
  const [sortParam, setSortParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "sort",
    (urlSortParam as SortingState | null) ?? defaultSorting,
    setUrlSortParam,
    defaultSorting
  );

  const [urlFiltersParam, setUrlFiltersParam] = useQueryState(
    `${urlPrefix}-filters`,
    arrayParser
  );
  const [filtersParam, setFiltersParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "filters",
    urlFiltersParam as ColumnFiltersState,
    setUrlFiltersParam,
    EMPTY_ARRAY as ColumnFiltersState
  );

  // Advanced filters parameter
  const [urlAdvancedFiltersParam, setUrlAdvancedFiltersParam] = useQueryState(
    `${urlPrefix}-advancedFilters`,
    advancedFiltersParser
  );
  const [advancedFiltersParam, setAdvancedFiltersParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "advancedFilters",
    urlAdvancedFiltersParam,
    setUrlAdvancedFiltersParam,
    EMPTY_ARRAY as AdvancedFiltersState
  );

  const [urlPageParam, setUrlPageParam] = useQueryState(`${urlPrefix}-page`, {
    defaultValue: "0",
  });
  const [pageParam, setPageParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "page",
    urlPageParam,
    setUrlPageParam,
    "0"
  );

  const [urlPageSizeParam, setUrlPageSizeParam] = useQueryState(
    `${urlPrefix}-pageSize`,
    {
      defaultValue: defaultPageSizeParam,
    }
  );
  const [pageSizeParam, setPageSizeParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "pageSize",
    urlPageSizeParam,
    setUrlPageSizeParam,
    defaultPageSizeParam
  );
  // An automatic page size follows the table's height: the URL leaves it out,
  // another screen fits another number of rows. A link's own page size wins.
  const shownPageSizeParam =
    autoPage.automatic &&
    autoPage.expectedSize &&
    parsePositiveInt(pageSizeParam, resolvedDefaultPageSize) ===
      resolvedDefaultPageSize
      ? String(autoPage.expectedSize)
      : pageSizeParam;

  const [urlVisibilityParam, setUrlVisibilityParam] = useQueryState(
    `${urlPrefix}-visibility`,
    objectParser
  );
  const [storedVisibility, setStoredVisibility] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "visibility",
    urlVisibilityParam as VisibilityState,
    setUrlVisibilityParam,
    EMPTY_OBJECT as VisibilityState
  );
  // A link carries only the columns it shows or hides differently from the defaults.
  const visibilityParam = useMemo(
    () =>
      storedVisibility && Object.keys(storedVisibility).length > 0
        ? { ...columnDefaults.visibility, ...storedVisibility }
        : storedVisibility,
    [columnDefaults.visibility, storedVisibility]
  );
  const setVisibilityParam = useCallback(
    (value: VisibilityState | null, options?: unknown) =>
      setStoredVisibility(
        value && ownVisibility(value, columnDefaults.visibility),
        options
      ),
    [columnDefaults.visibility, setStoredVisibility]
  );

  const [urlOrderParam, setUrlOrderParam] = useQueryState(
    `${urlPrefix}-order`,
    arrayParser
  );
  const [orderParam, setStoredOrder] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "order",
    urlOrderParam as string[],
    setUrlOrderParam,
    EMPTY_ARRAY as string[]
  );
  const setOrderParam = useCallback(
    (value: string[] | null, options?: unknown) =>
      setStoredOrder(value && ownOrder(value, columnDefaults.order), options),
    [columnDefaults.order, setStoredOrder]
  );

  const [urlSizingParam, setUrlSizingParam] = useQueryState(
    `${urlPrefix}-sizing`,
    objectParser
  );
  const [sizingParam, setSizingParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "sizing",
    urlSizingParam as ColumnSizingState,
    setUrlSizingParam,
    EMPTY_OBJECT as ColumnSizingState
  );

  const [urlExpandedParam, setUrlExpandedParam] = useQueryState<object>(
    `${urlPrefix}-expanded`,
    createParser({
      parse: (value: string) => {
        try {
          if (!value) {
            return {};
          }
          // Handle double-encoded values robustly
          const safeDecode = (input: string): string => {
            let out = input;
            for (let i = 0; i < 2; i++) {
              try {
                const dec = decodeURIComponent(out);
                if (dec === out) {
                  break;
                }
                out = dec;
              } catch {
                break;
              }
            }
            return out;
          };
          const decoded = safeDecode(value);
          const parsed = JSON.parse(decoded);
          if (typeof parsed === "object" && parsed !== null) {
            return parsed as object;
          }
          return {};
        } catch {
          return {};
        }
      },
      serialize: (value: object) => {
        const safe = value || {};
        return Object.keys(safe).length
          ? encodeURIComponent(JSON.stringify(safe))
          : "";
      },
    })
  );
  const [expandedParam, setExpandedParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "expanded",
    urlExpandedParam,
    setUrlExpandedParam,
    {}
  );

  const [urlGroupingParam, setUrlGroupingParam] = useQueryState(
    `${urlPrefix}-grouping`,
    arrayParser
  );
  const [groupingParam, setGroupingParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "grouping",
    urlGroupingParam as string[],
    setUrlGroupingParam,
    EMPTY_ARRAY as string[]
  );

  const [urlDisplayModeParam, setUrlDisplayModeParam] = useQueryState(
    `${urlPrefix}-display`
  );
  const [displayModeParam, setDisplayModeParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "displayMode",
    urlDisplayModeParam,
    setUrlDisplayModeParam,
    null
  );

  const [urlKanbanGroupByParam, setUrlKanbanGroupByParam] = useQueryState(
    `${urlPrefix}-kanbanGroupBy`
  );
  const [kanbanGroupByParam, setKanbanGroupByParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "kanbanGroupBy",
    urlKanbanGroupByParam,
    setUrlKanbanGroupByParam,
    null
  );

  const [urlKanbanParam, setUrlKanbanParam] = useQueryState(
    `${urlPrefix}-kanban`,
    kanbanParser
  );
  const [kanbanParam, setKanbanParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "kanban",
    urlKanbanParam,
    setUrlKanbanParam,
    EMPTY_OBJECT as TableKanbanViewConfig
  );

  // Settings of the modes the registry handles generically, one URL key each.
  const modeConfigUrlKeys = useMemo(
    () =>
      Object.fromEntries(
        GENERIC_MODE_CONFIG_KEYS.map((key) => [key, `${urlPrefix}-${key}`])
      ) as Record<GenericModeConfigKey, string>,
    [urlPrefix]
  );
  const [urlModeConfigs, setUrlModeConfigs] = useQueryStates(
    MODE_CONFIG_PARSERS,
    { urlKeys: modeConfigUrlKeys }
  );
  const [modeConfigsParam, setModeConfigsParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "modeConfigs",
    urlModeConfigs as ModeConfigsState,
    setUrlModeConfigs,
    EMPTY_OBJECT as ModeConfigsState
  );
  const modeConfigs = useMemo(
    () =>
      normalizeGenericModeConfigs(
        (modeConfigsParam ?? {}) as Record<string, unknown>
      ),
    [modeConfigsParam]
  );
  const listParam = (modeConfigs.list ?? EMPTY_OBJECT) as TableListViewConfig;

  const [urlGalleryParam, setUrlGalleryParam] = useQueryState(
    `${urlPrefix}-gallery`,
    galleryParser
  );
  const [galleryParam, setGalleryParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "gallery",
    urlGalleryParam,
    setUrlGalleryParam,
    EMPTY_OBJECT as TableGalleryViewConfig
  );

  const [urlGanttParam, setUrlGanttParam] = useQueryState(
    `${urlPrefix}-gantt`,
    ganttParser
  );
  const [ganttParam, setGanttParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "gantt",
    urlGanttParam,
    setUrlGanttParam,
    useMemo(() => normalizeGanttView(defaultGantt), [defaultGantt])
  );

  const resolvedKanbanParam = useMemo<TableKanbanViewConfig>(() => {
    if (kanbanParam?.groupBy || !kanbanGroupByParam) {
      return (kanbanParam || {}) as TableKanbanViewConfig;
    }

    return {
      ...(kanbanParam || {}),
      groupBy: kanbanGroupByParam,
    };
  }, [kanbanGroupByParam, kanbanParam]);
  const resolvedGroupingParam = useMemo(
    () =>
      normalizeGroupingState(
        groupingParam,
        resolvedKanbanParam.groupBy || kanbanGroupByParam || undefined
      ),
    [groupingParam, kanbanGroupByParam, resolvedKanbanParam.groupBy]
  );
  const resolvedKanbanCardParam = useMemo(
    () => stripKanbanGrouping(resolvedKanbanParam) ?? {},
    [resolvedKanbanParam]
  );

  // Global search parameter (server-side global filter)
  const [urlGlobalSearchParam, setUrlGlobalSearchParam] = useQueryState(
    `${urlPrefix}-q`
  );
  const [globalSearchParam, setGlobalSearchParam] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "globalSearch",
    urlGlobalSearchParam,
    setUrlGlobalSearchParam,
    null
  );

  // Column pinning parameter
  const [urlPinningParam, setUrlPinningParam] = useQueryState(
    `${urlPrefix}-pinning`,
    {
      defaultValue: "",
      parse: (value) =>
        value ? JSON.parse(decodeURIComponent(value)) : { left: [], right: [] },
      serialize: (value) => {
        // Only serialize if we have pinned columns
        const hasLeft = value?.left?.length > 0;
        const hasRight = value?.right?.length > 0;
        return hasLeft || hasRight
          ? encodeURIComponent(JSON.stringify(value))
          : "";
      },
    }
  );
  const [pinningParam, setStoredPinning] = useStateChannel(
    tableId,
    shouldSyncUrl,
    "pinning",
    urlPinningParam,
    setUrlPinningParam,
    EMPTY_PINNING
  );
  const setPinningParam = useCallback(
    (value: ColumnPinningState | null, options?: unknown) =>
      setStoredPinning(value && ownPinning(value), options),
    [setStoredPinning]
  );

  // Links written before the URL left the defaults and the locked columns
  // out read the same, then shrink to what differs.
  useEffect(() => {
    if (shouldSyncUrl) {
      setVisibilityParam(visibilityParam);
      setOrderParam(orderParam);
      setPinningParam(pinningParam);
    }
  }, [
    orderParam,
    pinningParam,
    setOrderParam,
    setPinningParam,
    setVisibilityParam,
    shouldSyncUrl,
    visibilityParam,
  ]);

  type TableParamValue =
    | ColumnFiltersState
    | SortingState
    | Record<string, boolean>
    | Record<string, number>
    | string[]
    | AdvancedFiltersState
    | string
    | null;

  // The query the table shows, compared with each write when it lands.
  const shownQuery: Record<QueryChannel, unknown> = {
    advancedFilters: advancedFiltersParam,
    filters: filtersParam,
    q: globalSearchParam,
    sort: sortParam,
  };
  const shownQueryRef = useRef(shownQuery);
  shownQueryRef.current = shownQuery;

  const debouncedSetParamRef = useRef<
    | ((
        channel: QueryChannel,
        value: TableParamValue,
        resetVersion?: number
      ) => void)
    | null
  >(null);

  // Create debounced setter on mount
  useEffect(() => {
    const setters = {
      advancedFilters: setAdvancedFiltersParam,
      filters: setFiltersParam,
      q: setGlobalSearchParam,
      sort: setSortParam,
    } as Record<
      QueryChannel,
      (value: TableParamValue, options?: unknown) => unknown
    >;
    const debouncedSetParam = debounce((...args: unknown[]) => {
      const [channel, value, resetVersion] = args as [
        QueryChannel,
        TableParamValue,
        number?,
      ];
      // A reset in any hook for this table supersedes pending filter edits.
      if (
        resetVersion !== undefined &&
        resetVersion !== store.get(resetVersionAtom)
      ) {
        return;
      }
      const isNewQuery = changesQuery(shownQueryRef.current[channel], value);
      setters[channel](value, QUERY_WRITE_OPTIONS);
      // A new query starts on the first page, as in Vue, in the same update.
      // Reading a link, or going back and forward, writes nothing: its page stays.
      if (isNewQuery) {
        setPageParam("0", QUERY_WRITE_OPTIONS);
      }
    }, 150);
    debouncedSetParamRef.current = debouncedSetParam;
    // A press that may navigate (a row, a link, Enter) writes a pending search
    // or filter first: the page it opens must not take the list's last
    // keystrokes with it, and Back returns to them.
    const flushOnKey = (event: KeyboardEvent) => {
      if (NAVIGATION_KEYS.has(event.key)) {
        debouncedSetParam.flush();
      }
    };
    window.addEventListener("pointerdown", debouncedSetParam.flush, {
      capture: true,
    });
    window.addEventListener("keydown", flushOnKey, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", debouncedSetParam.flush, {
        capture: true,
      });
      window.removeEventListener("keydown", flushOnKey, { capture: true });
      debouncedSetParam.cancel();
      debouncedSetParamRef.current = null;
    };
  }, [
    resetVersionAtom,
    store,
    setFiltersParam,
    setAdvancedFiltersParam,
    setPageParam,
    setSortParam,
    setGlobalSearchParam,
  ]);

  const setColumnFiltersFromUI = useCallback(
    (filters: ColumnFiltersState) => {
      debouncedSetParamRef.current?.(
        "filters",
        filters,
        store.get(resetVersionAtom)
      );
    },
    [resetVersionAtom, store]
  );

  // Advanced filters setter
  const setAdvancedFiltersFromUI = useCallback(
    (filters: AdvancedFiltersState) => {
      // Inactive or empty rules are kept; the list request leaves them out.
      // Date rules are written as the calendar days they name.
      debouncedSetParamRef.current?.(
        "advancedFilters",
        normalizeDateFilterRules(filters),
        store.get(resetVersionAtom)
      );
    },
    [resetVersionAtom, store]
  );

  const setSorting = useCallback((sorting: SortingState) => {
    debouncedSetParamRef.current?.("sort", sorting);
  }, []);

  // Global search setter
  const setGlobalSearchFromUI = useCallback(
    (value: string) => {
      debouncedSetParamRef.current?.(
        "q",
        value || "",
        store.get(resetVersionAtom)
      );
    },
    [resetVersionAtom, store]
  );

  // Clear every filtering input while preserving the table's presentation.
  const resetFilters = useCallback(() => {
    store.set(resetVersionAtom, (version) => version + 1);
    queueUrlUpdate(setFiltersParam, null);
    queueUrlUpdate(setAdvancedFiltersParam, null);
    queueUrlUpdate(setGlobalSearchParam, null);
    queueUrlUpdate(setPageParam, "0");
  }, [
    queueUrlUpdate,
    resetVersionAtom,
    setFiltersParam,
    setAdvancedFiltersParam,
    setGlobalSearchParam,
    setPageParam,
    store,
  ]);

  // Method to reset only advanced filters
  const resetAdvancedFilters = useCallback(() => {
    const isNewQuery = changesQuery(shownQueryRef.current.advancedFilters, []);
    queueUrlUpdate(setAdvancedFiltersParam, []);
    if (isNewQuery) {
      queueUrlUpdate(setPageParam, "0");
    }
  }, [queueUrlUpdate, setAdvancedFiltersParam, setPageParam]);

  // Methods for other URL parameters
  const setPaginationFromUI = useCallback(
    (paginationParams: PaginationParams) => {
      // Use default values if pageIndex or pageSize are undefined
      const pageIndex = paginationParams.pageIndex ?? 0;
      const pageSize = paginationParams.pageSize ?? resolvedDefaultPageSize;
      const currentPageIndex = parsePositiveInt(pageParam, 0);
      const currentPageSize = parsePositiveInt(
        pageSizeParam,
        resolvedDefaultPageSize
      );

      // Avoid redundant URL writes (prevents replaceState flood / browser throttling)
      if (currentPageIndex !== pageIndex) {
        queueUrlUpdate(setPageParam, pageIndex.toString());
      }

      // The size an automatic page size fits stays out of the URL (`shownPageSizeParam`).
      const auto = store.get(autoPageState(tableId));
      const urlPageSize =
        auto.automatic && pageSize === auto.expectedSize
          ? resolvedDefaultPageSize
          : pageSize;
      if (currentPageSize !== urlPageSize) {
        queueUrlUpdate(setPageSizeParam, urlPageSize.toString());
      }
    },
    [
      pageParam,
      pageSizeParam,
      queueUrlUpdate,
      resolvedDefaultPageSize,
      setPageParam,
      setPageSizeParam,
      store,
      tableId,
    ]
  );

  const setVisibilityFromUI = useCallback(
    (visibility: Record<string, boolean>) => {
      queueUrlUpdate(setVisibilityParam, visibility);
    },
    [queueUrlUpdate, setVisibilityParam]
  );

  const setOrderFromUI = useCallback(
    (order: string[]) => {
      queueUrlUpdate(setOrderParam, order);
    },
    [queueUrlUpdate, setOrderParam]
  );

  const setSizingFromUI = useCallback(
    (sizing: ColumnSizingState) => {
      queueUrlUpdate(setSizingParam, normalizeColumnSizing(sizing));
    },
    [queueUrlUpdate, setSizingParam]
  );

  const setExpandedFromUI = useCallback(
    (expanded: Record<string, boolean>) => {
      // Apply immediately to avoid race conditions with grouping/expansion
      setExpandedParam(expanded);
    },
    [setExpandedParam]
  );

  const setGroupingFromUI = useCallback(
    (grouping: string[]) => {
      const nextGrouping = normalizeGroupingState(grouping);
      // Apply immediately to keep TanStack grouping in sync with UI without batching lag
      setGroupingParam(nextGrouping);
      setKanbanGroupByParam(null);
      if (kanbanParam?.groupBy) {
        setKanbanParam(stripKanbanGrouping(kanbanParam) ?? null);
      }
    },
    [kanbanParam, setGroupingParam, setKanbanGroupByParam, setKanbanParam]
  );

  const getDisplayModeUrlValue = useCallback(
    (displayMode: TableDisplayMode): null | string => {
      return displayMode === resolvedDefaultDisplayMode ? null : displayMode;
    },
    [resolvedDefaultDisplayMode]
  );

  const setDisplayModeFromUI = useCallback(
    (displayMode: TableDisplayMode) => {
      setDisplayModeParam(getDisplayModeUrlValue(displayMode));
    },
    [getDisplayModeUrlValue, setDisplayModeParam]
  );

  const setKanbanGroupByFromUI = useCallback(
    (groupBy: string | undefined) => {
      setGroupingParam(groupBy ? [groupBy] : []);
      setKanbanParam(stripKanbanGrouping(kanbanParam) ?? null);
      setKanbanGroupByParam(null);
    },
    [kanbanParam, setGroupingParam, setKanbanGroupByParam, setKanbanParam]
  );

  const setKanbanFromUI = useCallback(
    (kanban: TableKanbanViewConfig | undefined) => {
      if (kanban?.groupBy) {
        setGroupingParam([kanban.groupBy]);
      }

      const nextKanban = stripKanbanGrouping(kanban);
      const hasKanbanValues = Boolean(
        nextKanban && Object.keys(nextKanban).length > 0
      );
      if (hasKanbanValues && nextKanban) {
        setKanbanParam(nextKanban);
        setKanbanGroupByParam(null);
        return;
      }

      setKanbanParam(null);
      setKanbanGroupByParam(null);
    },
    [setGroupingParam, setKanbanGroupByParam, setKanbanParam]
  );

  const setModeConfigFromUI = useCallback(
    (key: GenericModeConfigKey, config: object | undefined) => {
      setModeConfigsParam({
        ...(modeConfigsParam ?? {}),
        [key]:
          config && Object.keys(config).length > 0
            ? (config as Record<string, unknown>)
            : null,
      });
    },
    [modeConfigsParam, setModeConfigsParam]
  );
  const setListFromUI = useCallback(
    (list: TableListViewConfig | undefined) =>
      setModeConfigFromUI("list", list),
    [setModeConfigFromUI]
  );
  /** Every generic key present, null when a view has none, so applying a view clears the rest. */
  const modeConfigsFromView = useCallback(
    (config: Record<string, unknown>): ModeConfigsState =>
      Object.fromEntries(
        GENERIC_MODE_CONFIG_KEYS.map((key) => [
          key,
          (normalizeModeConfig(key, config[key]) as Record<string, unknown>) ??
            null,
        ])
      ),
    []
  );

  const setGalleryFromUI = useCallback(
    (gallery: TableGalleryViewConfig | undefined) => {
      const hasGalleryValues = Boolean(
        gallery && Object.keys(gallery).length > 0
      );
      if (hasGalleryValues && gallery) {
        setGalleryParam(gallery);
        return;
      }

      setGalleryParam(null);
    },
    [setGalleryParam]
  );

  // Handler for column pinning changes from UI
  const setPinningFromUI = useCallback(
    (pinning: { left: string[]; right: string[] }) => {
      queueUrlUpdate(setPinningParam, pinning);
    },
    [queueUrlUpdate, setPinningParam]
  );

  const getCurrentViewConfig = useCallback((): TableViewConfig => {
    return createTableViewConfigSnapshot({
      density: densityOverride ?? defaultDensity,
      footerCalculationsVisible,
      advancedFiltersParam: (advancedFiltersParam ||
        []) as AdvancedFiltersState,
      displayModeParam:
        normalizeDisplayMode(displayModeParam) ?? resolvedDefaultDisplayMode,
      filtersParam: (filtersParam || []) as ColumnFiltersState,
      globalSearchParam: globalSearchParam || "",
      ganttParam: normalizeGanttView({ ...defaultGantt, ...ganttParam }),
      galleryParam: (galleryParam || {}) as TableGalleryViewConfig,
      groupingParam: resolvedGroupingParam,
      kanbanParam: resolvedKanbanCardParam,
      kanbanGroupByParam: kanbanGroupByParam || "",
      modeConfigsParam: modeConfigs,
      orderParam: (orderParam || []) as string[],
      pageSizeParam: shownPageSizeParam || defaultPageSizeParam,
      pinningParam: normalizeColumnPinning(
        pinningParam as ColumnPinningState | undefined
      ),
      sizingParam: normalizeColumnSizing(sizingParam),
      sortParam: (sortParam || []) as SortingState,
      visibilityParam: (visibilityParam || {}) as VisibilityState,
    });
  }, [
    densityOverride,
    footerCalculationsVisible,
    defaultDensity,
    defaultGantt,
    advancedFiltersParam,
    defaultPageSizeParam,
    displayModeParam,
    filtersParam,
    ganttParam,
    galleryParam,
    modeConfigs,
    globalSearchParam,
    resolvedGroupingParam,
    kanbanGroupByParam,
    orderParam,
    shownPageSizeParam,
    pinningParam,
    sizingParam,
    resolvedDefaultDisplayMode,
    resolvedKanbanCardParam,
    sortParam,
    visibilityParam,
  ]);

  const applyViewConfig = useCallback(
    (
      config: TableViewConfig,
      options?: {
        viewId?: null | string;
        /** "push" for a user's choice: Back then returns to the state it replaced. */
        history?: "push";
      }
    ) => {
      // Invalidate pending search writes before restoring the saved configuration.
      store.set(resetVersionAtom, (version) => version + 1);
      if (options?.history) {
        batchHistory.current = options.history;
      }
      const nextPinning = normalizeColumnPinning(config.columnPinning) ?? {
        left: [],
        right: [],
      };
      const nextPageSize = normalizePageSize(config.pageSize);
      const normalizedConfig = normalizeTableViewConfig(config);
      // Legacy views inherit the catalogue density instead of the previous view.
      setDensity(normalizedConfig.density);
      setFooterCalculationsVisible(
        normalizedConfig.footerCalculationsVisible ?? true
      );

      queueUrlUpdate(setViewParam, options?.viewId ?? null);
      queueUrlUpdate(setHistoryIndexParam, "0");
      queueUrlUpdate(setSortParam, config.sorting ?? []);
      queueUrlUpdate(setFiltersParam, config.columnFilters ?? []);
      // Normalized: date rules as days, whatever an older view saved.
      queueUrlUpdate(
        setAdvancedFiltersParam,
        normalizedConfig.advancedFilters ?? []
      );
      queueUrlUpdate(setGlobalSearchParam, config.globalSearch || null);
      queueUrlUpdate(
        setDisplayModeParam,
        getDisplayModeUrlValue(config.displayMode ?? resolvedDefaultDisplayMode)
      );
      queueUrlUpdate(setKanbanParam, normalizedConfig.kanban || null);
      queueUrlUpdate(setKanbanGroupByParam, null);
      queueUrlUpdate(setGanttParam, config.gantt || null);
      queueUrlUpdate(setGalleryParam, config.gallery || null);
      queueUrlUpdate(
        setModeConfigsParam,
        modeConfigsFromView(config as Record<string, unknown>)
      );
      queueUrlUpdate(setPageParam, "0");
      queueUrlUpdate(
        setPageSizeParam,
        (nextPageSize ?? resolvedDefaultPageSize).toString()
      );
      queueUrlUpdate(setVisibilityParam, config.columnVisibility ?? {});
      queueUrlUpdate(setOrderParam, config.columnOrder ?? []);
      queueUrlUpdate(setSizingParam, normalizedConfig.columnSizing ?? {});
      queueUrlUpdate(setExpandedParam, {});
      queueUrlUpdate(setGroupingParam, normalizedConfig.grouping ?? []);
      queueUrlUpdate(setPinningParam, nextPinning);
    },
    [
      setDensity,
      setFooterCalculationsVisible,
      store,
      resetVersionAtom,
      queueUrlUpdate,
      getDisplayModeUrlValue,
      resolvedDefaultDisplayMode,
      resolvedDefaultPageSize,
      setAdvancedFiltersParam,
      setDisplayModeParam,
      setExpandedParam,
      setFiltersParam,
      setGanttParam,
      setGalleryParam,
      setModeConfigsParam,
      modeConfigsFromView,
      setGlobalSearchParam,
      setGroupingParam,
      setHistoryIndexParam,
      setKanbanGroupByParam,
      setKanbanParam,
      setOrderParam,
      setPageParam,
      setPageSizeParam,
      setPinningParam,
      setSizingParam,
      setSortParam,
      setViewParam,
      setVisibilityParam,
    ]
  );

  // Helper function to set URL parameter if value exists
  const setUrlParam = useCallback(
    (url: URL, paramName: string, value: unknown, condition?: boolean) => {
      if (condition === false) {
        return;
      }

      if (Array.isArray(value) && value.length > 0) {
        url.searchParams.set(
          paramName,
          encodeURIComponent(JSON.stringify(value))
        );
      } else if (
        typeof value === "object" &&
        value &&
        Object.keys(value).length > 0
      ) {
        url.searchParams.set(
          paramName,
          encodeURIComponent(JSON.stringify(value))
        );
      } else if (typeof value === "string" && value) {
        url.searchParams.set(paramName, value);
      }
    },
    []
  );

  // Helper function to set table-specific parameters
  const setTableParams = useCallback(
    (url: URL) => {
      setUrlParam(url, `${urlPrefix}-sort`, sortParam);
      setUrlParam(url, `${urlPrefix}-filters`, filtersParam);
      setUrlParam(url, `${urlPrefix}-advancedFilters`, advancedFiltersParam);
      setUrlParam(url, `${urlPrefix}-q`, globalSearchParam);
      setUrlParam(url, `${urlPrefix}-page`, pageParam);
      setUrlParam(
        url,
        `${urlPrefix}-pageSize`,
        pageSizeParam,
        pageSizeParam !== defaultPageSizeParam
      );
      setUrlParam(url, `${urlPrefix}-visibility`, storedVisibility);
      setUrlParam(url, `${urlPrefix}-order`, orderParam);
      setUrlParam(url, `${urlPrefix}-sizing`, sizingParam);
      setUrlParam(url, `${urlPrefix}-expanded`, expandedParam);
      setUrlParam(url, `${urlPrefix}-grouping`, resolvedGroupingParam);
      setUrlParam(url, `${urlPrefix}-display`, displayModeParam);
      url.searchParams.delete(`${urlPrefix}-kanbanGroupBy`);
      url.searchParams.delete(`${urlPrefix}-kanban`);
      setUrlParam(url, `${urlPrefix}-kanban`, resolvedKanbanCardParam);
      setUrlParam(
        url,
        `${urlPrefix}-gantt`,
        normalizeGanttView({ ...defaultGantt, ...ganttParam })
      );
      setUrlParam(url, `${urlPrefix}-gallery`, galleryParam);
      for (const key of GENERIC_MODE_CONFIG_KEYS) {
        setUrlParam(url, `${urlPrefix}-${key}`, modeConfigs[key]);
      }

      // Special case for pinning
      if (
        pinningParam &&
        (pinningParam.left?.length || pinningParam.right?.length)
      ) {
        setUrlParam(url, `${urlPrefix}-pinning`, pinningParam, true);
      }
    },
    [
      urlPrefix,
      sortParam,
      filtersParam,
      advancedFiltersParam,
      pageParam,
      pageSizeParam,
      defaultPageSizeParam,
      storedVisibility,
      orderParam,
      sizingParam,
      expandedParam,
      resolvedGroupingParam,
      displayModeParam,
      resolvedKanbanCardParam,
      ganttParam,
      defaultGantt,
      galleryParam,
      modeConfigs,
      globalSearchParam,
      pinningParam,
      setUrlParam,
    ]
  );

  // Create shareable URL with all parameters
  const createShareableUrl = useCallback(() => {
    if (typeof window === "undefined") {
      return "";
    }
    const url = new URL(window.location.href);

    // Add view and history parameters
    setUrlParam(url, urlKeys.view, viewParam);
    setUrlParam(url, urlKeys.historyIndex, historyIndexParam);

    // Add all table-specific parameters
    setTableParams(url);

    return url.toString();
  }, [viewParam, historyIndexParam, setUrlParam, setTableParams, urlKeys]);

  // Reset all URL state parameters
  const resetUrlState = useCallback(() => {
    if (isSyncing.current) {
      return;
    }

    try {
      isSyncing.current = true;
      setDensity(undefined);
      setFooterCalculationsVisible(true);
      store.set(resetVersionAtom, (version) => version + 1);
      // Reset all URL parameters
      setViewParam(null);
      setHistoryIndexParam("0");
      // Reset returns to the configured sort, as in the Vue edition.
      setSortParam(shouldSyncUrl ? null : defaultSorting);
      setFiltersParam([]);
      setAdvancedFiltersParam([]);
      setPageParam("0");
      setPageSizeParam(defaultPageSizeParam);
      setVisibilityParam({});
      setOrderParam([]);
      setSizingParam({});
      setExpandedParam({});
      setGroupingParam([]);
      setDisplayModeParam(null);
      setKanbanGroupByParam(null);
      setKanbanParam(null);
      setGalleryParam(null);
      setGanttParam(null);
      setModeConfigsParam(modeConfigsFromView({}));
      setGlobalSearchParam(null);
      setPinningParam({ left: [], right: [] });
    } finally {
      // Schedule after paint (SSR-safe)
      const schedule =
        typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function"
          ? window.requestAnimationFrame
          : (cb: FrameRequestCallback) =>
              setTimeout(cb, 0) as unknown as number;
      schedule(() => {
        isSyncing.current = false;
      });
    }
  }, [
    setDensity,
    setFooterCalculationsVisible,
    store,
    resetVersionAtom,
    setViewParam,
    setHistoryIndexParam,
    setSortParam,
    setFiltersParam,
    setAdvancedFiltersParam,
    setPageParam,
    setPageSizeParam,
    setVisibilityParam,
    setOrderParam,
    setSizingParam,
    setExpandedParam,
    setGroupingParam,
    setDisplayModeParam,
    setKanbanGroupByParam,
    setKanbanParam,
    setGalleryParam,
    setModeConfigsParam,
    modeConfigsFromView,
    setGanttParam,
    setGlobalSearchParam,
    setPinningParam,
    defaultPageSizeParam,
    defaultSorting,
    shouldSyncUrl,
  ]);

  // Get pagination state from URL parameters
  const pagination = useMemo(
    () => ({
      pageIndex: Number.parseInt(pageParam || "0", 10),
      pageSize: parsePositiveInt(shownPageSizeParam, resolvedDefaultPageSize),
    }),
    [pageParam, shownPageSizeParam, resolvedDefaultPageSize]
  );

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (batchTimeout.current !== null) {
        clearTimeout(batchTimeout.current);
      }
    };
  }, []);

  const normalizedSizing = useMemo(
    () => normalizeColumnSizing(sizingParam),
    [sizingParam]
  );

  return {
    // Utility functions
    applyViewConfig,
    createShareableUrl,
    getCurrentViewConfig,
    // Raw URL parameters
    advancedFiltersParam: advancedFiltersParam || EMPTY_ARRAY,
    displayModeParam:
      normalizeDisplayMode(displayModeParam) ?? resolvedDefaultDisplayMode,
    expandedParam,
    filtersParam: filtersParam || EMPTY_ARRAY,
    groupingParam: resolvedGroupingParam,
    ganttParam: normalizeGanttView({ ...defaultGantt, ...ganttParam }),
    setGanttFromUI: setGanttParam,
    galleryParam: (galleryParam || EMPTY_OBJECT) as TableGalleryViewConfig,
    listParam,
    modeConfigs,
    setModeConfigFromUI,
    historyIndexParam,
    kanbanParam: resolvedKanbanCardParam,
    kanbanGroupByParam: kanbanGroupByParam || "",
    orderParam: orderParam || EMPTY_ARRAY,
    pageParam: pageParam || "0",
    pageSizeParam: shownPageSizeParam || defaultPageSizeParam,
    // Processed state
    pagination,
    pinningParam,
    resetAdvancedFilters,
    resetFilters,

    resetUrlState,

    // Setter functions for UI components
    setAdvancedFiltersFromUI,
    setAdvancedFiltersParam,
    setColumnFiltersFromUI,
    setDisplayModeFromUI,
    setDisplayModeParam,
    setExpandedFromUI,
    setGlobalSearchFromUI,
    setGalleryFromUI,
    setKanbanFromUI,
    setListFromUI,
    // Raw setters (should generally not be used directly)
    setExpandedParam,
    setFiltersParam,
    setGroupingFromUI,
    setGroupingParam,
    setHistoryIndexParam,
    setKanbanGroupByFromUI,
    setKanbanGroupByParam,
    setKanbanParam,
    setGalleryParam,
    setModeConfigsParam,
    setOrderFromUI,
    setSizingFromUI,

    setOrderParam,
    setPageParam,
    setPageSizeParam,
    setPaginationFromUI,
    setPinningFromUI,
    setPinningParam,
    setSizingParam,
    setSorting,
    setSortParam,
    setViewParam,
    setVisibilityFromUI,
    setVisibilityParam,

    sortParam: sortParam || EMPTY_ARRAY,
    sizingParam: normalizedSizing,
    globalSearchParam: globalSearchParam || "",
    viewParam,
    visibilityParam: visibilityParam || EMPTY_OBJECT,
  };
}

// Helper function to ensure consistent property order in sorting objects
function _normalizeSortingObject(sort: { desc: boolean; id: string }) {
  // TanStack Table requires sorting objects to have 'id' property first, then 'desc'
  // eslint_disable-next-line perfectionist/sort-objects
  return { id: sort.id, desc: sort.desc };
}

type JotaiStore = ReturnType<typeof useStore>;

/**
 * Starts a table instance whose URL sync is off from a saved view, before its
 * first request: what selecting the view would write, in the instance's store.
 */
export function seedTableViewState(
  store: JotaiStore,
  tableId: string,
  view: { id?: null | string; config: TableViewConfig; pageIndex?: number },
  defaults: {
    density?: TableViewConfig["density"];
    displayMode?: TableDisplayMode;
    pageSize?: number;
  } = {}
): void {
  const defaultDisplayMode =
    normalizeDisplayMode(defaults.displayMode) ?? DEFAULT_DISPLAY_MODE;
  const input = view.config;
  const displayMode = input.displayMode ?? defaultDisplayMode;
  const kanbanLanes =
    displayMode === "kanban" && input.kanban?.groupBy
      ? [input.kanban.groupBy]
      : [];
  const config = normalizeTableViewConfig({
    displayMode,
    pageSize: normalizePageSize(defaults.pageSize),
    grouping: kanbanLanes,
    ...input,
    density: input.density ?? defaults.density ?? "medium",
    footerCalculationsVisible: input.footerCalculationsVisible ?? true,
  });
  store.set(tableDensityAtom(tableId), config.density);
  // The footer preference is stored per table: write it only when the view hides it.
  if (config.footerCalculationsVisible === false) {
    store.set(footerVisibleAtom(tableId), false);
  }
  const pageIndex = Math.max(0, Math.trunc(view.pageIndex ?? 0) || 0);
  store.set(localTableStateAtom(tableId), {
    ...viewStateChannels(config, view.id ?? null, defaultDisplayMode),
    page: String(pageIndex),
  });
}

/** What selecting a view writes in the state channels of a table without URL sync. */
function viewStateChannels(
  config: TableViewConfig,
  viewId: null | string,
  defaultDisplayMode: TableDisplayMode
): Record<string, unknown> {
  const modeSource = config as Record<string, unknown>;
  const displayMode = config.displayMode ?? defaultDisplayMode;
  return {
    view: viewId,
    historyIndex: "0",
    sort: config.sorting ?? [],
    filters: config.columnFilters ?? [],
    advancedFilters: config.advancedFilters ?? [],
    globalSearch: config.globalSearch || null,
    displayMode: displayMode === defaultDisplayMode ? null : displayMode,
    kanban: config.kanban || null,
    kanbanGroupBy: null,
    gantt: config.gantt || null,
    gallery: config.gallery || null,
    modeConfigs: Object.fromEntries(
      GENERIC_MODE_CONFIG_KEYS.map((key) => [
        key,
        (normalizeModeConfig(key, modeSource[key]) as
          | Record<string, unknown>
          | undefined) ?? null,
      ])
    ),
    page: "0",
    pageSize: normalizePageSize(config.pageSize).toString(),
    visibility: config.columnVisibility ?? {},
    order: config.columnOrder ?? [],
    sizing: config.columnSizing ?? {},
    expanded: {},
    grouping: config.grouping ?? [],
    pinning: normalizeColumnPinning(config.columnPinning) ?? {
      left: [],
      right: [],
    },
  };
}
