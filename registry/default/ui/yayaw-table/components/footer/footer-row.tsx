/**
 * Footer row that displays column calculations.
 * Each visible column gets a CalculationMenu cell.
 * Reads column definitions from the table config to pass
 * `defaultCalculation` and `enableCalculation` per column.
 */
"use client";

import { useAtomValue } from "jotai";
import { type CSSProperties, memo, useMemo, useRef } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { footerEditingAtom } from "../../atoms/footer-atoms";
import {
  calculateRowsColumn,
  useGlobalColumnCalculations,
} from "../../hooks/use-global-column-calculations";
import { useTableConfig } from "../../hooks/use-table-config";
import { useTableTranslations } from "../../hooks/use-table-translations";
import { useLocale } from "../../providers/table-provider";
import type { Row, Table } from "../../tanstack";
import type { TableDensity } from "../../types/display-types";
import type { CalculationType } from "../../types/footer-types";
import {
  isCalculationLocked,
  isCalculationValidForColumn,
} from "../../types/footer-types";
import { TABLE_DENSITY_CLASSES } from "../../utils/table-density";
import { CalculationMenu } from "./calculation-menu";

interface FooterRowProps<TData> {
  densityMode: TableDensity;
  /** Rows of the page shown, and the selection: props, so the memoized footer follows them. */
  pageRows: Row<TData>[];
  rowSelection: Record<string, boolean>;
  table: Table<TData>;
  tableId: string;
  tableType: string;
}

const isNumberColumnDef = (def: {
  type?: string;
  meta?: { columnType?: string };
}): boolean => def.type === "number" || def.meta?.columnType === "number";

const getColumnType = (def: {
  type?: string;
  meta?: { columnType?: string };
}): string | undefined =>
  (def.type as string) || (def.meta?.columnType as string) || undefined;

