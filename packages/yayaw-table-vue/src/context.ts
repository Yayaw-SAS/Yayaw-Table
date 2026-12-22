import type { QueryClient } from "@tanstack/vue-query";
import { type ComputedRef, type InjectionKey, inject, type Ref } from "vue";
import type { TableDataResult } from "./composables/use-table-data";
import type { TableStateRefs } from "./composables/use-table-state";
import type { TagCatalogRuntime } from "./composables/use-tag-catalogs";
import type { DisplayModeRenderers } from "./display-mode-renderer";
import type {
  DetailRevertHandler,
  RecordDetailsConfig,
} from "./record-details";
import type {
  BulkAction,
  BulkActionHandlerResult,
  DataTableTranslations,
  FormConfig,
  FormFieldContext,
  FormMode,
  MaybePromise,
  RowActionItem,
  TableActions,
  TableConfig,
  TableRecord,
  ToolbarActionsInput,
} from "./types";

export interface OpenFormState {
  open: boolean;
  mode: FormMode;
  row?: TableRecord;
  /** Prefilled values of a create form, e.g. the day clicked in a calendar. */
  initial?: TableRecord;
  formType?: string;
  returnFocus?: HTMLElement;
  bulk?: {
    ids: string[];
    rows: TableRecord[];
    completed: (ids: string[]) => void;
  };
}

export type TableOptionsView =
  | "columns"
  | "filters"
  | "group"
  | "sort"
  | "export";

export interface TableOptionsRequest {
  columnId?: string;
  view: TableOptionsView;
}

export interface TableContextValue<TData extends TableRecord = TableRecord> {
  config: TableConfig<TData>;
  planning?: import("./planning/session").PlanningSession;
  planningState?: Ref<
    import("./planning/session").PlanningSessionState | undefined
  >;
  tableType?: string;
  formType?: string;
  actions: ComputedRef<TableActions<TData> | undefined>;
  state: TableStateRefs;
  data: TableDataResult<TData>;
  selection: Ref<Record<string, boolean>>;
  selectedRows: ComputedRef<TData[]>;
  matchingRowCount: ComputedRef<number>;
  isSelectingAll: Ref<boolean>;
  translations: ComputedRef<DataTableTranslations>;
  rowActions?: ComputedRef<RowActionItem<TData>[]>;
  customBulkActions: ComputedRef<BulkAction<TData>[]>;
  toolbarActions: ComputedRef<ToolbarActionsInput<TData>>;
  form: Ref<OpenFormState>;
  toolbarCompact: Ref<boolean>;
  /** The facet panel shows on wide screens; undefined keeps `table.facets.defaultOpen`. */
  facetsOpen: Ref<boolean | undefined>;
  /** Changes when the table reloads after a change (facet counts, folders reload). */
  dataRevision: Ref<number>;
  /** The table's folders, for "New folder", the folder filter and folder facets. */
  folders: import("./composables/use-folder-directory").FolderDirectoryStore;
  footerCalculationsVisible: Ref<boolean>;
  /** "Edit calculations": off, the footer shows calculations as plain text. Not saved. */
  footerCalculationsEditing: Ref<boolean>;
  /** The Filter button, the chips under the toolbar and their editors. */
  filterMenu: import("./composables/use-filter-menu").FilterMenuStore;
  optionsRequest: Ref<TableOptionsRequest | undefined>;
  getRowId: (row: TData, index?: number) => string;
  getFormConfig?: (
    formType: string,
    context?: FormFieldContext<TData>
  ) => FormConfig<TData> | undefined;
  refresh: () => Promise<void>;
  openCreate: (initial?: TableRecord) => void;
  /** The host's create flow (`onCreate` prop): `openCreate` calls it instead of the form. */
  onCreate?: (initial?: TableRecord) => void;
  /** Views rendered by optional registry items, such as the calendar. */
  displayModeRenderers?: DisplayModeRenderers;
  openEdit: (row: TData) => void;
  openDetails?: (row: TData) => void;
  /** The record view: the edit form shows its activity next to the fields when the host keeps one. */
  recordDetails?: ComputedRef<RecordDetailsConfig | undefined>;
  onRevertActivity?: DetailRevertHandler;
  activateRow: (row: TData, event: MouseEvent) => void;
  emitSelection: () => void;
  clearSelection: () => void;
  selectAllMatching: () => Promise<number>;
  /** `maxRows` fails instead of loading more matching rows. */
  loadAllMatchingRows: (options?: { maxRows?: number }) => Promise<TData[]>;
  status: Ref<{ type: "error" | "success"; message: string } | undefined>;
  queryClient: QueryClient;
  /** The host's tag catalogs, for tables with tags columns and `actions.tags`. */
  tags?: TagCatalogRuntime;
  /** Scopes the instance's URL keys (`<instanceId>-…`), the open folder's included. */
  instanceId?: string;
  /** The view manager starts from `initialViews` without loading them (`initialViewsLoaded`). */
  initialViewsLoaded?: boolean;
  /** The user's favorite view, known by the host. */
  initialFavoriteViewId?: string | null;
  locale: string;
  /** The record shown elsewhere on the page: its row is marked (row id, or the record's `id`). */
  activeRowId?: string;
  /** After a failed bulk delete, clear the selection and close the bar anyway. */
  closeOnError?: boolean;
  /** `onBulkDelete` answering nothing counts as done: the usual message, a refresh and a cleared selection. */
  showDefaultToastsForCustomHandlers?: boolean;
  onBulkDelete?: (rows: TData[]) => MaybePromise<BulkActionHandlerResult>;
  onBulkEdit?: (
    rows: TData[],
    patch?: TableRecord
  ) => MaybePromise<BulkActionHandlerResult>;
  onBulkCopy?: (rows: TData[]) => MaybePromise<BulkActionHandlerResult>;
  onBulkExport?: (rows: TData[]) => MaybePromise<BulkActionHandlerResult>;
  onExport?: (rows: TData[]) => Promise<void> | void;
}

export const tableContextKey = Symbol(
  "yayaw-table-vue"
) as InjectionKey<TableContextValue>;

export const useTableContext = <
  TData extends TableRecord = TableRecord,
>(): TableContextValue<TData> => {
  const value = inject(tableContextKey);
  if (!value) {
    throw new Error(
      "YaYaw Table components must be used inside <YayawDataTable>."
    );
  }
  return value as TableContextValue<TData>;
};

/** Translate reusable field controls without requiring a table provider for standalone forms. */
export const useTableTranslation = (): ((
  key: string,
  fallback: string
) => string) => {
  const context = inject(tableContextKey, undefined);
  return (key, fallback) => {
    const value = context?.translations.value[key];
    return typeof value === "string" ? value : fallback;
  };
};
