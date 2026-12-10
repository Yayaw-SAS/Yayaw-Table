/**
 * Types for table views
 * Defines the structure of saved table views
 */

import type { GenericModeViewConfigs } from "../utils/display-modes";
import type {
  ColumnFiltersState,
  ColumnPinningState,
  ColumnSizingState,
  SortingState,
  VisibilityState,
} from "@/components/ui/yayaw-table/tanstack";
import type {
  TableDisplayMode,
  TableGalleryViewConfig,
  TableKanbanViewConfig,
} from "./display-types";
import type { AdvancedFiltersState } from "./filter-types";

/**
 * Table view
 * Represents a saved view of the table
 */
export interface TableView {
  /** Optional badge for this saved view. The loader runs when its tab or menu item mounts. */
  count?: number | (() => Promise<number>);
  /** Host-resolved edit permission. Omission preserves the existing non-system behavior. */
  canEdit?: boolean;
  /** Host-resolved delete permission, independent from edit and personal favorites. */
  canDelete?: boolean;
  /**
   * View configuration
   */
  config: TableViewConfig;

  /**
   * Creation date
   */
  createdAt?: Date;

  /**
   * ID of the user who created the view
   */
  createdById: string;

  /**
   * Unique identifier for the view
   */
  id: string;

  /**
   * Whether the view is the default view
   * The default view is loaded when the table is first rendered
   */
  isDefault?: boolean;

  /**
   * Whether the view is shared within the application's organization scope.
   * The host must enforce membership and permissions in its persistence actions.
   */
  isGlobal?: boolean;

  /**
   * Whether the view is a system view
   * System views cannot be edited or deleted by users
   */
  isSystem?: boolean;

  /**
   * Display name for the view
   */
  name: string;

  /**
   * ID of the user who owns the view
   */
  ownerId?: null | string;

  /**
   * ID of the table this view belongs to
   */
  tableId: string;

  /**
   * Last update date
   */
  updatedAt?: Date;
}

/**
 * Table view configuration
 * Contains all state that can be saved in a view
 */
/** Generic per-mode settings (`list`, …) come from the display mode registry. */
export interface TableViewConfig
  extends GenericModeViewConfigs {
  gantt?: import("../planning/types").TableGanttViewConfig;
  /** Visibility of table footer calculations; legacy snapshots inherit the initial setting. */
  footerCalculationsVisible?: boolean;
  /** Row and header spacing restored when applying the view. */
  density?: import("./display-types").TableDensity;

  /**
   * Advanced filter rules
   */
  advancedFilters?: AdvancedFiltersState;

  /**
   * Column filters
   */
  columnFilters?: ColumnFiltersState;

  /**
   * Column order
   */
  columnOrder?: string[];

  /**
   * Pinned columns
   */
  columnPinning?: ColumnPinningState;

  /**
   * User-defined column widths
   */
  columnSizing?: ColumnSizingState;

  /**
   * Column visibility
   */
  columnVisibility?: VisibilityState;

  /**
   * Global search value
   */
  globalSearch?: string;

  /**
   * Display mode restored when applying the view.
   */
  displayMode?: TableDisplayMode;

  /**
   * Grouping column IDs
   */
  grouping?: string[];

  /**
   * Kanban-specific view state.
   */
  kanban?: TableKanbanViewConfig;

  /**
   * Gallery-specific view state.
   */
  gallery?: TableGalleryViewConfig;


  /**
   * Page size to restore when applying the view
   */
  pageSize?: number;

  /**
   * Sorting
   */
  sorting?: SortingState;
}

/**
 * Context passed to view persistence actions.
 */
export interface TableViewActionContext {
  /**
   * Stable table instance ID used for URL state
   */
  tableId: string;

  /**
   * Table catalogue key
   */
  tableType: string;
}

/**
 * Input used to create a saved view.
 */
export interface CreateTableViewInput extends TableViewActionContext {
  /**
   * View configuration to persist
   */
  config: TableViewConfig;

  /**
   * Whether the view should become the default view
   */
  isDefault?: boolean;

  /**
   * Whether the view is shared globally
   */
  isGlobal?: boolean;

  /**
   * Display name for the new view
   */
  name: string;
}

/**
 * Input used to update an existing saved view.
 */
export interface UpdateTableViewInput extends Partial<CreateTableViewInput> {
  /**
   * Stable table instance ID used for URL state
   */
  tableId: string;

  /**
   * Table catalogue key
   */
  tableType: string;
}

/**
 * Standard result shape for view mutations.
 */
export interface TableViewActionResult<TData = TableView> {
  /**
   * Updated or created payload
   */
  data?: TData;

  /**
   * Human-readable error message
   */
  error?: string;

  /**
   * Whether the mutation succeeded
   */
  success: boolean;
}

/**
 * What `list` answers: the saved views and, when the host keeps the user's
 * order (`setOrder`), that order.
 */
export interface TableViewListResult {
  data: TableView[];
  /**
   * The current user's order of their views: the `viewIds` `setOrder` last
   * received. The table applies it (system and default views first, views it
   * does not name last). Without it, a host with `setOrder` lists the views in
   * that order.
   */
  order?: string[];
}

/** Input of `setOrder`: the user's new order. */
export interface SetTableViewOrderInput extends TableViewActionContext {
  /**
   * Every view the user orders, first to last: the listed views except
   * system views (`isSystem`) and the default view (`isDefault`).
   */
  viewIds: string[];
}

/**
 * View persistence contract exposed through table actions.
 */
export interface TableViewActions {
  /** Read the current user's favorite without changing the shared view record. */
  getFavorite?: (
    context: TableViewActionContext
  ) => Promise<TableViewActionResult<{ viewId: string | null }>>;

  /** Persist one favorite per user, organization, and table; null clears it. */
  setFavorite?: (
    viewId: string | null,
    context: TableViewActionContext
  ) => Promise<TableViewActionResult<{ viewId: string | null }>>;

  /**
   * Create a saved view from the current table state
   */
  create?: (
    input: CreateTableViewInput
  ) => Promise<TableViewActionResult<TableView>>;

  /**
   * Delete a saved view
   */
  delete?: (
    id: string,
    context: TableViewActionContext
  ) => Promise<TableViewActionResult<{ id: string }>>;

  /**
   * List saved views for the table
   */
  list?: (context: TableViewActionContext) => Promise<TableViewListResult>;

  /**
   * Persist the current user's order of their views (per user, organization,
   * table type and table id); `list` answers with it next time. Without it,
   * the order stays in this browser's localStorage.
   */
  setOrder?: (
    input: SetTableViewOrderInput
  ) => Promise<TableViewActionResult<{ viewIds: string[] }>>;

  /**
   * Update a saved view with a new name or configuration
   */
  update?: (
    id: string,
    input: UpdateTableViewInput
  ) => Promise<TableViewActionResult<TableView>>;
}
