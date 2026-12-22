<script setup lang="ts">
import { buildPlanningRows } from "../../planning/query";
import { planningLabels } from "../../planning/labels";
import { selectionAfterClick } from "../../selection-interaction";
import { getRenderedRangeRows } from "../../row-selection-range";
import TableEmptyState from "./TableEmptyState.vue";
import { useAutoPageSize } from "../../composables/use-auto-page-size";
import TableTooltip from "../toolbar/TableTooltip.vue";
import {
  FlexRender,
  type Column,
  type ColumnDef,
  fromInternalColumnPinning,
  type InternalColumnPinningState,
  type Row,
  type RowSelectionState,
  toInternalColumnPinning,
  type Updater,
  useYayawTable,
} from "../../tanstack";
import { ArrowDown, ArrowUp, ChartGantt, GripVertical, Lock } from "lucide-vue-next";
import { inlineLabel } from "../../inline-edit";
import { toast } from "vue-sonner";
import { translationLookup } from "../../field-kit";
import { resolveDataType as resolveColumnDataType, TABLE_DATA_TYPES as COLUMN_DATA_TYPES } from "../../table-contracts";
import { type CSSProperties, computed, h, ref, watch, onBeforeUnmount } from "vue";
import { useTableContext } from "../../context";
import { applyTableQuery, calculateColumn } from "../../core";
import { currencyAmountsResult, formatColumnCalculation } from "../../value-format";
import { dateGroupKey, groupedLeafRows, groupHeadingLabel, MAX_CALCULATION_ROWS, resizedColumnSizeFromKey, tableFilterContext } from "../../table-contracts";
import type {
  CalculationType,
  ColumnDefinition,
  TableRecord,
} from "../../types";
import CellRenderer from "./CellRenderer.vue";

import CalculationMenu from "./CalculationMenu.vue";
import ColumnMenu from "./ColumnMenu.vue";
import RowActions from "./RowActions.vue";

const context = useTableContext();
/** Whether a column edits in place, as its cells decide before row permissions. */
const inlineColumnEditable = (id: string): boolean => {
  const definition = context.config.columns.definitions.find((column) => column.id === id);
  if (!definition || definition.inlineEdit === false) return false;
  const inline = typeof definition.inlineEdit === "object" ? definition.inlineEdit : { enabled: definition.inlineEdit };
  if (inline.readonly || (definition.accessorFn && !inline.formField)) return false;
  if (!(inline.enabled ?? context.config.table.inlineEdit?.enabled)) return false;
  return (
    Boolean(inline.component) ||
    (Boolean(inline.editor) && inline.editor !== "auto") ||
    definition.type === "dynamicType" ||
    COLUMN_DATA_TYPES[resolveColumnDataType(definition.type)].inline !== null
  );
};
// On request (`inlineEdit.readOnlyLock`), a lock tells which columns of a table that edits in place do not.
const inlineEditsInPlace = computed(() => Boolean(
  context.config.table.allowInlineEdit &&
  context.config.table.allowEdit !== false &&
  context.actions.value?.update &&
  context.config.columns.definitions.some((column) => !["select", "actions"].includes(column.id) && inlineColumnEditable(column.id))
));
const inlineReadOnlyLabel = computed(() =>
  inlineEditsInPlace.value && context.config.table.inlineEdit?.readOnlyLock === true
    ? inlineLabel("inline.read_only", context.locale, translationLookup(context.translations.value))
    : undefined
);
const readOnlyCell = (id: string): boolean =>
  inlineEditsInPlace.value && !["select", "actions"].includes(id) && !inlineColumnEditable(id);
// A double click on a cell that does not edit in place says where it is edited.
const explainReadOnlyCell = (id: string): void => {
  if (!readOnlyCell(id)) return;
  const column = context.config.columns.definitions.find(item => item.id === id);
  const label = typeof column?.header === "string" ? column.header : (column?.label ?? id);
  toast.info(inlineLabel("inline.edit_in_record", context.locale, translationLookup(context.translations.value)).replaceAll("{label}", String(label)), { id: "yayaw-inline-read-only" });
};
const showsInlineLock = (id: string): boolean =>
  Boolean(inlineReadOnlyLabel.value) && !["select", "actions"].includes(id) && !inlineColumnEditable(id);
// The task dialog edits dates, parents and dependencies: a read-only planning gets no button to open it.
const planningEditable = computed(() => {
  const config = context.planning?.config;
  return Boolean(config && (config.allowDateEdit || config.allowHierarchyEdit || config.allowDependencyEdit));
});
const planningLabel = computed(() => planningLabels(context.locale).planning);
const paginationRoot = ref<HTMLElement>();
const { automatic, measurement, selectSize } = useAutoPageSize(paginationRoot);
let isShiftSelectionClick = false;
const toggleRowSelection = (row: Row<TableRecord>, event: Event): void => {
  const checkbox = event.currentTarget as HTMLInputElement;
  if (!row.getCanSelect()) return;
  const rows = getRenderedRangeRows(checkbox, table).filter(item => item.getCanSelect());
  context.selection.value = selectionAfterClick({ scope: context.selection, rows,
    selection: context.selection.value, id: row.id, selected: checkbox.checked,
    shift: isShiftSelectionClick, multiple: row.getCanMultiSelect(),
  });
  isShiftSelectionClick = false;
};
const draggedColumn = ref<string>();
const keyboardDraggedColumn = ref<string>();
const keyboardAnnouncement = ref("");
const expanded = ref<true | Record<string, boolean>>(true);
const columnDragEnabled = computed(
  () =>
    context.config.table.enableColumnDnd !== false &&
    context.state.columnDragEnabled.value
);
const updaterValue = <T>(updater: Updater<T>, previous: T): T =>
  typeof updater === "function"
    ? (updater as (value: T) => T)(previous)
    : updater;
