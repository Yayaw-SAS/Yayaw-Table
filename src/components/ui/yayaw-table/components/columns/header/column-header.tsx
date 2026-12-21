"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useAtomValue } from "jotai";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import type { Column, Table } from "@/components/ui/yayaw-table/tanstack";
import { cn } from "@/lib/utils";
import { Button } from "@/src/components/ui/button";
import { columnDragEnabledAtom } from "../../../atoms/table-atoms";
import { useTableConfig } from "../../../hooks/use-table-config";
import { useTableTranslations } from "../../../hooks/use-table-translations";
import { useTranslations } from "../../../providers/table-provider";
import { resizedColumnSizeFromKey } from "../../../utils/table-contracts";
import { TableTooltip } from "../../../utils/table-tooltip";

import { ActionsHeader } from "./actions-header";
import { ColumnMenu } from "./column-menu";
import { SelectionHeader } from "./selection-header";

// Set to true to enable debug logging
const _DEBUG = false;

function DragHandleButton(props: ComponentProps<typeof Button>) {
  const { t } = useTranslations();
  return (
    <TableTooltip label={t("columns.drag")}>
      <Button
        {...props}
        aria-label={t("columns.drag")}
        className="size-7 cursor-grab border-0 bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground active:cursor-grabbing"
        size="icon"
        type="button"
        variant="ghost"
      >
        <GripVertical
          className="h-4 w-4 opacity-60 hover:opacity-100"
          strokeWidth={2}
        />
      </Button>
    </TableTooltip>
  );
}

