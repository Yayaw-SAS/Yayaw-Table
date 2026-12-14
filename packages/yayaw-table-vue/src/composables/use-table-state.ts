import {
  computed,
  onBeforeUnmount,
  onMounted,
  type Ref,
  ref,
  watch,
} from "vue";
import {
  lockedColumnOrder,
  lockedColumnPinning,
  lockedColumnVisibility,
} from "../column-locks";
import { createTableViewSnapshot } from "../core";
import { normalizeDateFilterRules } from "../date-filter-days";
import {
  GENERIC_MODE_CONFIG_KEYS,
  pickGenericModeSettings,
  resolveDisplayMode,
  resolveDisplayModes,
} from "../display-modes";
import { cloneFormValue } from "../form-runtime";
import { writeHistoryUrl } from "../history-url";
import { normalizeGanttView } from "../planning/engine";
import type { TableGanttViewConfig } from "../planning/types";
import {
  isTableDensity,
  normalizeColumnSizing,
  normalizeFilterEnvelope,
  normalizeViewAliases,
  positiveInteger,
  tableQueryKey,
} from "../table-contracts";
import type {
  AdvancedFiltersState,
  ColumnFiltersState,
  ColumnPinningState,
  ColumnVisibilityState,
  PaginationState,
  SortingState,
  TableConfig,
  TableDensity,
  TableDisplayMode,
  TableGalleryViewConfig,
  TableKanbanViewConfig,
  TableListViewConfig,
  TableRecord,
  TableViewConfig,
} from "../types";

const emptyAdvancedFilters = (): AdvancedFiltersState => ({
  filters: [],
  joinOperator: "and",
});
const emptyPinning = (): ColumnPinningState => ({
  left: ["select"],
  right: ["actions"],
});

const parseJson = <T>(value: string | null, fallback: T): T => {
  if (!value) {
    return fallback;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    try {
      return JSON.parse(decodeURIComponent(value)) as T;
    } catch {
      return fallback;
    }
  }
};

const serialize = (value: unknown): string => JSON.stringify(value);
const serializeEncoded = (value: unknown): string =>
  encodeURIComponent(JSON.stringify(value));

/**
 * Sets `value`, in the form `read` gives it, unless the ref already holds it:
 * equal as JSON once read the same way, as React compares its URL state. Vue
 * treats an equal new object as a change, and its deep watchers would load
 * the rows and every display mode again.
 */
const assignChanged = <T>(
  target: Ref<T>,
  value: T,
  read: (value: T) => T = (same) => same
): void => {
  const next = read(value);
  if (serialize(read(target.value)) !== serialize(next)) {
    target.value = next;
  }
};

/** Typing and other quick edits are written to the URL together after this pause. */
const URL_WRITE_DELAY_MS = 40;
/** Keys that may open a page before the pause ends; typing keeps its pause. */
const NAVIGATION_KEYS = new Set(["Enter", " "]);

export interface ViewHistoryOptions {
  history?: "push";
}

export interface TableStateRefs {
  search: Ref<string>;
  filters: Ref<ColumnFiltersState>;
  advancedFilters: Ref<AdvancedFiltersState>;
  sorting: Ref<SortingState>;
  visibility: Ref<ColumnVisibilityState>;
  order: Ref<string[]>;
  sizing: Ref<Record<string, number>>;
  grouping: Ref<string[]>;
  pinning: Ref<ColumnPinningState>;
  pagination: Ref<PaginationState>;
  /** The page size follows the table's height (auto page size): the URL does not pin it. */
  automaticPageSize: Ref<boolean>;
  displayMode: Ref<TableDisplayMode>;
  /** Modes this table offers (configured, with their renderer or planning session). */
  offeredDisplayModes: readonly TableDisplayMode[];
  density: Ref<TableDensity>;
  footerCalculationsVisible: Ref<boolean>;
  kanban: Ref<TableKanbanViewConfig>;
  gantt: Ref<TableGanttViewConfig>;
  gallery: Ref<TableGalleryViewConfig>;
  list: Ref<TableListViewConfig>;
  /** Settings of the modes the registry handles generically, keyed by config key. */
  modeConfigs: Ref<Record<string, Record<string, unknown>>>;
  columnDragEnabled: Ref<boolean>;
  activeViewId: Ref<string | undefined>;
  initialViewId?: string;
  hasInitialTableUrlState: boolean;
  resolveView: (config: TableViewConfig) => TableViewConfig;
  snapshot: Readonly<Ref<TableViewConfig>>;
  /** `history: "push"` for a user's choice: Back then returns to the state it replaced. */
  applyView: (
    config: TableViewConfig,
    viewId?: string,
    options?: ViewHistoryOptions
  ) => void;
  /** The settings "Default view" and its reset apply (`table.defaultView` over the catalogue's defaults). */
  defaultView: () => TableViewConfig;
  reset: (options?: ViewHistoryOptions) => void;
  resetFilters: () => void;
  shareableUrl: () => string;
}

