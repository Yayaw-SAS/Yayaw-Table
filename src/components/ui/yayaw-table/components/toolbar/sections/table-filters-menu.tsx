"use client";

import type { ColumnFiltersState } from "@/components/ui/yayaw-table/tanstack";
import {
  StackMenuContent,
  StackMenuView,
} from "@/components/ui/custom/stack-menu";
import type { ColumnsFilterConfig } from "../../../types/filter-types";
import { useTableConfig } from "../../../hooks/use-table-config";
import { useFilterMenu } from "../../../hooks/use-filter-menu";
import { useLocale } from "../../../providers/table-provider";
import { sortByLabel } from "../../../utils/table-contracts";
import { FilterPropertyPicker } from "../../filters/menu/filter-property-picker";

/**
 * The view settings' filter screen, as Notion's Filter: the properties
 * first; the new rule's chip then opens under the toolbar, the settings
 * closed.
 */
function SettingsFilterPicker({
  columnsConfig,
  onDone,
  tableId,
  tableType,
}: {
  columnsConfig: ColumnsFilterConfig;
  onDone?: () => void;
  tableId: string;
  tableType: string;
}) {
  const menu = useFilterMenu({ columnsConfig, tableId, tableType });
  return (
    <FilterPropertyPicker
      menu={menu}
      onAdvanced={() => {
        onDone?.();
        menu.openAdvanced();
      }}
      onPick={(columnId) => {
        onDone?.();
        menu.add(columnId);
      }}
    />
  );
}

export interface TableFiltersMenuProps {
  columnFilters: ColumnFiltersState;
  setColumnFilters: (state: ColumnFiltersState) => void;
  tableId: string;
  tableType?: string;
  advancedColumnsConfig?: ColumnsFilterConfig;
  useAdvancedFilters?: boolean;
  onDone?: () => void;
}

/** Settings and the visible add button open the same rule editor. */
export function TableFiltersMenu({
  columnFilters,
  setColumnFilters,
  tableId,
  tableType = tableId,
  advancedColumnsConfig,
  useAdvancedFilters = true,
  onDone,
}: TableFiltersMenuProps) {
  const { config } = useTableConfig(tableType);
  const locale = useLocale();
  const customFilters = sortByLabel(
    config.columns.definitions.filter(
      (column) => column.enableFiltering !== false && column.filterRenderer
    ),
    (column) => column.header,
    locale,
    config.table.fieldChoiceOrder
  ).map((column) => (
    <div key={column.id}>
      {column.filterRenderer?.({
        value: columnFilters.find((filter) => filter.id === column.id)?.value,
        onChange: (value) => {
          const rest = columnFilters.filter(
            (filter) => filter.id !== column.id
          );
          setColumnFilters(
            value === undefined ||
              value === "" ||
              (Array.isArray(value) && !value.length)
              ? rest
              : [...rest, { id: column.id, value }]
          );
        },
      })}
    </div>
  ));
  return (
    <StackMenuView name="filters">
      <StackMenuContent>
        {customFilters}
        {useAdvancedFilters && (
          <SettingsFilterPicker
            columnsConfig={advancedColumnsConfig ?? {}}
            onDone={onDone}
            tableId={tableId}
            tableType={tableType}
          />
        )}
      </StackMenuContent>
    </StackMenuView>
  );
}