const sourceColumns = computed(() =>
  context.config.columns.definitions.filter(
    (column) => column.id !== "select" && column.type !== "actions"
  )
);
const clientRows = computed(() =>
  context.data.isServer.value
    ? context.data.rows.value
    : applyTableQuery(context.data.rows.value, {
        columns: context.config.columns.definitions,
        advancedFilters: context.state.advancedFilters.value,
        filterContext: tableFilterContext(context.config.table, context.locale),
      })
);
const internalRowSelection = computed<RowSelectionState>(
  () =>
    Object.fromEntries(
      Object.entries(context.selection.value).filter(([, selected]) => selected)
    ) as RowSelectionState
);
const columnValue = (column: ColumnDefinition, row: TableRecord): unknown =>
  column.accessorFn
    ? column.accessorFn(row)
    : row[column.accessorKey ?? column.id];

const columns = computed<ColumnDef<TableRecord>[]>(() => {
  const definitions: ColumnDef<TableRecord>[] = sourceColumns.value.map(
    (column) => ({
      id: column.id,
      accessorFn: (row) => columnValue(column, row),
      // Date columns group by month, like React.
      ...(column.type === "date"
        ? { getGroupingValue: (row: TableRecord) => dateGroupKey(columnValue(column, row)) }
        : {}),
      header: column.header,
      enableHiding:
        !context.config.columns.mandatory.includes(column.id) &&
        column.enableHiding !== false,
      enableSorting:
        context.config.table.enableSorting && column.enableSorting !== false,
      enablePinning: column.enablePinning !== false,
      enableGrouping: column.enableGrouping !== false,
      enableResizing: column.enableResizing !== false,
      enableColumnFilter:
        context.config.table.enableColumnFilters &&
        column.enableFiltering !== false,
      filterFn: (row, id, value) => {
        const actual = row.getValue(id);
        if (Array.isArray(actual)) {
          return actual.some((item) =>
            String(item)
              .toLocaleLowerCase()
              .includes(String(value).toLocaleLowerCase())
          );
        }
        return String(actual ?? "")
          .toLocaleLowerCase()
          .includes(String(value ?? "").toLocaleLowerCase());
      },
      cell: (info) =>
        h(CellRenderer, {
          value: info.getValue(),
          row: info.row.original,
          column,
        }),
      size: column.size,
      minSize: column.minSize,
      maxSize: column.maxSize,
    })
  );
  if (context.config.table.enableRowSelection) {
    definitions.unshift({
      id: "select",
      size: 42,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      header: ({ table }) =>
        context.config.table.enableMultiRowSelection
          ? h("input", {
              type: "checkbox",
              class: "yayaw-checkbox",
              checked: table.getIsAllPageRowsSelected(),
              indeterminate:
                table.getIsSomePageRowsSelected() &&
                !table.getIsAllPageRowsSelected(),
              "aria-label": "Select page",
              onChange: table.getToggleAllPageRowsSelectedHandler(),
            })
          : "",
      cell: ({ row }) =>
        h("input", {
          type: "checkbox",
          class: "yayaw-checkbox",
          checked: row.getIsSelected(),
          disabled: !row.getCanSelect(),
          "aria-label": `Select ${row.id}`,
          "data-yayaw-table-selection-row-id": row.id,
          "data-yayaw-table-selection-disabled": !row.getCanSelect() ? "" : undefined,
          // Click carries modifier keys; change events do not retain Shift.
          onClick: (event: Event) => {
            event.stopPropagation();
            isShiftSelectionClick = "shiftKey" in event && event.shiftKey === true;
          },
          onChange: (event: Event) => toggleRowSelection(row, event),
        }),
    });
  }
  const hasActions =
    Boolean(context.openDetails) ||
    (context.config.table.allowEdit && Boolean(context.actions.value?.update)) ||
    (context.config.table.allowDelete && Boolean(context.actions.value?.delete)) ||
    (context.config.table.allowDuplicate &&
      Boolean(context.actions.value?.duplicate)) ||
    // Host row actions alone also need the menu.
    (context.rowActions?.value.length ?? 0) > 0;
  if (hasActions) {
    definitions.push({
      id: "actions",
      size: 48,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      header: "",
      cell: ({ row }) => h(RowActions, { row: row.original }),
    });
  }
  return definitions;
});

