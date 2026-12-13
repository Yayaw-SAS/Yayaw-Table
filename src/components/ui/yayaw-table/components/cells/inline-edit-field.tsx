"use client";

import { QueryClient } from "@tanstack/react-query";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type {
  ColumnDefinition,
  TableInlineEditConfig,
} from "../../config/helpers";
import {
  type InlineEditCommitResult,
  resolveInlineEditColumnConfig,
} from "../../hooks/use-inline-edit-runtime";
import {
  defaultTranslations,
  TableProvider,
  useOptionalTranslations,
} from "../../providers/table-provider";
import { DataTypeCell } from "./data-type-cell";
import { InlineEditableCell } from "./inline-editable-cell";

/** What `onSave` answers: `true`, or the host's result with its messages. */
export type InlineEditFieldSaveResult =
  | boolean
  | { success: boolean; error?: string; fieldErrors?: Record<string, string> };

export interface InlineEditFieldProps {
  /** The column declaration, as in the table (type, options, formats, `inlineEdit`). */
  column: ColumnDefinition;
  /** The record the value belongs to. */
  row: Record<string, unknown>;
  /** The value (defaults to the row's value for the column). */
  value?: unknown;
  /** Saves a value; resolve `false` or `{ success: false, error }` to keep the editor open with the message. */
  onSave: (
    value: unknown,
    row: Record<string, unknown>
  ) => InlineEditFieldSaveResult | Promise<InlineEditFieldSaveResult>;
  /** How the value shows (the table's cell renderer by default). */
  children?: ReactNode;
  /** Table-level behavior: panel or cell, hint, save mode, undo. */
  inlineEdit?: TableInlineEditConfig;
  /** Language of the labels when used outside a table (default "en"). */
  locale?: string;
  className?: string;
}

const fieldName = (column: ColumnDefinition): string => {
  const inline = typeof column.inlineEdit === "object" ? column.inlineEdit : {};
  if (inline.formField) {
    return inline.formField;
  }
  return typeof column.accessorKey === "string" ? column.accessorKey : column.id;
};

function InlineEditFieldContent({
  column,
  row,
  value,
  onSave,
  children,
  inlineEdit,
  className,
}: Omit<InlineEditFieldProps, "locale">) {
  const name = fieldName(column);
  const current = value === undefined ? row[name] : value;
  const inlineConfig = useMemo(
    () =>
      resolveInlineEditColumnConfig(
        {
          ...column,
          inlineEdit: {
            ...(typeof column.inlineEdit === "object" ? column.inlineEdit : {}),
            enabled: true,
          },
        } as Parameters<typeof resolveInlineEditColumnConfig>[0],
        { enabled: true, ...inlineEdit }
      ),
    [column, inlineEdit]
  );
  const commit = useCallback(
    async (next: unknown): Promise<InlineEditCommitResult> => {
      try {
        const result = await onSave(next, row);
        if (result === true) {
          return { success: true, committedValue: next };
        }
        if (result === false) {
          return { success: false };
        }
        return result.success
          ? { success: true, committedValue: next }
          : {
              success: false,
              errorMessage: result.fieldErrors?.[name] ?? result.error,
            };
      } catch (error) {
        return {
          success: false,
          errorMessage: error instanceof Error ? error.message : undefined,
        };
      }
    },
    [name, onSave, row]
  );
  return (
    <div className={cn("min-w-0", className)} data-slot="inline-edit-field">
      <InlineEditableCell
        columnId={column.id}
        displayValue={
          children ?? (
            <DataTypeCell
              column={column as never}
              row={row}
              value={current}
            />
          )
        }
        inlineConfig={inlineConfig}
        label={typeof column.header === "string" ? column.header : column.id}
        onCommit={commit}
        rowData={row}
        rowKey={`${String(row.id ?? "")}:${column.id}`}
        value={current}
      />
    </div>
  );
}

/**
 * The table's inline editor outside a table (a record sheet, a card): the
 * same panel, keyboard, formats, validation, toast and undo, saved through
 * `onSave`. Inside a table's providers it reads their language; alone it
 * brings its own.
 */
export function InlineEditField({ locale, ...props }: InlineEditFieldProps) {
  const provided = useOptionalTranslations();
  const [client] = useState(() => (provided ? undefined : new QueryClient()));
  if (provided || !client) {
    return <InlineEditFieldContent {...props} />;
  }
  return (
    <TableProvider
      locale={locale}
      queryClient={client}
      tableId={`inline-field-${props.column.id}`}
      translations={defaultTranslations}
    >
      <InlineEditFieldContent {...props} />
    </TableProvider>
  );
}