function FooterRowBase<TData>({
  densityMode,
  pageRows,
  rowSelection,
  table,
  tableId,
  tableType,
}: FooterRowProps<TData>) {
  const { config: tableConfig } = useTableConfig(tableType);
  const isEditing = useAtomValue(footerEditingAtom(tableId));

  const columnDefMap = useMemo(() => {
    const map: Record<
      string,
      {
        defaultCalculation?: string;
        enableCalculation?: boolean;
        lockCalculation?: boolean;
        type?: string;
      }
    > = {};
    for (const def of tableConfig.columns.definitions) {
      map[def.id] = {
        defaultCalculation: def.defaultCalculation,
        enableCalculation: def.enableCalculation,
        lockCalculation: def.lockCalculation,
        type: def.type,
      };
    }
    return map;
  }, [tableConfig.columns.definitions]);

  const visibleColumns = table.getVisibleLeafColumns();
  const visibleColumnIds = useMemo(
    () =>
      visibleColumns
        .map((column) => column.id)
        .filter((id) => id !== "select" && id !== "actions"),
    [visibleColumns]
  );

  const {
    activeCalculations,
    hasAnyCalculation,
    isLoading: isCalculationsLoading,
    resultsByColumn,
  } = useGlobalColumnCalculations({
    tableId,
    tableType,
    columnDefinitions: tableConfig.columns.definitions,
    columnIds: visibleColumnIds,
    lockCalculations: tableConfig.table.lockCalculations,
  });

  const translations = useTableTranslations(tableType);
  const locale = useLocale();
  // Records of the page shown, grouped rows included once.
  const pageRecords = useMemo(
    () => [
      ...new Map(
        pageRows
          .flatMap((row) => (row.getIsGrouped() ? row.getLeafRows() : [row]))
          .filter((row) => !row.getIsGrouped())
          .map((row) => [row.id, row.original as Record<string, unknown>])
      ).values(),
    ],
    [pageRows]
  );
  // Selected records stay known once their page is left, as in the Vue edition.
  const selectedCache = useRef(new Map<string, Record<string, unknown>>());
  const selectedRecords = useMemo(() => {
    const cache = selectedCache.current;
    for (const id of [...cache.keys()]) {
      if (!rowSelection[id]) {
        cache.delete(id);
      }
    }
    for (const row of pageRows) {
      if (rowSelection[row.id]) {
        cache.set(row.id, row.original as Record<string, unknown>);
      }
    }
    return [...cache.values()];
  }, [pageRows, rowSelection]);
  const definitionsById = useMemo(
    () =>
      Object.fromEntries(
        tableConfig.columns.definitions.map((definition) => [
          definition.id,
          definition,
        ])
      ),
    [tableConfig.columns.definitions]
  );
  /**
   * The footer reads the selection when rows are selected, every matching row
   * otherwise; its tooltip gives the page when there are several, and every
   * matching row under a selection.
   */
  const footerCalculation = (columnId: string) => {
    const calculation = activeCalculations[columnId];
    const all = resultsByColumn[columnId];
    if (!calculation) {
      return { result: all };
    }
    const local = (records: Record<string, unknown>[]) =>
      calculateRowsColumn(
        records,
        columnId,
        calculation,
        definitionsById[columnId] as Parameters<typeof calculateRowsColumn>[3],
        definitionsById[columnId]?.type,
        locale
      );
    const page =
      table.getRowCount() > pageRecords.length
        ? `${translations.calcPage}: ${local(pageRecords).label}`
        : undefined;
    if (!selectedRecords.length) {
      return { result: all, detail: page };
    }
    return {
      result: local(selectedRecords),
      scopeLabel: `${translations.calcSelection} (${selectedRecords.length})`,
      detail: [page, `${translations.calcAllRows}: ${all?.label ?? "—"}`]
        .filter(Boolean)
        .join(" | "),
    };
  };

  const firstCalculableColumnId = useMemo(() => {
    const firstCalculableColumn = visibleColumns.find((column) => {
      if (column.id === "select" || column.id === "actions") {
        return false;
      }

      const configDef = columnDefMap[column.id];
      return (
        configDef?.enableCalculation !== false &&
        !isCalculationLocked(configDef, tableConfig.table.lockCalculations)
      );
    });

    return firstCalculableColumn?.id;
  }, [columnDefMap, tableConfig.table.lockCalculations, visibleColumns]);

  const cellSizeStyle = (
    column: (typeof visibleColumns)[number]
  ): CSSProperties | undefined => {
    const def = column.columnDef;
    const isFixed = column.id === "select" || column.id === "actions";
    // Only a column the user resized is fixed; the others keep their automatic width.
    const isResizable =
      table.options.enableColumnResizing === true &&
      Object.hasOwn(table.store.state.columnSizing ?? {}, column.id);
    const hasExplicitSizing =
      typeof (def as { size?: number }).size === "number" ||
      typeof (def as { minSize?: number }).minSize === "number" ||
      typeof (def as { maxSize?: number }).maxSize === "number";

    if (!(isFixed || hasExplicitSizing || isResizable)) {
      return undefined;
    }

    const style: CSSProperties = {};
    const size = column.getSize();

    if (
      isFixed ||
      isResizable ||
      typeof (def as { size?: number }).size === "number"
    ) {
      style.width = size;
    }
    if (isFixed || isResizable) {
      style.minWidth = size;
    } else if (typeof (def as { minSize?: number }).minSize === "number") {
      style.minWidth = (def as { minSize: number }).minSize;
    }
    if (isResizable) {
      style.maxWidth = size;
    } else if (typeof (def as { maxSize?: number }).maxSize === "number") {
      style.maxWidth = (def as { maxSize: number }).maxSize;
    }
    return style;
  };

  /** What a column's footer cell offers: read-only columns without a calculation offer nothing. */
  const footerCell = (column: (typeof visibleColumns)[number]) => {
    const colType = getColumnType(column.columnDef);
    const configDef = columnDefMap[column.id];
    const isLocked = isCalculationLocked(
      configDef,
      tableConfig.table.lockCalculations
    );
    const rawDefault = configDef?.defaultCalculation as
      | CalculationType
      | undefined;
    const validDefault =
      rawDefault &&
      rawDefault !== "none" &&
      isCalculationValidForColumn(rawDefault, colType)
        ? rawDefault
        : undefined;
    // Read-only, a column shows its calculation, and nothing without one.
    const isReadOnly = isLocked || !isEditing;
    const enableCalc =
      configDef?.enableCalculation !== false &&
      (!isReadOnly || Boolean(activeCalculations[column.id]));
    return { colType, enableCalc, isLocked, isReadOnly, validDefault };
  };

  // Like the Vue edition, no footer row when no column offers a calculation.
  const hasFooterCell = visibleColumns.some(
    (column) =>
      column.id !== "select" &&
      column.id !== "actions" &&
      footerCell(column).enableCalc
  );
  if (!hasFooterCell) {
    return null;
  }

  return (
    <TableRow
      className={cn(
        "border-t border-b-0 bg-card hover:bg-card [&>td:first-child]:rounded-bl-md [&>td:last-child]:rounded-br-md"
      )}
    >
      {visibleColumns.map((column) => {
        const isSelect = column.id === "select";
        const isActions = column.id === "actions";
        const isFixed = isSelect || isActions;

        if (isFixed) {
          return (
            <TableCell
              className={cn(
                "text-muted-foreground",
                isSelect &&
                  cn(
                    "select-column rounded-bl-md",
                    TABLE_DENSITY_CLASSES[densityMode].cell
                  ),
                isActions &&
                  cn(
                    "sticky right-0 z-10 rounded-br-md bg-card shadow-[-1px_0_0_0_var(--border)]",
                    TABLE_DENSITY_CLASSES[densityMode].cell
                  )
              )}
              key={column.id}
              style={cellSizeStyle(column)}
            >
              {null}
            </TableCell>
          );
        }

        const def = column.columnDef;
        const numCol = isNumberColumnDef(def);
        const { colType, enableCalc, isLocked, isReadOnly, validDefault } =
          footerCell(column);

        return (
          <TableCell
            className={cn(
              TABLE_DENSITY_CLASSES[densityMode].cell,
              numCol && "text-right"
            )}
            key={column.id}
            style={cellSizeStyle(column)}
          >
            {enableCalc ? (
              <CalculationMenu
                columnId={column.id}
                columnType={colType}
                defaultCalculation={validDefault}
                isLocked={isLocked}
                isNumberColumn={numCol}
                isReadOnly={isReadOnly}
                isResultLoading={
                  isCalculationsLoading && !selectedRecords.length
                }
                {...footerCalculation(column.id)}
                showEmptyLabel={
                  !hasAnyCalculation && column.id === firstCalculableColumnId
                }
                tableId={tableId}
                tableType={tableType}
              />
            ) : null}
          </TableCell>
        );
      })}
    </TableRow>
  );
}

export const FooterRow = memo(FooterRowBase) as typeof FooterRowBase;