const table = useYayawTable({
  get data() {
    return buildPlanningRows(clientRows.value, context.planningState?.value?.snapshot, context.config.table.planning, context.getRowId);
  },
  get columns() {
    return columns.value;
  },
  enableColumnFilters: context.config.table.enableColumnFilters,
  enableColumnPinning: context.config.table.enableColumnPinning,
  enableColumnResizing: context.config.table.enableColumnResizing === true,
  columnResizeMode: "onChange",
  enableGrouping: context.config.table.enableGrouping,
  groupedColumnMode: false,
  enableRowRangeSelection: false,
  enableSorting: context.config.table.enableSorting,
  getRowId: (row, index) => context.getRowId(row, index),
  getSubRows: (row) => row.subRows as TableRecord[] | undefined,
  get enableRowSelection() {
    if (!context.config.table.enableRowSelection) {
      return false;
    }
    if (!context.config.table.canSelectRow) {
      return true;
    }
    return (row: Row<TableRecord>) =>
      context.config.table.canSelectRow?.(row.original) !== false;
  },
  get enableMultiRowSelection() {
    return context.config.table.enableMultiRowSelection;
  },
  get manualFiltering() {
    return context.data.isServer.value;
  },
  get manualSorting() {
    return context.data.isServer.value;
  },
  get manualPagination() {
    return (
      context.data.isServer.value || !context.config.table.enablePagination
    );
  },
  get pageCount() {
    return context.data.isServer.value
      ? context.data.pageCount.value
      : undefined;
  },
  autoResetPageIndex: false,
  autoResetExpanded: false,
  state: {
    get expanded() {
      return expanded.value;
    },
    get globalFilter() {
      return context.state.search.value;
    },
    get columnFilters() {
      return context.state.filters.value;
    },
    get sorting() {
      return context.state.sorting.value;
    },
    get columnVisibility() {
      return context.state.visibility.value;
    },
    get columnOrder() {
      return context.state.order.value;
    },
    get columnSizing() {
      return context.state.sizing.value;
    },
    get grouping() {
      return context.state.grouping.value;
    },
    get columnPinning() {
      return toInternalColumnPinning(context.state.pinning.value);
    },
    get pagination() {
      return context.state.pagination.value;
    },
    get rowSelection() {
      return internalRowSelection.value;
    },
  },
  onGlobalFilterChange: (updater) => {
    context.state.search.value = updaterValue(
      updater,
      context.state.search.value
    );
  },
  onColumnFiltersChange: (updater) => {
    context.state.filters.value = updaterValue(
      updater,
      context.state.filters.value
    );
  },
  onSortingChange: (updater) => {
    context.state.sorting.value = updaterValue(
      updater,
      context.state.sorting.value
    );
  },
  onColumnVisibilityChange: (updater) => {
    context.state.visibility.value = updaterValue(
      updater,
      context.state.visibility.value
    );
  },
  onColumnOrderChange: (updater) => {
    context.state.order.value = updaterValue(
      updater,
      context.state.order.value
    );
  },
  onColumnSizingChange: (updater) => {
    context.state.sizing.value = updaterValue(
      updater,
      context.state.sizing.value
    );
  },
  onGroupingChange: (updater) => {
    context.state.grouping.value = updaterValue(
      updater,
      context.state.grouping.value
    );
  },
  onExpandedChange: (updater) => {
    expanded.value = updaterValue(updater, expanded.value);
  },
  onColumnPinningChange: (updater) => {
    const next = updaterValue(
      updater,
      toInternalColumnPinning(context.state.pinning.value)
    );
    context.state.pinning.value = fromInternalColumnPinning(
      next as InternalColumnPinningState
    );
  },
  onPaginationChange: (updater) => {
    context.state.pagination.value = updaterValue(
      updater,
      context.state.pagination.value
    );
  },
  onRowSelectionChange: (updater: Updater<RowSelectionState>) => {
    context.selection.value = updaterValue(
      updater,
      internalRowSelection.value
    );
  },
});

const visibleRows = computed(() => table.getRowModel().rows);
watch(context.state.grouping, () => { expanded.value = true; }, { deep: true });
const groupColumn = (row: Row<TableRecord>) =>
  sourceColumns.value.find((column) => column.id === row.groupingColumnId);
const groupLabel = (row: Row<TableRecord>): string =>
  groupHeadingLabel(
    row.groupingValue,
    row.getValue(row.groupingColumnId ?? ""),
    groupColumn(row),
    context.locale
  );
const groupSelectionVisible = computed(() =>
  context.config.table.enableRowSelection && context.config.table.enableMultiRowSelection
);
const selectableGroupRows = (row: Row<TableRecord>) =>
  groupedLeafRows(row).filter((leaf) => leaf.getCanSelect());
const groupSelection = (row: Row<TableRecord>) => {
  const leaves = selectableGroupRows(row);
  const selected = leaves.filter((leaf) => context.selection.value[leaf.id]).length;
  return {
    checked: leaves.length > 0 && selected === leaves.length,
    indeterminate: selected > 0 && selected < leaves.length,
    disabled: leaves.length === 0,
  };
};
const toggleGroupSelection = (row: Row<TableRecord>, event: Event): void => {
  const checked = (event.target as HTMLInputElement).checked;
  const selection = { ...context.selection.value };
  for (const leaf of selectableGroupRows(row)) {
    if (checked) selection[leaf.id] = true;
    else delete selection[leaf.id];
  }
  context.selection.value = selection;
};
const visibleColumns = computed(() => [
  ...table.getStartVisibleLeafColumns(),
  ...table.getCenterVisibleLeafColumns(),
  ...table.getEndVisibleLeafColumns(),
]);
const totalPages = computed(() => Math.max(1, table.getPageCount()));
// Columns keep their automatic width until the user pulls one: only resized
// columns are fixed, so turning resizing on changes nothing on its own.
const isResized = (columnId: string): boolean =>
  context.config.table.enableColumnResizing === true &&
  Object.hasOwn(context.state.sizing.value, columnId);
