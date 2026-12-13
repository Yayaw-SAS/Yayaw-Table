/**
 * Actions column component for data tables
 * Provides standardized display of row action buttons
 */
"use client";

import type { Row } from "@/components/ui/yayaw-table/tanstack";
import type { ReactNode } from "react";
import type { DeleteConfirmationConfig } from "../../utils/record-details";
import type { TableBehaviorConfig } from "../../config/helpers";

import { ActionsCellWithTranslations } from "../cells/actions-cell";

export interface ActionItem<TData> {
  /**
   * CSS class for the action item
   */
  className?: string;
  color?: string;
  variant?: "default" | "destructive";

  /**
   * Custom renderer for the action
   * Used for complex actions like edit with form
   * If provided, onClick will be ignored
   */
  customRenderer?: () => ReactNode;

  /**
   * Whether the action is disabled
   */
  disabled?: ((row: TData) => boolean) | boolean;

  /**
   * Icon to display for the action (optional)
   */
  icon?: ReactNode;

  /**
   * Label for the action
   */
  label: string;

  /**
   * Handler function when the action is clicked
   * Can return a boolean to indicate success/failure or void
   * Not required if customRenderer is provided
   */
  onClick?: (
    row: TData,
    params?: Record<string, unknown>
  ) => Promise<boolean | undefined> | undefined;

  /**
   * Ask before running: `true` uses the default words. Destructive actions
   * with a confirmation get the destructive button.
   */
  confirm?: boolean | RowActionConfirm;

  /**
   * Ask for parameters first, with the form engine: `onClick(row, params)`
   * receives the validated values.
   */
  params?: RowActionParams<TData>;

  /**
   * Type of action (for predefined actions like edit and delete)
   */
  type?: "custom" | "delete" | "duplicate" | "edit" | "view";
}

/** Words of a row action's confirmation. */
export interface RowActionConfirm {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

/** A row or bulk action's parameters form. */
export interface ActionParamsConfig<TRows> {
  title?: string;
  description?: string;
  submitLabel?: string;
  fields: import("../forms/types").AnyFieldDefinition[];
  defaultValues?:
    | Record<string, unknown>
    | ((rows: TRows) => Record<string, unknown>);
}

export type RowActionParams<TData> = ActionParamsConfig<TData>;

export interface ActionsColumnProps<TData> {
  /**
   * Actions to display for each row
   * Optional if standard actions (edit/delete) are provided
   */
  actions?: ActionItem<TData>[];

  /**
   * Optional custom header text
   */
  header?: string;

  /**
   * Whether to include the delete action by default
   */
  includeDelete?: boolean;

  /**
   * Whether to include the duplicate action by default
   */
  includeDuplicate?: boolean;

  /**
   * Whether to include the edit action by default
   */
  includeEdit?: boolean;

  /**
   * Whether to include the view action by default
   */
  includeView?: boolean;

  /**
   * Row-aware guard for the built-in edit action
   */
  canEditRow?: (row: TData) => boolean;

  /**
   * Row-aware guard for the built-in delete action
   */
  canDeleteRow?: (row: TData) => boolean;

  /**
   * Row-aware guard for the built-in duplicate action
   */
  canDuplicateRow?: (row: TData) => boolean;

  /**
   * Typed confirmation of the built-in delete action
   */
  deleteConfirmation?: DeleteConfirmationConfig;
  rowActionAppearance?: TableBehaviorConfig["rowActionAppearance"];

  /**
   * The record's title for a typed delete confirmation
   */
  recordTitle?: (row: TData) => string;

  /**
   * Default form type used by the built-in edit action
   */
  formType?: string;

  /**
   * Handler for the delete action (required if includeDelete is true)
   * Can return a boolean to indicate success/failure or void
   */
  onDelete?: (row: TData) => Promise<boolean | undefined> | undefined;

  /**
   * Handler for the duplicate action (required if includeDuplicate is true)
   * Can return a boolean to indicate success/failure or void
   */
  onDuplicate?: (row: TData) => Promise<boolean | undefined> | undefined;

  /**
   * Handler for the edit action (required if includeEdit is true)
   * Can return a boolean to indicate success/failure or void
   */
  onEdit?: (row: TData) => Promise<boolean | undefined> | undefined;

  /**
   * Function to refresh the data after an action is performed
   */
  onRefresh?: () => Promise<void> | void;

  /**
   * Handler for the view action (required if includeView is true)
   * Can return a boolean to indicate success/failure or void
   */
  onView?: (row: TData) => Promise<boolean | undefined> | undefined;

  /**
   * Resolve the built-in edit action form type from a row
   */
  resolveEditFormType?: (row: TData) => string | undefined;

  /**
   * Table ID to use for cache/query invalidation and form parent state
   */
  tableId?: string;

  /**
   * Table type used to resolve parent table configuration
   */
  tableType?: string;
}

export function createActionsColumn<TData extends Record<string, unknown>>({
  actions = [],
  header = "",
  includeDelete = true,
  includeDuplicate = false,
  includeEdit = true,
  includeView = false,
  canDeleteRow,
  canDuplicateRow,
  canEditRow,
  deleteConfirmation,
  rowActionAppearance,
  recordTitle,
  formType,
  onDelete,
  onDuplicate,
  onEdit,
  onRefresh,
  onView,
  resolveEditFormType,
  tableId,
  tableType,
}: ActionsColumnProps<TData>) {
  // Validate standard actions (handlers optional; no-op when missing)
  if (includeView && !onView) {
    /* onView not provided */
  }
  if (includeEdit && !onEdit) {
    /* onEdit not provided */
  }
  if (includeDuplicate && !onDuplicate) {
    /* onDuplicate not provided */
  }
  if (includeDelete && !onDelete) {
    /* onDelete not provided */
  }

  const column = {
    cell: ({ row }: { row: Row<TData> }) => {
      return (
        <ActionsCellWithTranslations
          actions={actions}
          onRefresh={onRefresh}
          row={row}
          standardActions={{
            includeDelete,
            includeDuplicate,
            includeEdit,
            includeView,
            canDeleteRow,
            canDuplicateRow,
            canEditRow,
            deleteConfirmation,
            rowActionAppearance,
            recordTitle,
            formType,
            onDelete,
            onDuplicate,
            onEdit,
            onView,
            resolveEditFormType,
            tableId,
            tableType,
          }}
        />
      );
    },
    // Never allow grouping on the actions column
    enableGrouping: false,
    enableHiding: true,
    enablePinning: false, // Disable manual pinning by users
    enableSorting: false,
    header,
    id: "actions",
    meta: {
      disableDrag: true,
      disableDrop: true,
      fixedPosition: "end",
      isActionsColumn: true,
    },
    pinned: "right", // Pin this column to the right side
    // Keep a compact fixed baseline width for icon actions.
    size: 48,
    maxSize: 48,
  };

  return column;
}

/**
 * Creates an actions column definition
 * @returns Column definition for displaying row actions
 */
