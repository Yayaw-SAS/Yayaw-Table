"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  CopyPlus,
  LayoutList,
  ListRestart,
  Save,
  SlidersHorizontal,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { StackMenu, StackMenuView } from "@/components/ui/custom/stack-menu";
import { cn } from "@/lib/utils";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import { useTableUrlState } from "../../hooks/use-table-url-state";
import {
  defaultTranslations,
  useTableActions as useProviderTableActions,
  useTranslations,
} from "../../providers/table-provider";
import {
  tableUrlKeys,
  useTableInstanceId,
  useTableStateSync,
} from "../../providers/table-state-sync-provider";
import { getTranslationOptimized } from "../../providers/translation-cache";
import type { TableDisplayMode } from "../../types/display-types";
import type {
  TableView,
  TableViewActions,
  TableViewConfig,
} from "../../types/view-types";
import { TableTooltip } from "../../utils/table-tooltip";
import { resolveInitialTableView } from "../../utils/table-view-favorite";
import {
  areTableViewConfigsEqual,
  resolveTableViewConfig,
} from "../../utils/table-view-state";
import { newViewDisplayConfig } from "../../utils/view-config";
import {
  createLocalTableViewActions,
  type LocalTableViewActions,
  readLocalTableViewOrder,
  storeLocalTableViewOrder,
} from "../../utils/table-view-storage";
import {
  formatViewMove,
  listedViewOrder,
  moveViewInOrder,
  orderViews,
  parseViewOrder,
  type ViewMoveDirection,
  type ViewMoves,
  viewMoves,
  viewPosition,
} from "../../utils/view-order";
import { resolveViewTabs, type ViewTabsConfig } from "../../utils/view-tabs";
import {
  DisplayModeRow,
  TableDisplayModeSwitcher,
} from "./table-display-mode-switcher";
import { TableViewTabs } from "./table-view-tabs";
import {
  SelectContent,
} from "../layers/layered-content";
import {
  DialogContent,
} from "../layers/layered-surfaces";

/**
 * The saved views of a table in the query cache (the toolbar reads names).
 * An instance (`instanceId`) keeps its own entry, seeded from its own
 * `initialViews`, under the table's: invalidating the table's key
 * (no `instanceId`) refreshes every instance of it.
 */
export const tableViewsQueryKey = (
  tableId: string,
  tableType: string,
  instanceId?: string
) =>
  instanceId
    ? (["tableViews", tableId, tableType, instanceId] as const)
    : (["tableViews", tableId, tableType] as const);

/** The favorite (default) view in the query cache, per instance like the views. */
export const tableViewFavoriteQueryKey = (
  tableId: string,
  tableType: string,
  instanceId?: string
) =>
  instanceId
    ? (["tableViewFavorite", tableId, tableType, instanceId] as const)
    : (["tableViewFavorite", tableId, tableType] as const);