export const useTableState = <TData extends TableRecord>({
  config,
  syncUrl,
  initialActiveViewId,
  instanceId,
  planning = false,
  renderers,
  urlSearch,
}: {
  config: TableConfig<TData>;
  syncUrl: boolean;
  /**
   * The page's query string where there is no window (server rendering): the
   * server renders the URL's state, as the hydrating browser does.
   */
  urlSearch?: string;
  initialActiveViewId?: string;
  /** Scopes the URL keys: `<instanceId>-view`, `<instanceId>-…`. */
  instanceId?: string;
  /** Whether a planning session exists; without one, links asking for Gantt fall back. */
  planning?: boolean;
  /** Modes with an optional renderer installed, such as `calendar`. */
  renderers?: readonly string[];
}): TableStateRefs => {
  const tableId = config.id;
  const columnDragStorageKey = `${tableId}-column-drag-enabled`;
  // A scoped instance prefixes every URL key, `view` included, with its id.
  const urlPrefix = instanceId || tableId;
  const viewKey = instanceId ? `${instanceId}-view` : "view";
  const columnDndFeatureEnabled = config.table.enableColumnDnd !== false;
  const search = ref("");
  const filters = ref<ColumnFiltersState>([]);
  const advancedFilters = ref<AdvancedFiltersState>(emptyAdvancedFilters());
  const sorting = ref<SortingState>(config.columns.sort ?? []);
  /** The catalogue's visibility: a column shows only when `columns.visible` lists it. */
  const defaultVisibility = (): ColumnVisibilityState =>
    Object.fromEntries(
      config.columns.definitions.map((column) => [
        column.id,
        config.columns.visible.includes(column.id),
      ])
    );
  const visibility = ref<ColumnVisibilityState>(defaultVisibility());
  const order = ref([...config.columns.order]);
  const sizing = ref<Record<string, number>>({});
  const grouping = ref<string[]>([]);
  const pinning = ref<ColumnPinningState>(emptyPinning());
  const automaticPageSize = ref(false);
  const columnIds = config.columns.definitions.map((column) => column.id);
  const lockVisibility = (value: ColumnVisibilityState) =>
    lockedColumnVisibility(value, config.columns.mandatory);
  const lockOrder = (value: string[]) => lockedColumnOrder(value, columnIds);
  const lockedColumn = (id: string) => id === "select" || id === "actions";
  const lockPinning = (value: ColumnPinningState) =>
    lockedColumnPinning(value, columnIds, config.table.enableColumnPinning);
  watch(
    [visibility, order, pinning],
    () => {
      assignChanged(visibility, lockVisibility(visibility.value));
      assignChanged(order, lockOrder(order.value));
      assignChanged(pinning, lockPinning(pinning.value));
    },
    { deep: true, immediate: true, flush: "sync" }
  );
  const pagination = ref<PaginationState>({
    pageIndex: 0,
    pageSize: config.table.defaultPageSize,
  });
  // Keep toolbar choices local to this instance without mutating shared configuration.
  const densityOverride = ref<TableDensity>();
  const footerCalculationsVisible = ref(true);
  const density = computed({
    get: () => densityOverride.value ?? config.table.density,
    set: (value: TableDensity) => {
      densityOverride.value = value;
    },
  });
  const displayMode = ref<TableDisplayMode>(
    config.table.defaultDisplayMode ?? "table"
  );
  const kanban = ref<TableKanbanViewConfig>({
    groupBy: config.table.kanban?.groupBy,
    titleColumn: config.table.kanban?.titleColumn,
    cardColumnIds: config.table.kanban?.cardColumnIds,
    showCardLabels: config.table.kanban?.showCardLabels,
  });
  const gantt = ref<TableGanttViewConfig>(
    normalizeGanttView(config.table.gantt)
  );
  const gallery = ref<TableGalleryViewConfig>({ ...config.table.gallery });
  // Settings of the modes the registry handles generically (`list`, …).
  const modeConfigs = ref<Record<string, Record<string, unknown>>>({
    ...pickGenericModeSettings(config.table),
  } as Record<string, Record<string, unknown>>);
  const list = computed<TableListViewConfig>({
    get: () => (modeConfigs.value.list ?? {}) as TableListViewConfig,
    set: (value) => {
      modeConfigs.value = {
        ...modeConfigs.value,
        list: value as Record<string, unknown>,
      };
    },
  });
  // The browser's preference is read on mount, so the server and the
  // hydrating browser render the configured default.
  const columnDragEnabled = ref(
    columnDndFeatureEnabled &&
      Boolean(config.table.enableColumnDragDropByDefault)
  );
  watch(columnDragEnabled, (enabled) => {
    const effectiveValue = columnDndFeatureEnabled && enabled;
    if (enabled !== effectiveValue) {
      columnDragEnabled.value = effectiveValue;
      return;
    }
    window.localStorage.setItem(columnDragStorageKey, String(effectiveValue));
  });
  const urlSource = (): string | undefined =>
    typeof window === "undefined" ? urlSearch : window.location.search;
  // Capture the incoming URL before this table starts writing its own state.
  const initialParams = new URLSearchParams((syncUrl && urlSource()) || "");
  const hasInitialTableUrlState = [...initialParams.keys()].some((key) =>
    key.startsWith(`${urlPrefix}-`)
  );
  const initialViewId =
    initialParams.get(viewKey) ??
    (hasInitialTableUrlState ? undefined : initialActiveViewId);
  const activeViewId = ref<string | undefined>(initialViewId);
  let hydrating = true;
  let urlTimer: ReturnType<typeof setTimeout> | undefined;
  // Set by a user's view choice until its URL is written.
  let pushHistory = false;
  const enabledFilters = (value: ColumnFiltersState): ColumnFiltersState =>
    config.table.enableColumnFilters ? value : [];
  const dateColumnIds = new Set(
    config.columns.definitions
      .filter((column) => column.type === "date")
      .map((column) => column.id)
  );
  // Date rules name calendar days: older links and views saved instants,
  // which read as the viewer's days.
  const enabledAdvancedFilters = (
    value: AdvancedFiltersState
  ): AdvancedFiltersState =>
    config.table.enableColumnFilters
      ? (normalizeDateFilterRules(normalizeFilterEnvelope(value), {
          isDateColumn: (columnId) => dateColumnIds.has(columnId),
        }) as unknown as AdvancedFiltersState)
      : emptyAdvancedFilters();
  const enabledGrouping = (value: string[]): string[] =>
    config.table.enableGrouping ? value : [];
  const enabledPinning = (value: ColumnPinningState): ColumnPinningState =>
    config.table.enableColumnPinning ? value : emptyPinning();
  const enabledSizing = (value: unknown): Record<string, number> =>
    config.table.enableColumnResizing
      ? normalizeColumnSizing(value, columnIds)
      : {};
  const offeredDisplayModes = resolveDisplayModes(config.table.displayModes, {
    columns: config.columns.definitions,
    planning,
    renderers,
  });
  const enabledDisplayMode = (requested?: TableDisplayMode): TableDisplayMode =>
    resolveDisplayMode({
      allowed: offeredDisplayModes,
      fallback: config.table.defaultDisplayMode,
      requested,
    });

  const snapshot = computed<TableViewConfig>(() => ({
    ...createTableViewSnapshot({
      density: density.value,
      footerCalculationsVisible: footerCalculationsVisible.value,
      globalSearch: search.value,
      columnFilters: enabledFilters(filters.value),
      columnPinning: enabledPinning(pinning.value),
      search: search.value,
      filters: enabledFilters(filters.value),
      advancedFilters: enabledAdvancedFilters(advancedFilters.value),
      sorting: sorting.value,
      columnVisibility: visibility.value,
      columnOrder: order.value,
      columnSizing: enabledSizing(sizing.value),
      displayMode: displayMode.value,
      kanban: kanban.value,
      gantt: gantt.value,
      gallery: gallery.value,
      ...modeConfigs.value,
      grouping: enabledGrouping(grouping.value),
      pinning: enabledPinning(pinning.value),
      pageSize: pagination.value.pageSize,
    }),
    // Empty grouping is intentional, even when a Kanban lane is configured.
    grouping: enabledGrouping(grouping.value),
  }));

  /** Per-mode settings without their own URL migrations. */
  const readModeSettings = (
    params: URLSearchParams,
    defaults: TableViewConfig
  ): void => {
    assignChanged(
      gantt,
      parseJson(params.get(`${urlPrefix}-gantt`), defaults.gantt ?? {}),
      normalizeGanttView
    );
    assignChanged(
      modeConfigs,
      Object.fromEntries(
        GENERIC_MODE_CONFIG_KEYS.map((key) => [
          key,
          parseJson(
            params.get(`${urlPrefix}-${key}`),
            (defaults[key] ?? {}) as Record<string, unknown>
          ),
        ])
      )
    );
    assignChanged(
      gallery,
      parseJson(params.get(`${urlPrefix}-gallery`), defaults.gallery ?? {})
    );
  };

  /** Kanban settings; the legacy `kanbanGroupBy` key names their lane. */
  const readKanban = (
    params: URLSearchParams,
    defaults: TableViewConfig
  ): TableKanbanViewConfig => {
    const value = parseJson<TableKanbanViewConfig>(
      params.get(`${urlPrefix}-kanban`),
      defaults.kanban ?? {}
    );
    return value.groupBy
      ? value
      : {
          ...value,
          groupBy:
            params.get(`${urlPrefix}-kanbanGroupBy`) ??
            config.table.kanban?.groupBy,
        };
  };

  /** Grouping; a Kanban link without one groups the rows by its lane. */
  const readGrouping = (
    params: URLSearchParams,
    mode: TableDisplayMode,
    lane: string | undefined
  ): string[] => {
    const kanbanLink =
      mode === "kanban" &&
      !params.has(`${urlPrefix}-grouping`) &&
      (params.has(`${urlPrefix}-kanban`) ||
        params.has(`${urlPrefix}-kanbanGroupBy`));
    return kanbanLink && lane
      ? [lane]
      : parseJson<string[]>(params.get(`${urlPrefix}-grouping`), []);
  };

  const fromUrl = (): void => {
    const source = syncUrl ? urlSource() : undefined;
    if (source === undefined) {
      hydrating = false;
      return;
    }
    const params = new URLSearchParams(source);
    const defaults = resolveView({});
    const arriving = hydrating;
    const mode = enabledDisplayMode(
      (params.get(`${urlPrefix}-display`) as TableDisplayMode | null) ??
        undefined
    );
    const kanbanView = readKanban(params, defaults);
    // Only what the URL changed: back or forward to the same state, or to
    // another column order, keeps the rows and the display modes loaded.
    assignChanged(search, params.get(`${urlPrefix}-q`) ?? "");
    assignChanged(
      filters,
      parseJson(params.get(`${urlPrefix}-filters`), []),
      enabledFilters
    );
    assignChanged(
      advancedFilters,
      parseJson(
        params.get(`${urlPrefix}-advancedFilters`),
        emptyAdvancedFilters()
      ),
      enabledAdvancedFilters
    );
    assignChanged(
      sorting,
      parseJson(params.get(`${urlPrefix}-sort`), config.columns.sort ?? [])
    );
    // A link carries only the columns it shows or hides differently from the defaults.
    assignChanged(
      visibility,
      {
        ...defaults.columnVisibility,
        ...parseJson(params.get(`${urlPrefix}-visibility`), {}),
      },
      lockVisibility
    );
    assignChanged(
      order,
      parseJson(params.get(`${urlPrefix}-order`), config.columns.order),
      lockOrder
    );
    assignChanged(
      sizing,
      parseJson(params.get(`${urlPrefix}-sizing`), {}),
      enabledSizing
    );
    assignChanged(
      grouping,
      readGrouping(params, mode, kanbanView.groupBy),
      enabledGrouping
    );
    assignChanged(
      pinning,
      parseJson(params.get(`${urlPrefix}-pinning`), emptyPinning()),
      (value) => lockPinning(enabledPinning(value))
    );
    assignChanged(pagination, {
      pageIndex: Math.max(
        0,
        positiveInteger(params.get(`${urlPrefix}-page`), 0)
      ),
      pageSize: positiveInteger(
        params.get(`${urlPrefix}-pageSize`),
        config.table.defaultPageSize
      ),
    });
    assignChanged(displayMode, mode);
    assignChanged(kanban, kanbanView);
    readModeSettings(params, defaults);
    assignChanged(
      activeViewId,
      params.get(viewKey) ?? (arriving ? initialViewId : undefined)
    );
    hydrating = false;
    if (arriving) {
      // The table writes its state on arrival, even when the link set none.
      writeUrl();
    }
  };

  const serializedGrouping = computed(() =>
    grouping.value.length || kanban.value.groupBy
      ? serialize(grouping.value)
      : undefined
  );
  const serializePresent = (value: object): string | undefined =>
    Object.keys(value).length ? serialize(value) : undefined;
  // A user's view choice adds an entry: Back returns to the state it replaced.
  const writeHistory = (url: URL): void => {
    const push = pushHistory && url.href !== window.location.href;
    pushHistory = false;
    writeHistoryUrl(url, push ? "push" : "replace");
  };

  /**
   * The column settings a URL carries: only what differs from the defaults, without the locked columns the read adds
   * back. Links stay short, and no internal id (the `select` column) reaches the Referer of the page's requests.
   */
  const urlColumns = (): {
    visibility?: string;
    order?: string;
    pinning?: string;
  } => {
    const defaults = resolveView({});
    const own = (ids: string[] | undefined) =>
      (ids ?? []).filter((id) => !lockedColumn(id));
    const visibilityChanges = Object.entries(visibility.value).filter(
      ([id, shown]) =>
        !lockedColumn(id) && shown !== defaults.columnVisibility?.[id]
    );
    const ownOrder = serialize(own(order.value));
    const pinned = {
      left: own(pinning.value.left),
      right: own(pinning.value.right),
    };
    return {
      visibility: visibilityChanges.length
        ? serialize(Object.fromEntries(visibilityChanges))
        : undefined,
      order:
        ownOrder === serialize(own(defaults.columnOrder))
          ? undefined
          : ownOrder,
      pinning:
        pinned.left.length || pinned.right.length
          ? serializeEncoded(pinned)
          : undefined,
    };
  };
  const commitUrl = (): void => {
    const url = new URL(window.location.href);
    const set = (key: string, value: string | undefined): void =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
    set(`${urlPrefix}-q`, search.value || undefined);
    set(
      `${urlPrefix}-filters`,
      filters.value.length ? serialize(filters.value) : undefined
    );
    set(
      `${urlPrefix}-advancedFilters`,
      advancedFilters.value.filters.length
        ? serialize(advancedFilters.value)
        : undefined
    );
    set(
      `${urlPrefix}-sort`,
      sorting.value.length ? serialize(sorting.value) : undefined
    );
    const columns = urlColumns();
    set(`${urlPrefix}-visibility`, columns.visibility);
    set(`${urlPrefix}-order`, columns.order);
    set(
      `${urlPrefix}-sizing`,
      Object.keys(sizing.value).length ? serialize(sizing.value) : undefined
    );
    set(`${urlPrefix}-grouping`, serializedGrouping.value);
    set(`${urlPrefix}-pinning`, columns.pinning);
    set(
      `${urlPrefix}-page`,
      pagination.value.pageIndex
        ? String(pagination.value.pageIndex)
        : undefined
    );
    set(
      `${urlPrefix}-pageSize`,
      !automaticPageSize.value &&
        pagination.value.pageSize !== config.table.defaultPageSize
        ? String(pagination.value.pageSize)
        : undefined
    );
    set(
      `${urlPrefix}-display`,
      displayMode.value !== (config.table.defaultDisplayMode ?? "table")
        ? displayMode.value
        : undefined
    );
    set(`${urlPrefix}-kanban`, serializePresent(kanban.value));
    set(`${urlPrefix}-gantt`, serializePresent(gantt.value));
    set(`${urlPrefix}-gallery`, serializePresent(gallery.value));
    for (const key of GENERIC_MODE_CONFIG_KEYS) {
      set(
        `${urlPrefix}-${key}`,
        serializePresent(modeConfigs.value[key] ?? {})
      );
    }
    set(viewKey, activeViewId.value);
    writeHistory(url);
  };

  const writeUrl = (): void => {
    if (!syncUrl || hydrating || typeof window === "undefined") {
      return;
    }
    if (urlTimer) {
      clearTimeout(urlTimer);
    } else {
      // A press that may navigate (a row, a link, Enter) writes what is
      // pending first: the page it opens must not take the list's last
      // keystrokes with it, and Back returns to them.
      window.addEventListener("pointerdown", flushUrl, { capture: true });
      window.addEventListener("keydown", flushOnKey, { capture: true });
    }
    urlTimer = setTimeout(flushUrl, URL_WRITE_DELAY_MS);
  };
  /** Writes a pending URL now; nothing when none is waiting. */
  const flushUrl = (): void => {
    if (!urlTimer) {
      return;
    }
    dropPendingUrl();
    commitUrl();
  };
  const flushOnKey = (event: KeyboardEvent): void => {
    if (NAVIGATION_KEYS.has(event.key)) {
      flushUrl();
    }
  };
  /** Forgets a pending write, as when the table leaves the page. */
  const dropPendingUrl = (): void => {
    if (urlTimer) {
      clearTimeout(urlTimer);
      urlTimer = undefined;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("pointerdown", flushUrl, { capture: true });
      window.removeEventListener("keydown", flushOnKey, { capture: true });
    }
  };

  /** Resolve partial saved views against catalogue defaults, never the previously selected view. */
  const resolveView = (input: TableViewConfig): TableViewConfig => {
    const aliases = normalizeViewAliases(input);
    const globalSearch = String(aliases.globalSearch ?? "");
    const columnFilters = enabledFilters(
      aliases.columnFilters as ColumnFiltersState
    );
    const columnPinning = lockedColumnPinning(
      enabledPinning(aliases.columnPinning as ColumnPinningState),
      columnIds,
      config.table.enableColumnPinning
    );
    return cloneFormValue(
      createTableViewSnapshot({
        footerCalculationsVisible: input.footerCalculationsVisible ?? true,
        density: isTableDensity(input.density)
          ? input.density
          : config.table.density,
        globalSearch,
        search: globalSearch,
        columnFilters,
        filters: columnFilters,
        columnPinning,
        pinning: columnPinning,
        advancedFilters: enabledAdvancedFilters(
          normalizeFilterEnvelope(
            input.advancedFilters
          ) as unknown as AdvancedFiltersState
        ),
        sorting: input.sorting ?? config.columns.sort ?? [],
        // A column the view does not mention keeps its default, as a link does: a view saved before a
        // column existed, or one that lists only some columns, never shows a column hidden by default.
        columnVisibility: lockedColumnVisibility(
          { ...defaultVisibility(), ...input.columnVisibility },
          config.columns.mandatory
        ),
        columnOrder: lockedColumnOrder(
          input.columnOrder ?? config.columns.order,
          columnIds
        ),
        columnSizing: enabledSizing(input.columnSizing),
        displayMode: enabledDisplayMode(input.displayMode),
        kanban: input.kanban ?? {
          groupBy: config.table.kanban?.groupBy,
          titleColumn: config.table.kanban?.titleColumn,
          cardColumnIds: config.table.kanban?.cardColumnIds,
          showCardLabels: config.table.kanban?.showCardLabels,
        },
        gantt: normalizeGanttView(input.gantt ?? config.table.gantt),
        gallery: input.gallery ?? { ...config.table.gallery },
        ...Object.fromEntries(
          GENERIC_MODE_CONFIG_KEYS.map((key) => [
            key,
            input[key] ?? {
              ...(
                pickGenericModeSettings(config.table) as Record<
                  string,
                  object | undefined
                >
              )[key],
            },
          ])
        ),
        grouping: enabledGrouping(
          input.grouping ??
            (enabledDisplayMode(input.displayMode) === "kanban"
              ? (aliases.grouping as string[])
              : [])
        ),
        pageSize: positiveInteger(input.pageSize, config.table.defaultPageSize),
      })
    );
  };

  const applyView = (
    input: TableViewConfig,
    viewId?: string,
    options?: ViewHistoryOptions
  ): void => {
    const view = resolveView(input);
    densityOverride.value = view.density;
    footerCalculationsVisible.value = view.footerCalculationsVisible ?? true;
    search.value = view.search ?? "";
    filters.value = view.filters ?? [];
    advancedFilters.value = enabledAdvancedFilters(
      normalizeFilterEnvelope(
        view.advancedFilters
      ) as unknown as AdvancedFiltersState
    );
    sorting.value = view.sorting ?? [];
    visibility.value = view.columnVisibility ?? {};
    order.value = view.columnOrder ?? [];
    sizing.value = enabledSizing(view.columnSizing);
    displayMode.value = view.displayMode ?? "table";
    kanban.value = view.kanban ?? {};
    gantt.value = normalizeGanttView(view.gantt);
    gallery.value = view.gallery ?? {};
    modeConfigs.value = Object.fromEntries(
      GENERIC_MODE_CONFIG_KEYS.map((key) => [
        key,
        (view[key] ?? {}) as Record<string, unknown>,
      ])
    );
    grouping.value = view.grouping ?? [];
    pinning.value = view.pinning ?? emptyPinning();
    pagination.value = {
      pageIndex: 0,
      pageSize: view.pageSize ?? config.table.defaultPageSize,
    };
    activeViewId.value = viewId;
    if (options?.history) {
      pushHistory = true;
      // Written even when nothing changed, so the next write does not push.
      writeUrl();
    }
  };

  const resetFilters = (): void => {
    search.value = "";
    filters.value = [];
    advancedFilters.value = emptyAdvancedFilters();
    pagination.value = { ...pagination.value, pageIndex: 0 };
  };

  /** The built-in default view: the catalogue's defaults, then the host's `table.defaultView`. */
  const defaultView = (): TableViewConfig => ({
    sorting: config.columns.sort ?? [],
    columnVisibility: defaultVisibility(),
    columnOrder: config.columns.order,
    columnSizing: {},
    displayMode: config.table.defaultDisplayMode,
    pageSize: config.table.defaultPageSize,
    ...config.table.defaultView,
  });

  const reset = (options?: ViewHistoryOptions): void => {
    applyView(defaultView(), undefined, options);
  };

  const shareableUrl = (): string =>
    typeof window === "undefined" ? "" : window.location.href;

  watch(
    [
      search,
      filters,
      advancedFilters,
      sorting,
      visibility,
      order,
      sizing,
      grouping,
      pinning,
      pagination,
      displayMode,
      kanban,
      gantt,
      gallery,
      modeConfigs,
      activeViewId,
    ],
    writeUrl,
    { deep: true }
  );
  // A new query starts on the first page; repeating the current one keeps it,
  // as in React. Synchronous, so it runs while the URL is read: arrival keeps
  // the link's page, and `fromUrl` sets the page after the query on back and
  // forward.
  const queryKey = (): string =>
    [search.value, filters.value, advancedFilters.value, sorting.value]
      .map(tableQueryKey)
      .join("\n");
  let shownQuery = queryKey();
  watch(
    [search, filters, advancedFilters, sorting],
    () => {
      const query = queryKey();
      const isNewQuery = query !== shownQuery;
      shownQuery = query;
      if (isNewQuery && !hydrating && pagination.value.pageIndex !== 0) {
        pagination.value = { ...pagination.value, pageIndex: 0 };
      }
    },
    { deep: true, flush: "sync" }
  );
  // The URL is read during setup, so the server (from `urlSearch`) and the
  // hydrating browser render the same state before any request.
  const readAtSetup = syncUrl && urlSource() !== undefined;
  if (readAtSetup) {
    fromUrl();
  }
  onMounted(() => {
    const storedDrag = window.localStorage.getItem(columnDragStorageKey);
    if (storedDrag !== null) {
      columnDragEnabled.value =
        columnDndFeatureEnabled && storedDrag === "true";
    }
    window.localStorage.setItem(
      columnDragStorageKey,
      String(columnDragEnabled.value)
    );
    if (!readAtSetup) {
      fromUrl();
    }
    window.addEventListener("popstate", fromUrl);
  });
  onBeforeUnmount(() => {
    // By now the location may be another page's: a late write would land there.
    dropPendingUrl();
    if (typeof window !== "undefined") {
      window.removeEventListener("popstate", fromUrl);
    }
  });

  return {
    search,
    filters,
    advancedFilters,
    sorting,
    visibility,
    order,
    automaticPageSize,
    sizing,
    grouping,
    pinning,
    pagination,
    displayMode,
    offeredDisplayModes,
    density,
    footerCalculationsVisible,
    kanban,
    gantt,
    gallery,
    list,
    modeConfigs,
    columnDragEnabled,
    activeViewId,
    initialViewId,
    hasInitialTableUrlState,
    resolveView,
    snapshot,
    applyView,
    defaultView,
    reset,
    resetFilters,
    shareableUrl,
  };
};