const shownWidth = (handle: EventTarget | null, fallback: number): number => {
  const width = handle instanceof Element ? handle.closest("th")?.getBoundingClientRect().width : 0;
  return width ? Math.round(width) : fallback;
};
// Releasing a pull inside its header must not sort the column.
let resizingPointer = false;
const endResizePointer = (): void => {
  setTimeout(() => {
    resizingPointer = false;
  }, 0);
};
const sortFromHeader = (column: Column<TableRecord>, event: MouseEvent): void => {
  if (resizingPointer) {
    return;
  }
  column.getToggleSortingHandler()?.(event);
};
/** A first pull starts from the width the column shows, not its configured size. */
const startColumnResize = (
  column: Column<TableRecord>,
  resize: (event: MouseEvent | TouchEvent) => void,
  event: MouseEvent | TouchEvent
): void => {
  if (!isResized(column.id)) {
    const shown = shownWidth(event.currentTarget, column.getSize());
    const min = column.columnDef.minSize ?? 20;
    const max = column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER;
    table.setColumnSizing((current) => ({ ...current, [column.id]: Math.min(max, Math.max(min, shown)) }));
  }
  resizingPointer = true;
  window.addEventListener(event.type === "touchstart" ? "touchend" : "mouseup", endResizePointer, { once: true });
  resize(event);
};
const canDragColumn = (columnId: string): boolean =>
  columnDragEnabled.value && !["select", "actions"].includes(columnId);
const startColumnDrag = (columnId: string, event: DragEvent): void => {
  // Pulling a resize handle must not also pick up its (draggable) header.
  const resizing = table.getVisibleLeafColumns().some((column) => column.getIsResizing());
  if (!canDragColumn(columnId) || resizing) {
    draggedColumn.value = undefined;
    event.preventDefault();
    return;
  }
  draggedColumn.value = columnId;
};
const allowColumnDrop = (event: DragEvent): void => {
  if (columnDragEnabled.value) {
    event.preventDefault();
  }
};
const moveColumn = (target: string): void => {
  const source = draggedColumn.value;
  draggedColumn.value = undefined;
  if (
    !columnDragEnabled.value ||
    !source ||
    source === target ||
    ["select", "actions"].includes(source) ||
    ["select", "actions"].includes(target)
  ) {
    return;
  }
  const current = [...context.state.order.value].filter((id) => id !== source);
  const targetIndex = current.indexOf(target);
  current.splice(Math.max(0, targetIndex), 0, source);
  context.state.order.value = current;
};
const moveColumnByOffset = (columnId: string, offset: -1 | 1): void => {
  if (!canDragColumn(columnId)) {
    return;
  }
  const current = [...context.state.order.value];
  const sourceIndex = current.indexOf(columnId);
  if (sourceIndex < 0) {
    return;
  }
  let targetIndex = sourceIndex + offset;
  while (
    targetIndex >= 0 &&
    targetIndex < current.length &&
    ["select", "actions"].includes(current[targetIndex] ?? "")
  ) {
    targetIndex += offset;
  }
  if (targetIndex < 0 || targetIndex >= current.length) {
    return;
  }
  const target = current[targetIndex];
  if (!target) {
    return;
  }
  current[targetIndex] = columnId;
  current[sourceIndex] = target;
  context.state.order.value = current;
  const label = sourceColumns.value.find((column) => column.id === columnId)?.header ?? columnId;
  keyboardAnnouncement.value = `${label}: ${targetIndex + 1}`;
};
const handleColumnKeyboard = (
  columnId: string,
  event: KeyboardEvent
): void => {
  if (!canDragColumn(columnId)) {
    return;
  }
  if (event.key === "Escape" && keyboardDraggedColumn.value === columnId) {
    event.preventDefault();
    keyboardDraggedColumn.value = undefined;
    return;
  }
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    keyboardDraggedColumn.value =
      keyboardDraggedColumn.value === columnId ? undefined : columnId;
    return;
  }
  if (
    keyboardDraggedColumn.value === columnId &&
    (event.key === "ArrowLeft" || event.key === "ArrowRight")
  ) {
    event.preventDefault();
    moveColumnByOffset(columnId, event.key === "ArrowLeft" ? -1 : 1);
  }
};
const handleColumnResizeKeyboard = (
  column: Column<TableRecord>,
  event: KeyboardEvent
): void => {
  const nextSize = resizedColumnSizeFromKey({
    key: event.key,
    maxSize: column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER,
    minSize: column.columnDef.minSize ?? 20,
    size: isResized(column.id) ? column.getSize() : shownWidth(event.currentTarget, column.getSize()),
  });
  if (nextSize === undefined) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  table.setColumnSizing((current) => ({
    ...current,
    [column.id]: nextSize,
  }));
};
// Editable cells are controls (React renders them as buttons): clicks edit, not open the record.
const isInteractive = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  Boolean(target.closest("button,a,input,select,textarea,[role='button'],[data-location-editor],.yayaw-cell.is-editable"));
const rowClick = (row: TableRecord, event: MouseEvent): void => {
  if (!isInteractive(event.target)) {
    context.activateRow(row, event);
  }
};
const availableCalculations = (column: ColumnDefinition): CalculationType[] => {
  const base: CalculationType[] = [
    "none",
    "count_all",
    "count_values",
    "count_unique",
    "count_empty",
    "count_not_empty",
    "percent_empty",
    "percent_not_empty",
  ];
  if (column.type === "boolean") {
    return [
      ...base,
      "count_true",
      "count_false",
      "percent_true",
      "percent_false",
    ];
  }
  if (column.type === "number") {
    return [...base, "sum", "average", "median", "min", "max", "range"];
  }
  if (column.type === "date") {
    return [...base, "min", "max", "range"];
  }
  return base;
};
const isCalculationLocked = (column: ColumnDefinition): boolean =>
  column.lockCalculation ?? context.config.table.lockCalculations === true;