function ColumnResizeHandle<TData, TValue>({
  column,
  label,
  resizeHandler,
  table,
}: {
  column: Column<TData, TValue>;
  label: string;
  resizeHandler: (event: unknown) => void;
  table: Table<TData>;
}) {
  const minSize = column.columnDef.minSize ?? 20;
  const maxSize = column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER;
  // Unresized columns keep their automatic width: a pull starts from the
  // width the column shows, not from its configured size. The sizing state is
  // committed asynchronously, so the pull's own start values are moved too.
  const shownWidth = (handle: Element): number | undefined => {
    if (Object.hasOwn(table.store.state.columnSizing ?? {}, column.id)) {
      return;
    }
    const width = handle.closest("th")?.getBoundingClientRect().width;
    return width ? Math.min(maxSize, Math.max(minSize, Math.round(width))) : undefined;
  };
  const startResize = (handle: Element, event: unknown) => {
    const shown = shownWidth(handle);
    resizeHandler(event);
    if (shown === undefined) {
      return;
    }
    table.setColumnResizing((current) => ({
      ...current,
      columnSizingStart: [[column.id, shown]],
      startSize: shown,
    }));
    table.setColumnSizing((current) => ({ ...current, [column.id]: shown }));
  };
  return (
    <hr
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemax={maxSize}
      aria-valuemin={minSize}
      aria-valuenow={column.getSize()}
      className={cn(
        "absolute inset-y-0 right-0 z-20 m-0 h-auto w-2 cursor-col-resize touch-none border-0 p-0 outline-none",
        // The bar shows only while the header is hovered, focused or pulled: a resting header row stays clean.
        "after:absolute after:inset-y-1 after:right-0 after:w-0.5 after:bg-border after:opacity-0 after:transition-opacity",
        "[th:hover_&]:after:opacity-100 hover:after:bg-primary hover:after:opacity-100 focus-visible:after:bg-primary focus-visible:after:opacity-100",
        column.getIsResizing() && "after:opacity-100",
        column.getIsResizing() && "after:bg-primary"
      )}
      data-column-resize-handle={column.id}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => {
        event.stopPropagation();
        column.resetSize();
      }}
      onKeyDown={(event) => {
        const nextSize = resizedColumnSizeFromKey({
          key: event.key,
          maxSize,
          minSize,
          size: Object.hasOwn(table.store.state.columnSizing ?? {}, column.id)
            ? column.getSize()
            : Math.round(
                event.currentTarget.closest("th")?.getBoundingClientRect()
                  .width || column.getSize()
              ),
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
      }}
      onMouseDown={(event) => {
        event.stopPropagation();
        startResize(event.currentTarget, event);
      }}
      onTouchStart={(event) => {
        event.stopPropagation();
        startResize(event.currentTarget, event);
      }}
      tabIndex={0}
    />
  );
}

interface DataTableColumnHeaderProps<TData, TValue> {
  /**
   * Additional CSS classes for the header
   */
  className?: string;

  /**
   * The column to render the header for
   */
  column: Column<TData, TValue>;

  /**
   * The table instance
   */
  table?: Table<TData>;

  /** TanStack pointer/touch resize handler from the rendered header. */
  resizeHandler?: (event: unknown) => void;

  /**
   * The ID of the table this column belongs to
   */
  tableId?: string;

  /**
   * The title to display in the header
   */
  title: string;
}

/**
 * Component for rendering a column header with sorting and filtering controls
 */
function DataTableColumnHeaderBase<TData, TValue>({
  className,
  column,
  table,
  tableId = "default-table", // Default value if not provided
  title,
  resizeHandler,
}: DataTableColumnHeaderProps<TData, TValue>) {
  const tableInstance = table;
  const _canSort = column.getCanSort();
  const isDragEnabled = useAtomValue(columnDragEnabledAtom(tableId));
  const { config } = useTableConfig(tableId);
  const translations = useTableTranslations(tableId);
  const dndFeatureEnabled = config?.table?.enableColumnDnd !== false;

  const {
    attributes,
    isDragging,
    isOver,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({
    disabled: !(isDragEnabled && dndFeatureEnabled),
    id: column.id,
  });

  // Ensure DnD attributes are attached only after hydration to avoid mismatches
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const style = useMemo(
    () => ({
      transform: CSS.Transform.toString(transform),
      transition,
      // Force header cell to follow its column when pinned/reordered
      willChange: "transform",
    }),
    [transform, transition]
  );

  const isSelectionColumn = column.id === "select";
  const isActionsColumn = column.id === "actions";
  const def = column.columnDef as {
    type?: string;
    meta?: { columnType?: string };
  };
  const isNumberColumn =
    def.type === "number" || def.meta?.columnType === "number";
  const sortDirection = column.getIsSorted();

  // Memoize selectionHeader component to prevent recreating on each render
  const selectionHeaderContent = useMemo(() => {
    if (isSelectionColumn) {
      return tableInstance ? (
        <SelectionHeader<TData, TValue> column={column} table={tableInstance} />
      ) : (
        <div className="flex h-4 w-4 items-center justify-center" />
      );
    }
    return null;
  }, [isSelectionColumn, tableInstance, column]);

  // Memoize actionsHeader component to prevent recreating on each render
  const actionsHeaderContent = useMemo(() => {
    if (isActionsColumn) {
      return <ActionsHeader title={title} />;
    }
    return null;
  }, [isActionsColumn, title]);

  const resizeHandleContent =
    tableInstance && resizeHandler && column.getCanResize() ? (
      <ColumnResizeHandle
        column={column}
        label={`${translations.columnResize}: ${title}`}
        resizeHandler={resizeHandler}
        table={tableInstance}
      />
    ) : null;

  // Memoize regularHeaderContent component to prevent recreating on each render
  const regularHeaderContent = useMemo(() => {
    if (isSelectionColumn || isActionsColumn) {
      return null;
    }
    const SortIcon = sortDirection === "desc" ? ArrowDown : ArrowUp;
    const content = tableInstance ? (
      <div
        className={cn(
          "flex h-full w-full min-w-0 items-center px-2",
          isNumberColumn && "justify-end"
        )}
      >
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 self-stretch overflow-hidden",
            isNumberColumn && "justify-end"
          )}
        >
          <ColumnMenu column={column} table={tableInstance} tableId={tableId}>
            <div className="flex w-full min-w-0 cursor-pointer items-center gap-2">
              <span className="truncate">{title}</span>
              {sortDirection && (
                <span className="shrink-0">
                  <SortIcon className="h-4 w-4" />
                </span>
              )}
            </div>
          </ColumnMenu>
        </div>
        {isHydrated && dndFeatureEnabled && isDragEnabled && (
          <div className="ml-2 shrink-0 cursor-grab touch-none active:cursor-grabbing">
            <DragHandleButton {...attributes} {...listeners} />
          </div>
        )}
      </div>
    ) : (
      <div
        className={cn(
          "flex w-full min-w-0 items-center gap-2",
          isNumberColumn && "justify-end"
        )}
      >
        <span className="truncate">{title}</span>
        {isHydrated && dndFeatureEnabled && isDragEnabled && (
          <div className="ml-auto shrink-0 cursor-grab touch-none active:cursor-grabbing">
            <DragHandleButton {...attributes} {...listeners} />
          </div>
        )}
      </div>
    );
    return (
      <div
        className={cn(
          "absolute inset-0 flex overflow-hidden rounded-none transition-colors hover:bg-accent hover:text-accent-foreground",
          isOver && "bg-accent",
          isDragging && "opacity-50",
          className
        )}
        ref={isHydrated ? setNodeRef : undefined}
        style={style}
        suppressHydrationWarning
      >
        <div
          className={cn(
            "relative flex h-full min-h-0 min-w-0 flex-1 items-center gap-2",
            isNumberColumn && "justify-end"
          )}
        >
          {content}
          {resizeHandleContent}
        </div>
      </div>
    );
  }, [
    isSelectionColumn,
    isActionsColumn,
    isNumberColumn,
    isDragEnabled,
    dndFeatureEnabled,
    isDragging,
    isOver,
    setNodeRef,
    attributes,
    listeners,
    style,
    column,
    tableInstance,
    tableId,
    title,
    className,
    sortDirection,
    isHydrated,
    resizeHandleContent,
  ]);

  // Create the header content without using TableHead
  // This allows the component to be used inside other header cells without nesting issues
  if (isSelectionColumn) {
    return selectionHeaderContent;
  }

  if (isActionsColumn) {
    return actionsHeaderContent;
  }

  return regularHeaderContent;
}

export const DataTableColumnHeader = DataTableColumnHeaderBase;

export type { DataTableColumnHeaderProps };