export interface ViewMenuParts {
  trigger: ReactElement;
  selection: ReactNode;
  actions: ReactNode;
  /** The layout tiles, shown in the menu's "layout" screen. */
  layout?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMPTY_VIEW_CONFIG: TableViewConfig = {};
const NO_VIEWS: TableView[] = [];
/** Views listed before the menu offers a name filter. */
const VIEW_FILTER_THRESHOLD = 7;

type Translate = ReturnType<typeof useTranslations>["t"];

/** A view text, in English when the host's translations predate its key. */
function viewText(t: Translate, key: string): string {
  const translated = t(key);
  return translated === key
    ? getTranslationOptimized(defaultTranslations, key)
    : translated;
}

/** The name filter of the views menu, once there are many views. */
function viewFilterControl(
  count: number,
  value: string,
  onChange: (value: string) => void
) {
  return count > VIEW_FILTER_THRESHOLD ? { value, onChange } : undefined;
}

/**
 * The views menu: with tabs it only holds the view actions, otherwise the
 * list of views too. Hosts may still render it themselves.
 */
function renderViewsMenu({
  compact,
  currentViewLabel,
  parts,
  renderMenu,
  showTabs,
  t,
}: {
  compact: boolean;
  currentViewLabel: string;
  parts: ViewMenuParts;
  renderMenu?: (parts: ViewMenuParts) => ReactNode;
  showTabs: boolean;
  t: ReturnType<typeof useTranslations>["t"];
}) {
  if (renderMenu) {
    return renderMenu(parts);
  }
  return (
    <StackMenu
      asDropdown
      compact={compact}
      onOpenChange={parts.onOpenChange}
      open={parts.open}
      trigger={parts.trigger}
    >
      <StackMenuView
        name="main"
        title={showTabs ? currentViewLabel : t("views.tabs")}
      >
        {showTabs ? null : parts.selection}
        {parts.actions}
      </StackMenuView>
      {parts.layout ? (
        <StackMenuView name="layout" title={t("views.display.title")}>
          {parts.layout}
        </StackMenuView>
      ) : null}
    </StackMenu>
  );
}

function filterViews(views: TableView[], query: string): TableView[] {
  const needle = query.trim().toLocaleLowerCase();
  return needle
    ? views.filter((view) => view.name.toLocaleLowerCase().includes(needle))
    : views;
}

interface DataTableViewManagerProps {
  enabled?: boolean;
  compact?: boolean;
  defaultViewConfig?: TableViewConfig;
  displayLimitDefaults?: Parameters<typeof newViewDisplayConfig>[2];
  /** The host's `table.defaultView`, over `defaultViewConfig`. */
  hostDefaultView?: TableViewConfig;
  renderMenu?: (parts: ViewMenuParts) => ReactNode;
  defaultDensity?: TableViewConfig["density"];
  allowViewSave?: boolean;
  allowViewSharing?: boolean;
  className?: string;
  defaultDisplayMode?: TableDisplayMode;
  initialActiveViewId?: string;
  initialViews?: TableView[];
  /** The user's favorite view, known by the host; see `initialViewsLoaded`. */
  initialFavoriteViewId?: null | string;
  /**
   * `initialViews` are the saved views `list` returns, and
   * `initialFavoriteViewId` the favorite: neither loads on mount.
   */
  initialViewsLoaded?: boolean;
  tableId: string;
  tableType: string;
  /** Saved views as tabs on wide screens; see `table.viewTabs`. */
  tabs?: ViewTabsConfig;
  /** Layouts offered when creating a view from a tab. */
  displayModes?: TableDisplayMode[];
}

/** The host's views; empty ones only when they are the whole list. */
function seededViews(
  views: TableView[],
  loaded: boolean
): TableView[] | undefined {
  return loaded || views.length > 0 ? views : undefined;
}

/** The host's favorite is current, like its views (`initialViewsLoaded`). */
function seededFavorite(
  viewId: null | string | undefined,
  loaded: boolean
): { initialData?: { viewId: null | string }; staleTime?: number } {
  return loaded ? { initialData: { viewId: viewId ?? null }, staleTime: 5000 } : {};
}

function getViewErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

function getCurrentViewLabel({
  activeView,
  fallbackDefaultLabel,
  fallbackTemporaryLabel,
  viewParam,
}: {
  activeView?: TableView;
  fallbackDefaultLabel: string;
  fallbackTemporaryLabel: string;
  viewParam: null | string;
}): string {
  if (activeView) {
    return activeView.name;
  }

  if (viewParam) {
    return fallbackTemporaryLabel;
  }

  return fallbackDefaultLabel;
}

/**
 * What the URL asks of the table on arrival: a link that only names a saved
 * view (`?view=<id>`) opens that view; any other table key is state to keep.
 * Read once on mount, so the state the table writes itself right after
 * mounting (its column order) is not mistaken for a request.
 */
function readArrivalUrlState(
  tableId: string,
  instanceId?: string
): { hasState: boolean; viewId: null | string } {
  if (typeof window === "undefined") {
    return { hasState: false, viewId: null };
  }

  const keys = tableUrlKeys(tableId, instanceId);
  const searchParams = new URLSearchParams(window.location.search);
  const hasState = [...searchParams.keys()].some(
    (key) => key === keys.historyIndex || key.startsWith(`${keys.prefix}-`)
  );
  return { hasState, viewId: searchParams.get(keys.view) };
}

/**
 * The view the arrival asks for: one a link names with no other table state
 * (`?view=<id>`), else the host's `initialActiveViewId`. It does not depend on
 * the favorite. `arrivalAllowsView` is false once the URL carried table state
 * on arrival or another view was selected since.
 */
function useArrivalView({
  initialActiveViewId,
  instanceId,
  savedViews,
  shouldSyncUrl,
  tableId,
  viewParam,
}: {
  initialActiveViewId?: string;
  instanceId?: string;
  savedViews: TableView[];
  shouldSyncUrl: boolean;
  tableId: string;
  viewParam: null | string;
}): { arrivalAllowsView: boolean; explicitInitialView?: TableView } {
  const [arrivalUrl] = useState(() =>
    shouldSyncUrl
      ? readArrivalUrlState(tableId, instanceId)
      : { hasState: false, viewId: null }
  );
  if (arrivalUrl.hasState) {
    return { arrivalAllowsView: false };
  }
  const explicitInitialViewId = arrivalUrl.viewId ?? initialActiveViewId;
  const explicitInitialView =
    explicitInitialViewId === undefined
      ? undefined
      : savedViews.find((view) => view.id === explicitInitialViewId);
  return {
    // A link's view must exist; nothing else selected since arrival.
    arrivalAllowsView:
      viewParam === arrivalUrl.viewId &&
      (arrivalUrl.viewId === null || explicitInitialView !== undefined),
    explicitInitialView,
  };
}

/**
 * The host's view actions over the local ones. `setOrder` has no local action:
 * without the host's, the manager keeps the order in this browser.
 */
function mergeViewActions({
  fallbackActions,
  providedActions,
}: {
  fallbackActions: LocalTableViewActions;
  providedActions?: TableViewActions;
}): LocalTableViewActions & Pick<TableViewActions, "setOrder"> {
  return {
    getFavorite: providedActions?.getFavorite ?? fallbackActions.getFavorite,
    setFavorite: providedActions?.setFavorite ?? fallbackActions.setFavorite,
    create: providedActions?.create ?? fallbackActions.create,
    delete: providedActions?.delete ?? fallbackActions.delete,
    list: providedActions?.list ?? fallbackActions.list,
    update: providedActions?.update ?? fallbackActions.update,
    setOrder: providedActions?.setOrder,
  };
}

function ViewStatusIcons({
  view,
  favoriteViewId,
  t,
}: {
  view?: TableView;
  favoriteViewId?: string | null;
  t: ReturnType<typeof useTranslations>["t"];
}) {
  return (
    <>
      {(view?.id ?? null) === favoriteViewId && (
        <Star
          aria-label={t("views.favorite")}
          className="size-4 shrink-0 fill-current"
          role="img"
        />
      )}
      {view?.isGlobal && (
        <Users
          aria-label={t("views.dialog.save.global")}
          className="size-4 shrink-0"
          role="img"
        />
      )}
    </>
  );
}

function ViewAction({
  label,
  description,
  disabled,
  icon,
  onClick,
  pressed,
  destructive = false,
  compact = false,
}: {
  label: string;
  description?: string;
  disabled?: boolean;
  pressed?: boolean;
  icon: ReactNode;
  onClick: () => void | Promise<void>;
  destructive?: boolean;
  compact?: boolean;
}) {
  return (
    <TableTooltip label={description || label}>
      <Button
        aria-disabled={disabled || undefined}
        aria-label={label}
        aria-pressed={pressed}
        className={cn(
          "h-auto min-h-8 w-full justify-start gap-2 rounded-sm px-2 py-1.5 text-left font-normal",
          disabled && "text-muted-foreground opacity-60",
          destructive && "text-destructive"
        )}
        onClick={() => {
          if (!disabled) {
            onClick();
          }
        }}
        type="button"
        variant="ghost"
      >
        {icon}
        <span className="min-w-0 whitespace-normal">
          {label}
          {compact && description ? (
            <span className="mt-0.5 block text-muted-foreground text-xs">
              {description}
            </span>
          ) : null}
        </span>
      </Button>
    </TableTooltip>
  );
}

/**
 * "Move left" and "Move right" for the current view, "Move up" and "Move
 * down" where the menu lists the views. At an end the action stays focusable
 * but inactive, so the focus stays on it after a move.
 */
function ViewMoveActions({
  disabled,
  moves,
  onMove,
  t,
  vertical,
}: {
  disabled: boolean;
  /** No actions when undefined: the view keeps its place. */
  moves?: ViewMoves;
  onMove: (direction: ViewMoveDirection) => void | Promise<void>;
  t: Translate;
  vertical: boolean;
}) {
  if (!moves) {
    return null;
  }
  const PreviousIcon = vertical ? ArrowUp : ArrowLeft;
  const NextIcon = vertical ? ArrowDown : ArrowRight;
  return (
    <>
      <ViewAction
        disabled={disabled || !moves.previous}
        icon={<PreviousIcon aria-hidden="true" className="size-4 shrink-0" />}
        label={viewText(t, vertical ? "views.moveUp" : "views.moveLeft")}
        onClick={() => onMove("previous")}
      />
      <ViewAction
        disabled={disabled || !moves.next}
        icon={<NextIcon aria-hidden="true" className="size-4 shrink-0" />}
        label={viewText(t, vertical ? "views.moveDown" : "views.moveRight")}
        onClick={() => onMove("next")}
      />
    </>
  );
}

interface ViewShareOptionProps {
  canShareView: boolean;
  isSharedView: boolean;
  onSharedViewChange: (value: boolean) => void;
  t: ReturnType<typeof useTranslations>["t"];
}

function ViewShareOption({
  canShareView,
  isSharedView,
  onSharedViewChange,
  t,
}: ViewShareOptionProps) {
  if (!canShareView) {
    return null;
  }

  return (
    <label
      className="flex cursor-pointer items-start gap-3 rounded-md border p-3"
      htmlFor="table-view-shared"
    >
      <Checkbox
        checked={isSharedView}
        id="table-view-shared"
        onCheckedChange={(value) => {
          onSharedViewChange(Boolean(value));
        }}
      />
      <span className="font-medium">{t("views.dialog.save.global")}</span>
    </label>
  );
}

function ViewMenuActions({
  enabled,
  allowViewSave,
  activeView,
  compact,
  canUpdateActiveView,
  statusLabel,
  isActiveViewDirty,
  isMutating,
  canCreateView,
  canDeleteActiveView,
  viewParam,
  favoriteViewId,
  favoritePending,
  handleUpdateActiveView,
  openSaveDialog,
  handleToggleFavorite,
  moveActions,
  resetDisabled,
  resetView,
  handleDeleteActiveView,
  layout,
}: {
  enabled: boolean;
  allowViewSave: boolean;
  activeView: TableView | undefined;
  compact: boolean;
  canUpdateActiveView: boolean;
  statusLabel: string;
  isActiveViewDirty: boolean;
  isMutating: boolean;
  canCreateView: boolean;
  canDeleteActiveView: boolean;
  viewParam: string | null;
  favoriteViewId: string | null;
  favoritePending: boolean;
  handleUpdateActiveView: () => void | Promise<void>;
  openSaveDialog: () => void | Promise<void>;
  handleToggleFavorite: () => void | Promise<void>;
  /** Move left and right, after the favorite: both are the user's own. */
  moveActions: ReactNode;
  resetDisabled: boolean;
  resetView: () => void | Promise<void>;
  handleDeleteActiveView: () => void | Promise<void>;
  /** The current view's display mode, changed in place like any other setting. */
  layout: ReactNode;
}) {
  const { t } = useTranslations();
  let favoriteLabel = "views.setFavorite";
  if ((activeView?.id ?? null) === favoriteViewId) {
    favoriteLabel = activeView ? "views.removeFavorite" : "views.favorite";
  }
  return (
    <div className="space-y-1 border-t p-2">
      {layout}
      {enabled && allowViewSave && activeView ? (
        <ViewAction
          compact={compact}
          description={canUpdateActiveView ? statusLabel : t("views.readOnly")}
          disabled={!(canUpdateActiveView && isActiveViewDirty) || isMutating}
          icon={<Save className="size-4 shrink-0" />}
          label={t("views.saveChanges")}
          onClick={handleUpdateActiveView}
        />
      ) : null}
      {canCreateView ? (
        <ViewAction
          disabled={isMutating}
          icon={<CopyPlus className="size-4 shrink-0" />}
          label={activeView ? t("views.saveAs") : t("views.saveCurrent")}
          onClick={openSaveDialog}
        />
      ) : null}
      {enabled && (!viewParam || activeView) ? (
        <ViewAction
          disabled={isMutating || favoritePending}
          icon={<Star className="size-4 shrink-0" />}
          label={t(favoriteLabel)}
          onClick={handleToggleFavorite}
          pressed={(activeView?.id ?? null) === favoriteViewId}
        />
      ) : null}
      {moveActions}
      <ViewAction
        compact={compact}
        description={t(
          activeView
            ? "views.resetSavedDescription"
            : "views.resetDefaultDescription"
        )}
        disabled={resetDisabled}
        icon={<ListRestart className="size-4 shrink-0" />}
        label={t("views.reset")}
        onClick={resetView}
      />
      {canDeleteActiveView ? (
        <ViewAction
          destructive
          disabled={isMutating}
          icon={<Trash2 className="size-4 shrink-0" />}
          label={t("views.delete")}
          onClick={handleDeleteActiveView}
        />
      ) : null}
    </div>
  );
}

function renderViewTrigger({
  t,
  enabled,
  compact,
  isLoading,
  currentViewLabel,
  isActiveViewDirty,
  iconOnly,
}: {
  t: ReturnType<typeof useTranslations>["t"];
  enabled: boolean;
  compact: boolean;
  isLoading: boolean;
  currentViewLabel: string;
  isActiveViewDirty: boolean;
  /** Tabs name the view; the trigger only opens the settings. */
  iconOnly: boolean;
}) {
  if (iconOnly) {
    return (
      <TableTooltip label={t("views.viewActions")}>
        <Button
          aria-label={t("views.viewActions")}
          className="size-8 shrink-0 text-muted-foreground"
          disabled={isLoading}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ChevronDown aria-hidden="true" className="size-4" />
        </Button>
      </TableTooltip>
    );
  }
  if (compact) {
    // Phones keep the row for search: the icon opens the views, named for assistive tech.
    return (
      <TableTooltip label={`${t("views.current")}: ${currentViewLabel}`}>
        <Button
          aria-label={`${t("views.current")}: ${currentViewLabel}`}
          className="relative size-11 shrink-0"
          disabled={enabled && isLoading}
          size="icon"
          type="button"
          variant="outline"
        >
          <LayoutList aria-hidden="true" className="size-4" />
          {enabled && isActiveViewDirty ? (
            <output
              aria-label={t("views.modified")}
              className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary"
            />
          ) : null}
        </Button>
      </TableTooltip>
    );
  }
  return (
    <Button
      aria-label={t("views.current")}
      className="h-8 min-w-0 max-w-64 justify-between gap-2"
      disabled={enabled && isLoading}
      type="button"
      variant="outline"
    >
      <LayoutList aria-hidden="true" className="size-4 shrink-0" />
      <span className="truncate">{currentViewLabel}</span>
      {enabled && isActiveViewDirty ? (
        <output
          aria-label={t("views.modified")}
          className="size-2 shrink-0 rounded-full bg-primary"
        />
      ) : null}
      <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
    </Button>
  );
}

function renderViewSelection({
  t,
  enabled,
  isMutating,
  viewParam,
  favoriteViewId,
  savedViews,
  handleSelectDefaultView,
  handleSelectView,
  filter,
}: {
  /** Shown once there are many views. */
  filter?: { value: string; onChange: (value: string) => void };
  t: ReturnType<typeof useTranslations>["t"];
  enabled: boolean;
  isMutating: boolean;
  viewParam: string | null;
  favoriteViewId: string | null;
  savedViews: TableView[];
  handleSelectDefaultView: () => void;
  handleSelectView: (view: TableView) => void;
}) {
  return enabled ? (
    <div className="max-h-80 overflow-y-auto overscroll-contain border-b border-border pb-1">
      {filter ? (
        <Input
          aria-label={t("views.filterViews")}
          className="mb-1 h-8 text-sm"
          onChange={(event) => filter.onChange(event.target.value)}
          placeholder={t("views.filterViews")}
          value={filter.value}
        />
      ) : null}
      <Button
        className="h-8 w-full justify-start gap-2 rounded-sm px-2 font-normal"
        disabled={isMutating}
        onClick={handleSelectDefaultView}
        type="button"
        variant="ghost"
      >
        <Check
          aria-hidden="true"
          className={cn("size-4", viewParam && "invisible")}
        />
        <span className="min-w-0 flex-1 truncate text-left">
          {t("views.defaultView")}
        </span>
        <ViewStatusIcons favoriteViewId={favoriteViewId} t={t} />
      </Button>
      {savedViews.map((view) => (
        <Button
          aria-current={view.id === viewParam ? "true" : undefined}
          className="h-8 w-full justify-start gap-2 rounded-sm px-2 font-normal"
          disabled={isMutating}
          key={view.id}
          onClick={() => handleSelectView(view)}
          type="button"
          variant="ghost"
        >
          <Check
            aria-hidden="true"
            className={cn("size-4", view.id !== viewParam && "invisible")}
          />
          <span className="min-w-0 flex-1 truncate text-left">{view.name}</span>
          <ViewStatusIcons favoriteViewId={favoriteViewId} t={t} view={view} />
        </Button>
      ))}
    </div>
  ) : null;
}

function ManagerViewTabs({
  activeId,
  canCreate,
  defaultMode,
  dirty,
  disabled,
  onCreate,
  onSelectDefault,
  onSelectView,
  savedViews,
  settings,
  initialViews,
  t,
}: {
  activeId: string | null;
  canCreate: boolean;
  defaultMode: TableDisplayMode;
  dirty: boolean;
  disabled: boolean;
  onCreate: () => void;
  onSelectDefault: () => void;
  onSelectView: (view: TableView) => void;
  savedViews: TableView[];
  /** No tabs when undefined. */
  settings?: { maxVisible: number };
  initialViews: TableView[];
  t: ReturnType<typeof useTranslations>["t"];
}) {
  if (!settings) {
    return null;
  }
  const counts = new Map(initialViews.map((view) => [view.id, view.count]));
  return (
    <TableViewTabs
      activeId={activeId}
      canCreate={canCreate}
      defaultTab={{
        id: null,
        name: t("views.defaultView"),
        displayMode: defaultMode,
      }}
      dirty={dirty}
      disabled={disabled}
      labels={{
        tabs: t("views.tabs"),
        more: viewText(t, "views.more"),
        newView: t("views.newView"),
        modified: t("views.modified"),
      }}
      maxVisible={settings.maxVisible}
      onCreate={onCreate}
      onSelect={(id) => {
        const view = savedViews.find((item) => item.id === id);
        if (view) {
          onSelectView(view);
        } else {
          onSelectDefault();
        }
      }}
      views={savedViews.map((view) => ({
        id: view.id,
        name: view.name,
        displayMode: view.config.displayMode ?? defaultMode,
        count: counts.get(view.id) ?? view.count,
      }))}
    />
  );
}

/**
 * Apply a created view unless the table changed while saving; a view created
 * in another layout is always shown.
 */
function showsCreatedView(
  saved: TableViewConfig,
  current: TableViewConfig,
  latest: TableViewConfig
): boolean {
  return (
    saved.displayMode !== current.displayMode ||
    areTableViewConfigsEqual(latest, current)
  );
}

/** Tab settings when tabs replace the named view trigger, otherwise none. */
function visibleViewTabs({
  compact,
  enabled,
  tabs,
}: {
  compact: boolean;
  enabled: boolean;
  tabs?: ViewTabsConfig;
}) {
  if (!enabled || compact) {
    return;
  }
  return resolveViewTabs(tabs);
}

/** Layout of a view being saved, when the table offers several. */
function ViewLayoutField({
  displayModes,
  onChange,
  t,
  value,
}: {
  displayModes?: TableDisplayMode[];
  onChange: (mode: TableDisplayMode) => void;
  t: ReturnType<typeof useTranslations>["t"];
  value?: TableDisplayMode;
}) {
  if (!displayModes || displayModes.length <= 1) {
    return null;
  }
  return (
    <div className="space-y-2">
      <label className="font-medium" htmlFor="table-view-layout">
        {t("views.dialog.save.layout")}
      </label>
      <Select
        items={displayModes.map((mode) => ({
          value: mode,
          label: t(`views.display.${mode}`),
        }))}
        onValueChange={(mode) => {
          if (mode !== null) {
            onChange(mode);
          }
        }}
        value={value}
      >
        <SelectTrigger
          aria-label={t("views.dialog.save.layout")}
          className="w-full font-normal"
          id="table-view-layout"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false}>
          {displayModes.map((mode) => (
            <SelectItem key={mode} value={mode}>
              {t(`views.display.${mode}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function DataTableViewManager({
  enabled = true,
  compact = false,
  defaultViewConfig = EMPTY_VIEW_CONFIG,
  displayLimitDefaults,
  hostDefaultView,
  renderMenu,
  defaultDensity = "medium",
  allowViewSave = true,
  allowViewSharing = false,
  className,
  defaultDisplayMode,
  initialActiveViewId,
  initialViews = [],
  initialFavoriteViewId,
  initialViewsLoaded = false,
  tableId,
  tableType,
  tabs,
  displayModes,
}: DataTableViewManagerProps) {
  const { t } = useTranslations();
  const getTableActions = useProviderTableActions();
  const tableActions = useMemo(
    () => getTableActions?.(tableType),
    [getTableActions, tableType]
  );
  const fallbackViewActions = useMemo(() => createLocalTableViewActions(), []);
  const viewActions = useMemo(
    () =>
      mergeViewActions({
        fallbackActions: fallbackViewActions,
        providedActions: tableActions?.views,
      }),
    [fallbackViewActions, tableActions?.views]
  );
  const queryClient = useQueryClient();
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSharedView, setIsSharedView] = useState(false);
  const [viewName, setViewName] = useState("");
  const [dialogError, setDialogError] = useState<string>();
  const [inlineError, setInlineError] = useState<string>();
  const [isMutating, setIsMutating] = useState(false);
  const [newViewMode, setNewViewMode] = useState<TableDisplayMode>();
  const [viewFilter, setViewFilter] = useState("");
  const hasAppliedInitialViewRef = useRef(false);
  const deletedViewIds = useRef(new Set<string>());
  const shouldSyncUrl = useTableStateSync();
  const instanceId = useTableInstanceId();
  const { applyViewConfig, getCurrentViewConfig, viewParam, setViewParam } =
    useTableUrlState({
      defaultDensity,
      defaultGantt: defaultViewConfig.gantt,
      defaultDisplayMode,
      defaultPageSize: defaultViewConfig.pageSize,
      tableId,
    });
  const viewQueryKey = useMemo(
    () => tableViewsQueryKey(tableId, tableType, instanceId),
    [instanceId, tableId, tableType]
  );
  // Every instance of the table lists the same saved views: a change one
  // makes refreshes the others.
  const sourceViewsKey = useMemo(
    () => tableViewsQueryKey(tableId, tableType),
    [tableId, tableType]
  );
  // The host keeps the user's order with `setOrder` (and `list` answers
  // with it); otherwise this browser keeps it.
  const hostKeepsOrder = Boolean(viewActions.setOrder);

  const {
    data: savedViews = NO_VIEWS,
    isLoading,
    isFetching,
  } = useQuery({
    // Empty bootstrap data must still load persisted local or remote views,
    // unless the host says they are the whole list.
    enabled,
    initialData: seededViews(initialViews, initialViewsLoaded),
    queryFn: async () => {
      const result = await viewActions.list({ tableId, tableType });
      if ("error" in result && typeof result.error === "string") {
        throw new Error(result.error);
      }
      const views = [
        ...new Map(
          [...initialViews, ...(result.data ?? [])]
            .filter((view) => !deletedViewIds.current.has(view.id))
            .map((view) => [view.id, view])
        ).values(),
      ];
      const order = listedViewOrder(result, hostKeepsOrder);
      return order ? orderViews(views, order) : views;
    },
    queryKey: viewQueryKey,
    staleTime: 5000,
  });

  const orderQueryKey = useMemo(
    () => ["tableViewOrder", tableId, tableType],
    [tableId, tableType]
  );
  // Read after mounting, so server-rendered tabs hydrate in the list order.
  const localOrderQuery = useQuery({
    enabled: enabled && !hostKeepsOrder,
    queryKey: orderQueryKey,
    queryFn: () => readLocalTableViewOrder({ tableId, tableType }) ?? null,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const orderedViews = useMemo(
    () =>
      orderViews(savedViews, hostKeepsOrder ? undefined : localOrderQuery.data),
    [hostKeepsOrder, localOrderQuery.data, savedViews]
  );
  const [moveAnnouncement, setMoveAnnouncement] = useState("");

  const favoriteQueryKey = useMemo(
    () => tableViewFavoriteQueryKey(tableId, tableType, instanceId),
    [instanceId, tableId, tableType]
  );
  const favoriteQuery = useQuery({
    enabled,
    queryKey: favoriteQueryKey,
    queryFn: async () => {
      const result = await viewActions.getFavorite({ tableId, tableType });
      if (!(result.success && result.data) || result.error) {
        throw new Error(result.error || t("views.favoriteError"));
      }
      return result.data;
    },
    retry: false,
    ...seededFavorite(initialFavoriteViewId, initialViewsLoaded),
  });
  // An inaccessible favorite has the same UI fallback as an absent preference.
  const favoriteViewId =
    savedViews.find((view) => view.id === favoriteQuery.data?.viewId)?.id ??
    null;

  const resolveView = useCallback(
    (input: TableViewConfig) =>
      resolveTableViewConfig(input, {
        config: defaultViewConfig,
        density: defaultDensity,
        displayMode: defaultDisplayMode,
      }),
    [defaultDensity, defaultDisplayMode, defaultViewConfig]
  );
  // The built-in "Default view": the catalogue's defaults, then the host's.
  const defaultView = useMemo(
    () => ({ ...defaultViewConfig, ...hostDefaultView }),
    [defaultViewConfig, hostDefaultView]
  );
  const currentConfig = useMemo(
    () => resolveView(getCurrentViewConfig()),
    [getCurrentViewConfig, resolveView]
  );
  // Save requests capture a snapshot; edits made while awaiting the server remain local.
  const latestConfig = useRef(currentConfig);
  latestConfig.current = currentConfig;
  const activeView = useMemo(
    () => savedViews.find((view) => view.id === viewParam),
    [savedViews, viewParam]
  );
  const isActiveViewDirty = Boolean(
    activeView &&
      !areTableViewConfigsEqual(currentConfig, resolveView(activeView.config))
  );
  const canUpdateActiveView = Boolean(
    enabled &&
      allowViewSave &&
      activeView &&
      !activeView.isSystem &&
      activeView.canEdit !== false &&
      viewActions.update
  );
  const canDeleteActiveView = Boolean(
    enabled &&
      allowViewSave &&
      activeView &&
      !activeView.isSystem &&
      activeView.canDelete !== false &&
      viewActions.delete
  );
  const canCreateView = enabled && allowViewSave && Boolean(viewActions.create);
  const canShareView = canCreateView && allowViewSharing;
  const currentViewLabel = getCurrentViewLabel({
    activeView,
    fallbackDefaultLabel: t("views.defaultView"),
    fallbackTemporaryLabel: t("views.temporary_view"),
    viewParam,
  });
  const initialConfigRef = useRef(currentConfig);
  const { arrivalAllowsView, explicitInitialView } = useArrivalView({
    initialActiveViewId,
    instanceId,
    savedViews,
    shouldSyncUrl,
    tableId,
    viewParam,
  });
  const canApplyInitialView =
    enabled && !hasAppliedInitialViewRef.current && arrivalAllowsView;
  const preferredInitialViewId = resolveInitialTableView(
    savedViews,
    initialActiveViewId,
    favoriteViewId
  )?.id;

  useEffect(() => {
    // Both wait for the saved views (persisted records win over seeds); only
    // the favorite waits for the preference. A view the link or the host
    // names does not depend on it.
    // Without saved views, only the host's default view applies.
    const waiting =
      enabled &&
      (isFetching ||
        isLoading ||
        (explicitInitialView === undefined &&
          (favoriteQuery.isFetching || favoriteQuery.isPending)));
    if (waiting || hasAppliedInitialViewRef.current) {
      return;
    }

    // Defaults are an arrival preference, never a response to later user edits.
    hasAppliedInitialViewRef.current = true;
    if (
      !(
        arrivalAllowsView &&
        areTableViewConfigsEqual(initialConfigRef.current, currentConfig)
      )
    ) {
      return;
    }
    const initialView = canApplyInitialView
      ? (explicitInitialView ??
        savedViews.find((view) => view.id === preferredInitialViewId))
      : undefined;
    if (initialView) {
      applyViewConfig(resolveView(initialView.config), {
        viewId: initialView.id,
      });
    } else if (hostDefaultView) {
      applyViewConfig(resolveView(defaultView));
    }
  }, [
    applyViewConfig,
    arrivalAllowsView,
    canApplyInitialView,
    currentConfig,
    defaultView,
    enabled,
    hostDefaultView,
    explicitInitialView,
    favoriteQuery.isPending,
    favoriteQuery.isFetching,
    isLoading,
    isFetching,
    preferredInitialViewId,
    resolveView,
    savedViews,
  ]);

  const refreshViews = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: sourceViewsKey,
    });
  }, [queryClient, sourceViewsKey]);

  const handleSelectDefaultView = useCallback(() => {
    hasAppliedInitialViewRef.current = true;
    setInlineError(undefined);
    applyViewConfig(resolveView(defaultView), { history: "push" });
    setMenuOpen(false);
  }, [applyViewConfig, defaultView, resolveView]);

  const handleSelectView = useCallback(
    (view: TableView) => {
      hasAppliedInitialViewRef.current = true;
      setInlineError(undefined);
      applyViewConfig(resolveView(view.config), {
        viewId: view.id,
        history: "push",
      });
      setMenuOpen(false);
    },
    [applyViewConfig, resolveView]
  );

  const handleToggleFavorite = async (): Promise<void> => {
    if ((!activeView && viewParam) || isMutating || favoriteQuery.isPending) {
      return;
    }
    const viewId =
      activeView && activeView.id !== favoriteViewId ? activeView.id : null;
    // The built-in default represents no personal override; its filled star is stable.
    if (!activeView && favoriteViewId === null && !favoriteQuery.error) {
      return;
    }
    setIsMutating(true);
    setInlineError(undefined);
    try {
      // A stale preference refetch must not replace the result of this write.
      await queryClient.cancelQueries({ queryKey: favoriteQueryKey });
      const result = await viewActions.setFavorite(viewId, {
        tableId,
        tableType,
      });
      if (!result.success || result.error) {
        throw new Error(result.error || t("views.favoriteError"));
      }
      queryClient.setQueryData(favoriteQueryKey, result.data ?? { viewId });
    } catch (error) {
      setInlineError(getViewErrorMessage(error, t("views.favoriteError")));
    } finally {
      setIsMutating(false);
    }
  };

  /** Keeps a new order with the host's `setOrder`, else in this browser. */
  const persistViewOrder = async (viewIds: string[]): Promise<string[]> => {
    const context = { tableId, tableType };
    const failure = viewText(t, "views.orderError");
    if (!viewActions.setOrder) {
      if (!storeLocalTableViewOrder(context, viewIds)) {
        throw new Error(failure);
      }
      queryClient.setQueryData(orderQueryKey, viewIds);
      return viewIds;
    }
    // A stale list refetch must not replace the result of this write.
    await queryClient.cancelQueries({ queryKey: sourceViewsKey });
    const result = await viewActions.setOrder({ ...context, viewIds });
    if (!result.success || result.error) {
      throw new Error(result.error || failure);
    }
    const order = parseViewOrder(result.data?.viewIds) ?? viewIds;
    queryClient.setQueriesData<TableView[]>(
      { queryKey: sourceViewsKey },
      (views) => views && orderViews(views, order)
    );
    return order;
  };

  const activeViewMoves = viewMoves(orderedViews, activeView?.id);
  /** Moves the current view one step, keeps the new order and announces it. */
  const handleMoveActiveView = async (
    direction: ViewMoveDirection
  ): Promise<void> => {
    const viewIds =
      activeView && moveViewInOrder(orderedViews, activeView.id, direction);
    if (!(activeView && viewIds) || isMutating) {
      return;
    }
    setIsMutating(true);
    setInlineError(undefined);
    try {
      const order = await persistViewOrder(viewIds);
      const place = viewPosition(
        orderViews(orderedViews, order),
        activeView.id
      );
      if (place) {
        setMoveAnnouncement(
          formatViewMove(viewText(t, "views.moved"), {
            name: activeView.name,
            ...place,
          })
        );
      }
    } catch (error) {
      setInlineError(
        getViewErrorMessage(error, viewText(t, "views.orderError"))
      );
    } finally {
      setIsMutating(false);
    }
  };

  const openSaveDialog = useCallback(() => {
    if (!canCreateView) {
      return;
    }

    setDialogError(undefined);
    setIsSharedView(false);
    setViewName("");
    setNewViewMode(currentConfig.displayMode);
    setMenuOpen(false);
    setIsSaveDialogOpen(true);
  }, [canCreateView, currentConfig.displayMode]);

  const handleCreateView = useCallback(async () => {
    const trimmedName = viewName.trim();
    if (!trimmedName) {
      setDialogError(t("views.dialog.save.namePlaceholder"));
      return;
    }

    setIsMutating(true);
    setDialogError(undefined);
    // A view created from a tab may use another layout than the current one.
    const config = newViewDisplayConfig(currentConfig, newViewMode, displayLimitDefaults);
    try {
      const result = await viewActions.create({
        config,
        isGlobal: canShareView ? isSharedView : false,
        name: trimmedName,
        tableId,
        tableType,
      });
      if (!(result.success && result.data)) {
        setDialogError(result.error || t("views.notifications.error.create"));
        return;
      }

      if (showsCreatedView(config, currentConfig, latestConfig.current)) {
        applyViewConfig(resolveView(result.data.config), {
          viewId: result.data.id,
        });
      } else {
        setViewParam(result.data.id);
      }
      await refreshViews();
      setIsSaveDialogOpen(false);
      setViewName("");
      toast.success(t("views.notifications.created"));
    } catch (error) {
      setDialogError(
        getViewErrorMessage(error, t("views.notifications.error.create"))
      );
    } finally {
      setIsMutating(false);
    }
  }, [
    applyViewConfig,
    canShareView,
    currentConfig,
    displayLimitDefaults,
    isSharedView,
    newViewMode,
    refreshViews,
    resolveView,
    setViewParam,
    tableId,
    tableType,
    t,
    viewActions,
    viewName,
  ]);

  const handleUpdateActiveView = useCallback(async () => {
    if (!(activeView && canUpdateActiveView)) {
      return;
    }

    setIsMutating(true);
    setInlineError(undefined);
    try {
      const result = await viewActions.update(activeView.id, {
        config: currentConfig,
        name: activeView.name,
        tableId,
        tableType,
      });
      if (!(result.success && result.data)) {
        setInlineError(result.error || t("views.notifications.error.update"));
        return;
      }

      if (areTableViewConfigsEqual(latestConfig.current, currentConfig)) {
        applyViewConfig(resolveView(result.data.config), {
          viewId: result.data.id,
        });
      } else {
        setViewParam(result.data.id);
      }
      await refreshViews();
      toast.success(t("views.notifications.updated"));
    } catch (error) {
      setInlineError(
        getViewErrorMessage(error, t("views.notifications.error.update"))
      );
    } finally {
      setIsMutating(false);
    }
  }, [
    activeView,
    applyViewConfig,
    canUpdateActiveView,
    currentConfig,
    refreshViews,
    resolveView,
    setViewParam,
    tableId,
    tableType,
    t,
    viewActions,
  ]);

  const handleDeleteActiveView = useCallback(async () => {
    if (!(activeView && canDeleteActiveView)) {
      return;
    }

    setIsMutating(true);
    setInlineError(undefined);
    try {
      const result = await viewActions.delete(activeView.id, {
        tableId,
        tableType,
      });
      if (!result.success) {
        setInlineError(result.error || t("views.notifications.error.delete"));
        return;
      }

      deletedViewIds.current.add(activeView.id);
      applyViewConfig(resolveView(defaultView));
      await refreshViews();
      toast.success(t("views.notifications.deleted"));
    } catch (error) {
      setInlineError(
        getViewErrorMessage(error, t("views.notifications.error.delete"))
      );
    } finally {
      setIsMutating(false);
    }
  }, [
    activeView,
    canDeleteActiveView,
    applyViewConfig,
    resolveView,
    defaultView,
    refreshViews,
    tableId,
    tableType,
    t,
    viewActions,
  ]);

  const resetView = () => {
    applyViewConfig(resolveView(activeView?.config ?? defaultView), {
      viewId: activeView?.id,
      history: "push",
    });
  };
  const resetDisabled =
    isMutating ||
    (activeView
      ? !isActiveViewDirty
      : areTableViewConfigsEqual(
          currentConfig,
          resolveView(defaultView)
        ));
  const statusLabel = isActiveViewDirty
    ? t("views.modified")
    : t("views.upToDate");
  const tabSettings = visibleViewTabs({
    compact,
    enabled,
    tabs,
  });
  const showTabs = Boolean(tabSettings);
  const parts: ViewMenuParts = {
    open: menuOpen,
    onOpenChange: setMenuOpen,
    trigger: renderViewTrigger({
      t,
      enabled,
      compact,
      isLoading,
      currentViewLabel,
      isActiveViewDirty,
      iconOnly: showTabs,
    }),
    layout: (
      <TableDisplayModeSwitcher
        className="p-2"
        defaultDisplayMode={defaultDisplayMode}
        displayModes={displayModes}
        tableId={tableId}
      />
    ),
    selection: renderViewSelection({
      t,
      enabled,
      isMutating,
      viewParam,
      favoriteViewId,
      savedViews: filterViews(orderedViews, viewFilter),
      handleSelectDefaultView,
      handleSelectView,
      filter: viewFilterControl(savedViews.length, viewFilter, setViewFilter),
    }),
    actions: (
      <ViewMenuActions
        activeView={activeView}
        allowViewSave={allowViewSave}
        canCreateView={canCreateView}
        canDeleteActiveView={canDeleteActiveView}
        canUpdateActiveView={canUpdateActiveView}
        compact={compact}
        enabled={enabled}
        favoritePending={favoriteQuery.isPending}
        favoriteViewId={favoriteViewId}
        handleDeleteActiveView={handleDeleteActiveView}
        handleToggleFavorite={handleToggleFavorite}
        handleUpdateActiveView={handleUpdateActiveView}
        isActiveViewDirty={isActiveViewDirty}
        isMutating={isMutating}
        layout={
          <DisplayModeRow
            defaultDisplayMode={defaultDisplayMode}
            displayModes={displayModes}
            tableId={tableId}
          />
        }
        moveActions={
          <ViewMoveActions
            disabled={isMutating}
            moves={activeViewMoves}
            onMove={handleMoveActiveView}
            t={t}
            vertical={!showTabs}
          />
        }
        openSaveDialog={openSaveDialog}
        resetDisabled={resetDisabled}
        resetView={resetView}
        statusLabel={statusLabel}
        viewParam={viewParam}
      />
    ),
  };
  // Without saved views the table only has its settings, on the right.
  if (!enabled) {
    return null;
  }
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-1">
        <ManagerViewTabs
            activeId={viewParam}
            canCreate={canCreateView}
            defaultMode={
              defaultViewConfig.displayMode ?? defaultDisplayMode ?? "table"
            }
            dirty={isActiveViewDirty}
            disabled={isMutating}
            initialViews={initialViews}
            onCreate={openSaveDialog}
            onSelectDefault={handleSelectDefaultView}
            onSelectView={handleSelectView}
            savedViews={orderedViews}
            settings={tabSettings}
            t={t}
          />
        {renderViewsMenu({
          compact,
          currentViewLabel,
          parts,
          renderMenu,
          showTabs,
          t,
        })}
      </div>

      {/* Announces a move while the focus stays on the action. */}
      <output aria-live="polite" className="sr-only">
        {moveAnnouncement}
      </output>

      {(inlineError || favoriteQuery.error) && (
        <p className="max-w-[20rem] text-destructive text-xs" role="alert">
          {inlineError ||
            getViewErrorMessage(favoriteQuery.error, t("views.favoriteError"))}
        </p>
      )}

      <Dialog onOpenChange={setIsSaveDialogOpen} open={isSaveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("views.dialog.save.title")}</DialogTitle>
            <DialogDescription>
              {t("views.dialog.save.description")}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleCreateView().catch(() => {
                /* Error state is handled by the mutation branch. */
              });
            }}
          >
            <div className="space-y-2">
              <label className="font-medium" htmlFor="table-view-name">
                {t("views.dialog.save.name")}
              </label>
              <Input
                autoFocus
                id="table-view-name"
                onChange={(event) => {
                  setViewName(event.target.value);
                }}
                placeholder={t("views.dialog.save.namePlaceholder")}
                value={viewName}
              />
              {dialogError && (
                <p className="text-destructive text-sm">{dialogError}</p>
              )}
            </div>
            <ViewLayoutField
              displayModes={displayModes}
              onChange={setNewViewMode}
              t={t}
              value={newViewMode}
            />
            <ViewShareOption
              canShareView={canShareView}
              isSharedView={isSharedView}
              onSharedViewChange={setIsSharedView}
              t={t}
            />
            <DialogFooter>
              <Button
                disabled={isMutating}
                onClick={() => {
                  setIsSaveDialogOpen(false);
                }}
                type="button"
                variant="outline"
              >
                {t("actions.cancel")}
              </Button>
              <Button disabled={isMutating} type="submit">
                {isMutating
                  ? t("views.dialog.save.saving")
                  : t("views.dialog.save.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