/** A frozen column's calculation, when its type allows it. */
const lockedCalculation = (column: ColumnDefinition): CalculationType =>
  column.defaultCalculation &&
  availableCalculations(column).includes(column.defaultCalculation)
    ? column.defaultCalculation
    : "none";
// A frozen column without a calculation has nothing to offer.
const calculableColumns = computed(() =>
  sourceColumns.value.filter(
    (column) =>
      column.enableCalculation !== false &&
      !(isCalculationLocked(column) && lockedCalculation(column) === "none")
  )
);
const selectedCalculations = ref<Record<string, CalculationType>>(
  Object.fromEntries(
    calculableColumns.value.map((column) => [
      column.id,
      isCalculationLocked(column)
        ? lockedCalculation(column)
        : (column.defaultCalculation ?? "none"),
    ])
  )
);
/** Not editing calculations ("Edit calculations" off), or frozen: plain text. */
const isCalculationReadOnly = (column: ColumnDefinition): boolean =>
  isCalculationLocked(column) || !context.footerCalculationsEditing.value;
// Read-only, a column shows its calculation, and nothing without one.
const calculationColumns = computed(() =>
  calculableColumns.value.filter(
    (column) =>
      !isCalculationReadOnly(column) ||
      selectedCalculations.value[column.id] !== "none"
  )
);
const calculations = computed(() =>
  calculableColumns.value.filter(
    (column) => selectedCalculations.value[column.id] !== "none"
  )
);
const activeCalculations = computed<Record<string, CalculationType>>(() =>
  Object.fromEntries(
    calculations.value.map((column) => [
      column.id,
      selectedCalculations.value[column.id] ?? "none",
    ])
  )
);
const aggregateResults = ref<Record<string, unknown>>({});
/** The row field holding each calculated column's currency, by column id. */
const currencyColumns = computed<Record<string, string> | undefined>(() => {
  const entries = calculations.value.flatMap((column) =>
    column.numberFormat?.currencyColumn
      ? [[column.id, column.numberFormat.currencyColumn] as const]
      : []
  );
  return entries.length ? Object.fromEntries(entries) : undefined;
});
/**
 * Footer text: sums, averages and extremes in the column's format, counts
 * and shares plain; date extremes and ranges arrive as text already.
 */
const calculationText = (
  value: number | string | null,
  calculation: CalculationType,
  column: ColumnDefinition | undefined
): string =>
  typeof value === "number"
    ? formatColumnCalculation(value, calculation, column, context.locale)
    : String(value ?? "—");
let calculationRequest = 0;
const refreshCalculations = async (): Promise<void> => {
  // Footers load in the browser: the server renders them empty, as it starts.
  if (typeof window === "undefined") {
    return;
  }
  if (!(context.data.isServer.value && calculations.value.length)) {
    aggregateResults.value = {};
    return;
  }
  const request = ++calculationRequest;
  try {
    if (context.actions.value?.aggregate) {
      try {
        const result = await context.queryClient.fetchQuery({
          queryKey: [
            "yayaw-table",
            context.config.id,
            "aggregate",
            activeCalculations.value,
            context.state.search.value,
            context.state.filters.value,
            context.state.advancedFilters.value,
            context.locale,
          ],
          queryFn: () =>
            context.actions.value?.aggregate?.({
              filters: Object.fromEntries(
                context.state.filters.value.map((filter) => [
                  filter.id,
                  filter.value,
                ])
              ),
              advancedFilters: context.state.advancedFilters.value.filters.filter(filter => filter.isActive !== false),
              advancedFilterJoin: context.state.advancedFilters.value.joinOperator,
              search: context.state.search.value,
              calculations: activeCalculations.value,
              locale: context.locale,
              ...(currencyColumns.value ? { currencyColumns: currencyColumns.value } : {}),
            }),
          staleTime: 15_000,
        });
        if (result && request === calculationRequest) {
          aggregateResults.value = result.results ?? {};
        }
        if (result) {
          return;
        }
      } catch {
        /* use the list fallback below */
      }
    }
    // Too many rows to load in the browser: the footers stay empty.
    const rows = await context.loadAllMatchingRows({ maxRows: MAX_CALCULATION_ROWS });
    if (request === calculationRequest) {
      aggregateResults.value = Object.fromEntries(
        calculations.value.map((column) => {
          const calculation = selectedCalculations.value[column.id] ?? "none";
          return [
            column.id,
            {
              label: calculationText(
                calculateColumn(
                  column.accessorFn
                    ? rows.map((row) => ({
                        ...row,
                        [column.id]: column.accessorFn?.(row),
                      }))
                    : rows,
                  column.accessorFn
                    ? column.id
                    : (column.accessorKey ?? column.id),
                  calculation,
                  column.type,
                  context.locale,
                  column
                ),
                calculation,
                column
              ),
            },
          ];
        })
      );
    }
  } catch {
    if (request === calculationRequest) {
      aggregateResults.value = {};
    }
  }
};
watch(
  [
    activeCalculations,
    context.actions,
    context.data.rows,
    context.state.search,
    context.state.filters,
    context.state.advancedFilters,
  ],
  async () => {
    await refreshCalculations();
  },
  { deep: true, immediate: true }
);
const unsubscribeAggregates = context.queryClient.getQueryCache().subscribe(event => {
  const key = event.query.queryKey;
  if (key[0] === "yayaw-table" && key[1] === context.config.id && key[2] === "aggregate" && event.type === "updated" && event.action.type === "invalidate") void refreshCalculations();
});
onBeforeUnmount(unsubscribeAggregates);
/** A calculation over rows the browser holds (all rows of a local table, the page, the selection). */
const localCalculation = (
  rows: TableRecord[],
  columnId: string,
  calculation: CalculationType
): string => {
  const definition = sourceColumns.value.find((column) => column.id === columnId);
  return calculationText(
    calculateColumn(
      definition?.accessorFn
        ? rows.map((row) => ({ ...row, [columnId]: definition.accessorFn?.(row) }))
        : rows,
      definition?.accessorFn ? columnId : (definition?.accessorKey ?? columnId),
      calculation,
      definition?.type,
      context.locale,
      definition
    ),
    calculation,
    definition
  );
};
/** Records of the page shown, grouped rows included once. */
const pageRecords = computed(() => [
  ...new Map(visibleRows.value.flatMap(groupedLeafRows).map((row) => [row.id, row.original])).values(),
]);
/**
 * The footer reads the selection when rows are selected, every matching row otherwise;
 * its tooltip gives the page when there are several, and every matching row under a selection.
 */
const footerCalculation = (columnId: string, calculation: CalculationType) => {
  const all = calculationFor(columnId, calculation);
  const translate = (key: string) => String(context.translations.value[`calculations.${key}`] ?? key);
  // A page holding every matching row adds nothing to the footer.
  const page = context.matchingRowCount.value > pageRecords.value.length
    ? `${translate("page")}: ${localCalculation(pageRecords.value, columnId, calculation)}`
    : undefined;
  const selected = context.selectedRows.value;
  if (!selected.length) {
    return { result: all, detail: page };
  }
  return {
    result: localCalculation(selected, columnId, calculation),
    scope: `${translate("selection")} (${selected.length})`,
    detail: [page, `${translate("all")}: ${all}`].filter(Boolean).join(" | "),
  };
};
const calculationFor = (
  columnId: string,
  calculation: CalculationType
): string => {
  const definition = sourceColumns.value.find(
    (column) => column.id === columnId
  );
  if (!context.data.isServer.value) {
    return localCalculation(table.getFilteredRowModel().rows.map((row) => row.original), columnId, calculation);
  }
  const value = aggregateResults.value[columnId];
  // A host's label is kept; its plain values read in the column's format.
  if (value && typeof value === "object") {
    const result = value as {
      label?: unknown;
      raw?: unknown;
      byCurrency?: Record<string, number>;
    };
    if (result.label !== undefined) {
      return String(result.label);
    }
    // Amounts by currency stay apart, or read as one converted sum.
    return result.byCurrency && typeof result.byCurrency === "object"
      ? currencyAmountsResult(result.byCurrency, calculation, definition, context.locale).label
      : formatColumnCalculation(result.raw, calculation, definition, context.locale);
  }
  return formatColumnCalculation(value, calculation, definition, context.locale);
};
/** Number columns end-align their header, cells and footer, like the React edition. */
const numberColumnIds = computed(
  () => new Set(sourceColumns.value.filter((column) => column.type === "number").map((column) => column.id))
);
const columnAlign = (columnId: string) => (numberColumnIds.value.has(columnId) ? "end" : undefined);
const pinnedStyle = (column: Column<TableRecord>): CSSProperties => {
  const pinned = column.getIsPinned();
  const size = `${column.getSize()}px`;
  const sizingStyle = isResized(column.id)
    ? { maxWidth: size, minWidth: size, width: size }
    : { width: size };
  if (!pinned) {
    return sizingStyle;
  }
  return {
    ...sizingStyle,
    position: "sticky",
    insetInlineStart:
      pinned === "start" ? `${column.getStart("start")}px` : undefined,
    insetInlineEnd:
      pinned === "end" ? `${column.getAfter("end")}px` : undefined,
    zIndex: 2,
    background: "var(--yayaw-background)",
  };
};
/** The record shown elsewhere on the page (`activeRowId`): by row id, or by the record's own id. */
const isActiveRow = (row: { id: string; original: TableRecord }): boolean => {
  const active = context.activeRowId;
  if (!active) return false;
  const id = row.original?.id;
  return row.id === active || ((typeof id === "number" || typeof id === "string") && String(id) === active);
};
</script>

<template>
  <div ref="paginationRoot" class="yayaw-grid-shell">
    <span class="yayaw-sr-only" aria-live="polite">{{ keyboardAnnouncement }}</span>
    <div class="yayaw-table-scroll" :style="automatic ? { maxHeight: `${measurement?.tableHeight}px`, overflowY: 'auto' } : undefined">
      <table
        data-yayaw-table-selection-scope=""
        class="yayaw-data-grid"
        :class="{ resizable: context.config.table.enableColumnResizing }"
      >
        <thead>
          <tr v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id">
            <th
              v-for="header in headerGroup.headers"
              :key="header.id"
              :style="pinnedStyle(header.column)"
              :data-align="columnAlign(header.column.id)"
              :aria-sort="header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : undefined"
              :aria-label="header.column.id === 'actions' ? String(context.translations.value.actions ?? 'Actions') : undefined"
              :draggable="canDragColumn(header.column.id)"
              :class="{ sortable: header.column.getCanSort(), pinned: header.column.getIsPinned() }"
              @dragstart="startColumnDrag(header.column.id, $event)"
              @dragend="draggedColumn = undefined"
              @dragover="allowColumnDrop"
              @drop="moveColumn(header.column.id)"
              @click="sortFromHeader(header.column, $event)"
            >
              <div class="yayaw-header-cell">
                <TableTooltip
                  v-if="canDragColumn(header.column.id)"
                  :label="`${String(context.translations.value['columns.reorder'] ?? 'Drag to reorder')}: ${String(header.column.columnDef.header ?? header.column.id)}`"
                >
                  <button
                    type="button"
                    class="yayaw-column-drag-handle"
                    :aria-label="`${String(context.translations.value['columns.reorder'] ?? 'Drag to reorder')}: ${String(header.column.columnDef.header ?? header.column.id)}`"
                    :aria-pressed="keyboardDraggedColumn === header.column.id"
                    @click.stop="
                      keyboardDraggedColumn =
                        keyboardDraggedColumn === header.column.id
                          ? undefined
                          : header.column.id
                    "
                    @keydown.stop="handleColumnKeyboard(header.column.id, $event)"
                  >
                    <GripVertical :size="14" aria-hidden="true" />
                  </button>
                </TableTooltip>
                <span v-if="header.column.id === 'actions'" class="yayaw-sr-only">Actions</span>
                <button v-if="!header.isPlaceholder && header.column.getCanSort()" type="button" class="yayaw-column-sort" @click.stop="header.column.getToggleSortingHandler()?.($event)">
                  <FlexRender :render="header.column.columnDef.header" :props="header.getContext()" />
                  <ArrowUp v-if="header.column.getIsSorted() === 'asc'" :size="16" aria-hidden="true" />
                  <ArrowDown v-else-if="header.column.getIsSorted() === 'desc'" :size="16" aria-hidden="true" />
                </button>
                <!-- An empty header renders no node: hydration would take the next fragment for its own. -->
                <FlexRender v-else-if="!header.isPlaceholder && header.column.columnDef.header !== ''" :render="header.column.columnDef.header" :props="header.getContext()" />
                <span
                  v-if="!header.isPlaceholder && showsInlineLock(header.column.id)"
                  class="yayaw-header-lock"
                  data-inline-locked=""
                  role="img"
                  :aria-label="inlineReadOnlyLabel"
                  :title="inlineReadOnlyLabel"
                ><Lock :size="12" aria-hidden="true" /></span>
                <ColumnMenu v-if="!header.isPlaceholder" :column="header.column" />
                <div
                  v-if="header.column.getCanResize()"
                  role="separator"
                  tabindex="0"
                  class="yayaw-column-resize-handle"
                  :data-column-resize-handle="header.column.id"
                  aria-orientation="vertical"
                  :aria-label="`${String(context.translations.value['columns.resize'] ?? 'Resize column')}: ${String(header.column.columnDef.header ?? header.column.id)}`"
                  :aria-valuemin="header.column.columnDef.minSize ?? 20"
                  :aria-valuemax="header.column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER"
                  :aria-valuenow="header.column.getSize()"
                  @click.stop
                  @dblclick.stop="header.column.resetSize()"
                  @keydown="handleColumnResizeKeyboard(header.column, $event)"
                  @mousedown.stop="startColumnResize(header.column, header.getResizeHandler(), $event)"
                  @touchstart.stop="startColumnResize(header.column, header.getResizeHandler(), $event)"
                />
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!visibleRows.length && !context.data.isLoading.value && !context.data.error.value && context.config.table.emptyState?.show !== false">
            <td :colspan="Math.max(1, table.getVisibleLeafColumns().length)" class="yayaw-empty">
              <TableEmptyState />
            </td>
          </tr>
          <template v-for="row in visibleRows" :key="row.id">
            <tr v-if="row.getIsGrouped()" class="grouped">
              <td v-if="groupSelectionVisible" :style="pinnedStyle(table.getColumn('select')!)">
                <input type="checkbox" class="yayaw-checkbox" v-bind="groupSelection(row)" :aria-label="`Select group: ${groupLabel(row)}`" @change="toggleGroupSelection(row, $event)" />
              </td>
              <td :colspan="Math.max(1, row.getVisibleCells().length - (groupSelectionVisible ? 1 : 0))" class="yayaw-group-heading">
                <button type="button" class="yayaw-group-toggle" :style="{ paddingInlineStart: `${row.depth * 24 + 8}px` }" :aria-expanded="row.getIsExpanded()" @click="row.toggleExpanded()">
                  <span aria-hidden="true">{{ row.getIsExpanded() ? '▾' : '▸' }}</span>
                  <span class="yayaw-muted">{{ groupColumn(row)?.header ?? row.groupingColumnId }}:</span>
                  <span>{{ groupLabel(row) }}</span>
                  <span class="yayaw-count">{{ groupedLeafRows(row).length }}</span>
                </button>
              </td>
            </tr>
            <tr v-else :class="{ selected: row.getIsSelected() }" :data-active="isActiveRow(row) ? 'true' : undefined" :data-row-id="row.id" @click="rowClick(row.original, $event)">
              <td v-for="cell in row.getVisibleCells()" :key="cell.id" :style="pinnedStyle(cell.column)" :data-column-id="cell.column.id" :data-align="columnAlign(cell.column.id)" :data-inline-read-only="readOnlyCell(cell.column.id) ? '' : undefined" @dblclick="explainReadOnlyCell(cell.column.id)">
                <span v-if="context.planning && cell.column.id === row.getVisibleCells().find(item => !['select', 'actions'].includes(item.column.id))?.column.id" :style="{display: 'inline-flex', alignItems: 'center', gap: '4px', paddingInlineStart: `${row.depth * 16}px`}">
                  <button v-if="row.subRows.length" type="button" :aria-expanded="row.getIsExpanded()" :aria-label="`${row.getIsExpanded() ? 'Collapse' : 'Expand'} ${row.id}`" @click.stop="row.toggleExpanded()">{{ row.getIsExpanded() ? '▾' : '▸' }}</button>
                  <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
                  <TableTooltip v-if="planningEditable" :label="planningLabel">
                    <button type="button" class="yayaw-icon-button" :aria-label="planningLabel" @click.stop="context.planning.open({source: context.planning.config.sourceId, id: context.getRowId(row.original)})"><ChartGantt :size="16" aria-hidden="true" /></button>
                  </TableTooltip>
                </span>
                <FlexRender v-else :render="cell.column.columnDef.cell" :props="cell.getContext()" />
              </td>
            </tr>
          </template>
        </tbody>
        <tfoot v-if="context.config.table.enableCalculations && context.footerCalculationsVisible.value && calculationColumns.length">
          <tr>
            <td v-for="column in visibleColumns" :key="column.id" class="yayaw-calculation" :style="pinnedStyle(column)" :data-align="columnAlign(column.id)">
              <template v-if="calculationColumns.find((item) => item.id === column.id)">
                <CalculationMenu
                  v-model="selectedCalculations[column.id]"
                  :locked="isCalculationReadOnly(calculationColumns.find((item) => item.id === column.id)!)"
                  :column-label="String(column.columnDef.header ?? column.id)"
                  :options="availableCalculations(calculationColumns.find((item) => item.id === column.id)!)"
                  :summary="selectedCalculations[column.id] !== 'none' ? footerCalculation(column.id, selectedCalculations[column.id]!) : undefined"
                />
              </template>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
    <footer v-if="context.config.table.enablePagination && !context.data.groupsAllRows.value && (totalPages > 1 || (context.config.table.enableAutoPageSize && context.matchingRowCount.value > 0))" data-yayaw-pagination class="yayaw-pagination">
      <span>{{ context.matchingRowCount.value }} {{ context.translations.value.rows }}</span>
      <label>
        {{ context.translations.value.rowsPerPage }}
        <select :value="automatic ? 'auto' : context.state.pagination.value.pageSize" class="yayaw-select" @change="selectSize(($event.target as HTMLSelectElement).value)">
          <option v-if="context.config.table.enableAutoPageSize" value="auto">{{ context.translations.value.autoPageSize ?? 'Automatic' }}{{ automatic ? ` (${context.state.pagination.value.pageSize})` : '' }}</option>
          <option v-for="size in [...new Set([...context.config.table.pageSizeOptions, context.state.pagination.value.pageSize])].sort((a, b) => a - b)" :key="size" :value="size">{{ size }}</option>
        </select>
      </label>
      <span>{{ context.state.pagination.value.pageIndex + 1 }} / {{ totalPages }}</span>
      <button type="button" class="yayaw-button yayaw-button-outline" :disabled="!table.getCanPreviousPage()" @click="table.previousPage()">{{ context.translations.value.previous }}</button>
      <button type="button" class="yayaw-button yayaw-button-outline" :disabled="!table.getCanNextPage()" @click="table.nextPage()">{{ context.translations.value.next }}</button>
    </footer>
  </div>
</template>
