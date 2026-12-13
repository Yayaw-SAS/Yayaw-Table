"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSetAtom } from "jotai";
import { Copy, Info, MoreHorizontal, Pencil, Trash } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { TableBehaviorConfig } from "../../config/helpers";
import { useLocale, useTranslations } from "../../providers/table-provider";
import type { Row } from "../../tanstack";
import {
  type DeleteConfirmationConfig,
  type DetailRecord,
  deleteConfirmationValue,
  detailLabels,
  detailTitle,
} from "../../utils/record-details";
import { TableTooltip } from "../../utils/table-tooltip";
import type { ActionRunDialogProps } from "../bulk-actions/action-run-dialog";
import type { ActionItem } from "../columns/actions-column";
import { TypedDeleteDialog } from "../details/delete-confirm-dialog";
import {
  type CatalogueFormState,
  catalogueFormAtom,
  openUpdateForm,
} from "../forms/atoms/catalogue-form-atoms";
import { DropdownMenuContent } from "../layers/layered-content";
import { lazyComponent } from "../lazy-component";

// Type definition for ActionsCell props
interface ActionsCellProps<TData> {
  actions: ActionItem<TData>[];
  onRefresh?: () => Promise<void> | void;
  row: Row<TData>;
  /** When set, invalidations target ["tableData", tableId] per YaYaw Table contract */
  tableId?: string;
  /** Typed confirmation of the built-in delete action. */
  deleteConfirmation?: DeleteConfirmationConfig;
  /** The built-in delete action the typed confirmation applies to. */
  confirmedDelete?: ActionItem<TData>;
  deleteAppearance?: NonNullable<
    TableBehaviorConfig["rowActionAppearance"]
  >["delete"];
  /** The record's title, as its record view names it. */
  recordTitle?: (row: TData) => string;
}

// The run dialog (and the form engine behind its parameters) loads when a row
// action asks first, not with the table.
const ActionRunDialog = lazyComponent<ActionRunDialogProps>(() =>
  import("../bulk-actions/action-run-dialog").then(
    (module) => module.ActionRunDialog
  )
);
export function isStandardActionAllowed<TData>(
  rowData: TData,
  guard: ((row: TData) => boolean) | undefined
): boolean {
  return guard?.(rowData) !== false;
}

export function resolveEditFormTypeForRow<TData>({
  fallbackFormType,
  resolveEditFormType,
  rowData,
  tableId,
}: {
  fallbackFormType?: string;
  resolveEditFormType?: (row: TData) => string | undefined;
  rowData: TData;
  tableId?: string;
}): string | undefined {
  return resolveEditFormType?.(rowData) || fallbackFormType || tableId;
}

/**
 * Cell component for the actions column
 * Renders a dropdown menu with action buttons
 */
function ActionsCellBase<TData>({
  actions,
  onRefresh,
  row,
  tableId,
  deleteConfirmation,
  confirmedDelete,
  deleteAppearance,
  recordTitle,
}: ActionsCellProps<TData>) {
  const { t } = useTranslations();
  const locale = useLocale();
  const rowData = row.original;
  const [pendingDelete, setPendingDelete] = useState<ActionItem<TData>>();
  const [deleting, setDeleting] = useState(false);
  // A row action with `confirm` or `params` asks first.
  const [pendingRun, setPendingRun] = useState<ActionItem<TData>>();
  const detailText = detailLabels(locale);
  const deleteTitle =
    recordTitle?.(rowData) ??
    detailTitle(undefined, rowData as DetailRecord, detailText.record);
  const deleteExpected = deleteConfirmationValue(
    deleteConfirmation,
    { row: rowData as DetailRecord, title: deleteTitle },
    detailText
  );
  const _rowId = row.id;

  // Get query client for invalidating queries
  const queryClient = useQueryClient();

  // Create a stable version of the onRefresh callback
  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  // Create a mutation for handling actions with automatic invalidation
  const actionMutation = useMutation({
    mutationFn: async ({
      action,
      params,
    }: {
      action: ActionItem<TData>;
      params?: Record<string, unknown>;
    }) => {
      if (!action.onClick) {
        throw new Error("Action does not have an onClick handler");
      }
      return await action.onClick(rowData, params);
    },
    onSuccess: () => {
      // Target ["tableData", tableId] when tableId is set (YaYaw Table contract)
      const queryKey = tableId ? ["tableData", tableId] : ["tableData"];
      queryClient.invalidateQueries({ queryKey });

      // Also call the onRefresh function if provided
      if (onRefreshRef.current) {
        onRefreshRef.current();
      }
    },
  });

  // Helper function to determine if action opens a form
  const isFormAction = useCallback((action: ActionItem<TData>): boolean => {
    if (action.type !== "edit" || !action.onClick) {
      return false;
    }
    const actionString = action.onClick.toString();
    return (
      actionString.includes("openUpdateForm") ||
      actionString.includes("setFormState")
    );
  }, []);

  // Helper function to get success message for action
  const getSuccessMessage = useCallback(
    (_action: ActionItem<TData>): string => {
      // All actions use the same success message for now
      return t("common.success");
    },
    [t]
  );

  // Helper function to handle action execution
  const executeAction = useCallback(
    async (
      action: ActionItem<TData>,
      params?: Record<string, unknown>
    ): Promise<void> => {
      await actionMutation.mutateAsync({ action, params });
    },
    [actionMutation]
  );

  // Helper function to handle toasts
  const handleToasts = useCallback(
    (action: ActionItem<TData>, toastId: string | number): void => {
      if (!isFormAction(action)) {
        const successMessage = getSuccessMessage(action);
        toast.success(successMessage, { id: toastId });
      }
    },
    [isFormAction, getSuccessMessage]
  );

  // Stable action click handler
  const runAction = useCallback(
    async (action: ActionItem<TData>) => {
      try {
        // Consultation does not mutate data or reset the current page through a refresh.
        if (action.type === "view") {
          await action.onClick?.(rowData);
          return;
        }
        const isForm = isFormAction(action);

        // Show loading toast for non-form actions
        let toastId: number | string = "";
        if (!isForm) {
          toastId = toast.loading(t("common.loading"));
        }

        // Execute the action
        await executeAction(action);

        // Handle success toasts
        handleToasts(action, toastId);
      } catch (error) {
        // Show error toast
        toast.error(error instanceof Error ? error.message : t("common.error"));
      }
    },
    [t, isFormAction, executeAction, handleToasts, rowData]
  );

  // A typed confirmation asks before the built-in deletion runs.
  const handleActionClick = useCallback(
    async (action: ActionItem<TData>) => {
      if (action === confirmedDelete && deleteExpected !== undefined) {
        setPendingDelete(action);
        return;
      }
      if (action.confirm || action.params) {
        setPendingRun(action);
        return;
      }
      await runAction(action);
    },
    [confirmedDelete, deleteExpected, runAction]
  );

  const confirmPendingDelete = async () => {
    if (!pendingDelete || deleting) {
      return;
    }
    setDeleting(true);
    try {
      await runAction(pendingDelete);
    } finally {
      setDeleting(false);
      setPendingDelete(undefined);
    }
  };

  // Memoize action groups to prevent recalculation on every render
  const actionGroups = useMemo(() => {
    // Group actions by type
    const filteredStandardActions = actions.filter(
      (action) =>
        action.type === "view" ||
        action.type === "edit" ||
        action.type === "duplicate"
    );

    const filteredCustomActions = actions.filter(
      (action) => action.type === "custom" || !action.type
    );

    const filteredDestructiveActions = actions.filter(
      (action) => action.type === "delete"
    );

    // Only show separators if we have multiple groups of actions
    const calculatedShowFirstSeparator =
      filteredStandardActions.length > 0 &&
      (filteredCustomActions.length > 0 ||
        filteredDestructiveActions.length > 0);

    const calculatedShowSecondSeparator =
      filteredCustomActions.length > 0 && filteredDestructiveActions.length > 0;

    return {
      customActions: filteredCustomActions,
      destructiveActions: filteredDestructiveActions,
      showFirstSeparator: calculatedShowFirstSeparator,
      showSecondSeparator: calculatedShowSecondSeparator,
      standardActions: filteredStandardActions,
    };
  }, [actions]);

  const {
    customActions,
    destructiveActions,
    showFirstSeparator,
    showSecondSeparator,
    standardActions,
  } = actionGroups;

  // Memoize action groups rendering to prevent recalculation on every render
  const standardActionsGroup = useMemo(() => {
    if (standardActions.length === 0) {
      return null;
    }

    return (
      <DropdownMenuGroup>
        {standardActions.map((action) => {
          const isDisabled =
            typeof action.disabled === "function"
              ? action.disabled(rowData)
              : action.disabled;

          return (
            <DropdownMenuItem
              className={cn(
                action.variant === "destructive" && "text-destructive",
                action.className
              )}
              disabled={isDisabled}
              key={`standard-${action.type}-${action.label}`}
              onClick={() => handleActionClick(action)}
              style={{ color: action.color }}
            >
              {action.icon && (
                <span className="mr-2 shrink-0" style={{ color: action.color }}>
                  {action.icon}
                </span>
              )}
              <span
                className="min-w-0 [overflow-wrap:anywhere]"
                style={{ color: action.color }}
              >
                {action.label}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
    );
  }, [standardActions, rowData, handleActionClick]);

  const customActionsGroup = useMemo(() => {
    if (customActions.length === 0) {
      return null;
    }

    return (
      <DropdownMenuGroup>
        {customActions.map((action) => {
          const isDisabled =
            typeof action.disabled === "function"
              ? action.disabled(rowData)
              : action.disabled;

          return (
            <DropdownMenuItem
              className={cn(
                action.variant === "destructive" && "text-destructive",
                action.className
              )}
              disabled={isDisabled}
              key={`custom-${action.label}`}
              onClick={() => handleActionClick(action)}
              style={{ color: action.color }}
            >
              {action.icon && (
                <span className="mr-2 shrink-0" style={{ color: action.color }}>
                  {action.icon}
                </span>
              )}
              <span
                className="min-w-0 [overflow-wrap:anywhere]"
                style={{ color: action.color }}
              >
                {action.label}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
    );
  }, [customActions, rowData, handleActionClick]);

  const destructiveActionsGroup = useMemo(() => {
    if (destructiveActions.length === 0) {
      return null;
    }

    return (
      <DropdownMenuGroup>
        {destructiveActions.map((action) => {
          const isDisabled =
            typeof action.disabled === "function"
              ? action.disabled(rowData)
              : action.disabled;

          return (
            <DropdownMenuItem
              className={cn(
                action.variant !== "default" && "text-destructive",
                action.className
              )}
              disabled={isDisabled}
              key={`destructive-${action.label}`}
              onClick={() => handleActionClick(action)}
              style={{ color: action.color }}
            >
              {action.icon && (
                <span className="mr-2 shrink-0" style={{ color: action.color }}>
                  {action.icon}
                </span>
              )}
              <span
                className="min-w-0 [overflow-wrap:anywhere]"
                style={{ color: action.color }}
              >
                {action.label || "Delete"}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
    );
  }, [destructiveActions, rowData, handleActionClick]);

  // No action can be taken on this row: no empty menu, as in Vue.
  if (actions.length === 0) {
    return null;
  }

  return (
    <div className="flex justify-center">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <TableTooltip label={t("actions.title")}>
              <Button
                aria-label={t("actions.title")}
                className="h-8 w-8 p-0"
                data-density-action=""
                type="button"
                variant="ghost"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </TableTooltip>
          }
        />
        <DropdownMenuContent
          align="end"
          className="w-max min-w-[min(11rem,var(--available-width))] max-w-[min(var(--available-width),calc(100vw-1rem))]"
        >
          {/* Standard actions group */}
          {standardActionsGroup}

          {/* Separator between standard and custom actions */}
          {showFirstSeparator && <DropdownMenuSeparator />}

          {/* Custom actions */}
          {customActionsGroup}

          {/* Separator before destructive actions */}
          {showSecondSeparator && <DropdownMenuSeparator />}

          {/* Destructive actions */}
          {destructiveActionsGroup}
        </DropdownMenuContent>
      </DropdownMenu>
      {pendingRun ? (
        <ActionRunDialog
          cancelLabel={
            typeof pendingRun.confirm === "object"
              ? pendingRun.confirm.cancelLabel
              : undefined
          }
          confirmLabel={
            typeof pendingRun.confirm === "object"
              ? pendingRun.confirm.confirmLabel
              : undefined
          }
          description={
            typeof pendingRun.confirm === "object"
              ? pendingRun.confirm.description
              : undefined
          }
          destructive={pendingRun.variant === "destructive"}
          onOpenChange={(open) => {
            if (!open) {
              setPendingRun(undefined);
            }
          }}
          onRun={async (params) => {
            try {
              await executeAction(pendingRun, params);
              toast.success(getSuccessMessage(pendingRun));
              return;
            } catch (error) {
              return {
                error:
                  error instanceof Error ? error.message : t("common.error"),
              };
            }
          }}
          open
          params={
            pendingRun.params
              ? {
                  ...pendingRun.params,
                  defaultValues:
                    typeof pendingRun.params.defaultValues === "function"
                      ? pendingRun.params.defaultValues(rowData)
                      : pendingRun.params.defaultValues,
                }
              : undefined
          }
          title={
            (typeof pendingRun.confirm === "object"
              ? pendingRun.confirm.title
              : undefined) ??
            pendingRun.params?.title ??
            `${pendingRun.label}?`
          }
        />
      ) : null}
      {deleteExpected === undefined ? null : (
        <TypedDeleteDialog
          appearance={deleteAppearance}
          busy={deleting}
          confirmation={deleteConfirmation}
          expected={deleteExpected}
          labels={detailText}
          onCancel={() => setPendingDelete(undefined)}
          onConfirm={() => {
            confirmPendingDelete().catch(() => undefined);
          }}
          open={Boolean(pendingDelete)}
          title={deleteTitle}
        />
      )}
    </div>
  );
}

export const ActionsCell = ActionsCellBase;

/**
 * Wrapper component that creates the cell content with translations
 * This is needed because we can't use hooks directly in the column definition
 */
export function ActionsCellWithTranslations<
  TData extends Record<string, unknown>,
>({
  actions,
  onRefresh,
  row,
  standardActions,
}: {
  actions: ActionItem<TData>[];
  onRefresh?: () => Promise<void> | void;
  row: Row<TData>;
  standardActions: {
    includeDelete: boolean;
    includeDuplicate?: boolean;
    includeEdit: boolean;
    includeView?: boolean;
    canDeleteRow?: (rowData: TData) => boolean;
    canDuplicateRow?: (rowData: TData) => boolean;
    canEditRow?: (rowData: TData) => boolean;
    deleteConfirmation?: DeleteConfirmationConfig;
    rowActionAppearance?: TableBehaviorConfig["rowActionAppearance"];
    recordTitle?: (rowData: TData) => string;
    formType?: string;
    onDelete?: (rowData: TData) => Promise<boolean | undefined> | undefined;
    onDuplicate?: (rowData: TData) => Promise<boolean | undefined> | undefined;
    onEdit?: (rowData: TData) => Promise<boolean | undefined> | undefined;
    onView?: (rowData: TData) => Promise<boolean | undefined> | undefined;
    resolveEditFormType?: (rowData: TData) => string | undefined;
    /**
     * Table ID to use for the form
     * If provided, will be used to determine the form type
     */
    tableId?: string;
    tableType?: string;
  };
}) {
  const { t } = useTranslations();
  const allActions: ActionItem<TData>[] = [...actions];
  const appearance = standardActions.rowActionAppearance;
  const ViewIcon = appearance?.view?.icon;
  const EditIcon = appearance?.edit?.icon;
  const DuplicateIcon = appearance?.duplicate?.icon;
  const DeleteIcon = appearance?.delete?.icon;
  // Get the setAtom function for the catalogue form
  const setFormState = useSetAtom(catalogueFormAtom);
  // Get the query client for invalidating queries
  const queryClient = useQueryClient();

  // Stable reference to the tableId to prevent callback recreation
  const tableIdRef = useRef(standardActions.tableId);
  tableIdRef.current = standardActions.tableId;

  // Add standard view action if requested
  if (standardActions.includeView && standardActions.onView) {
    allActions.unshift({
      color: appearance?.view?.color,
      icon: ViewIcon ? (
        <ViewIcon aria-hidden="true" size={16} />
      ) : (
        <Info aria-hidden="true" className="size-4" strokeWidth={1.5} />
      ),
      label: appearance?.view?.label ?? t("actions.view"),
      variant: appearance?.view?.variant,
      onClick: standardActions.onView,
      type: "view",
    });
  }

  // Create an edit handler that uses the Jotai atom with stable dependencies
  const handleEdit = useCallback(
    (rowData: TData): Promise<boolean | undefined> | undefined => {
      try {
        // Only proceed if edit action is included
        if (
          !(
            standardActions.includeEdit &&
            isStandardActionAllowed(rowData, standardActions.canEditRow)
          )
        ) {
          return;
        }

        // Check if we have a tableId in the standardActions or in the row
        const tableId =
          tableIdRef.current ||
          (rowData && typeof rowData === "object" && "tableId" in rowData
            ? String(rowData.tableId)
            : undefined);
        const editFormType = resolveEditFormTypeForRow({
          fallbackFormType: standardActions.formType,
          resolveEditFormType: standardActions.resolveEditFormType,
          rowData,
          tableId,
        });

        // If we have a tableId, use it to open the form
        if (tableId && editFormType) {
          // Pass the row data directly to maintain the generic nature of the component
          const initialData = rowData;

          // Create a simple success callback that doesn't capture complex dependencies
          const handleSuccess = (_data: unknown) => {
            try {
              // Invalidate the table data query to refresh the table
              queryClient.invalidateQueries({
                queryKey: ["tableData", tableId],
              });

              // Also call the onRefresh function if provided
              if (onRefresh && typeof onRefresh === "function") {
                onRefresh();
              }
            } catch {
              // Ignore error in refresh
            }
          };

          // Create the initial state for the form
          const formState = openUpdateForm(
            editFormType,
            tableId,
            initialData, // Use the row data as initial form data
            handleSuccess,
            standardActions.tableType
          );

          // Set the form state directly
          setFormState(
            formState as CatalogueFormState<Record<string, unknown>>
          );
          return;
        }

        // Otherwise, use the standard onEdit handler if provided
        if (standardActions.onEdit) {
          return standardActions.onEdit(rowData);
        }
        return;
      } catch {
        return;
      }
    },
    [
      standardActions.includeEdit,
      standardActions.onEdit,
      standardActions.canEditRow,
      standardActions.formType,
      standardActions.resolveEditFormType,
      standardActions.tableType,
      onRefresh,
      setFormState,
      queryClient,
    ]
  );

  // Add edit action to the dropdown menu if edit is included
  if (standardActions.includeEdit) {
    allActions.unshift({
      disabled: (rowData) =>
        !isStandardActionAllowed(rowData, standardActions.canEditRow),
      color: appearance?.edit?.color,
      icon: EditIcon ? (
        <EditIcon aria-hidden="true" size={16} />
      ) : (
        <Pencil aria-hidden="true" className="size-4" strokeWidth={1.5} />
      ),
      label: appearance?.edit?.label ?? t("actions.edit"),
      variant: appearance?.edit?.variant,
      onClick: handleEdit,
      type: "edit",
    });
  }

  // Add standard duplicate action if requested
  if (standardActions.includeDuplicate && standardActions.onDuplicate) {
    allActions.push({
      disabled: (rowData) =>
        !isStandardActionAllowed(rowData, standardActions.canDuplicateRow),
      color: appearance?.duplicate?.color,
      icon: DuplicateIcon ? (
        <DuplicateIcon aria-hidden="true" size={16} />
      ) : (
        <Copy aria-hidden="true" className="size-4" strokeWidth={1.5} />
      ),
      label: appearance?.duplicate?.label ?? t("actions.duplicate"),
      variant: appearance?.duplicate?.variant,
      onClick: (rowData) => {
        if (
          !isStandardActionAllowed(rowData, standardActions.canDuplicateRow)
        ) {
          return;
        }
        return standardActions.onDuplicate?.(rowData);
      },
      type: "duplicate",
    });
  }

  // Add standard delete action if requested
  let builtInDelete: ActionItem<TData> | undefined;
  if (standardActions.includeDelete && standardActions.onDelete) {
    builtInDelete = {
      disabled: (rowData) =>
        !isStandardActionAllowed(rowData, standardActions.canDeleteRow),
      color: appearance?.delete?.color,
      icon: DeleteIcon ? (
        <DeleteIcon aria-hidden="true" size={16} />
      ) : (
        <Trash aria-hidden="true" className="size-4" strokeWidth={1.5} />
      ),
      label: appearance?.delete?.label ?? t("actions.delete"),
      variant: appearance?.delete?.variant,
      onClick: (rowData) => {
        if (!isStandardActionAllowed(rowData, standardActions.canDeleteRow)) {
          return;
        }
        return standardActions.onDelete?.(rowData);
      },
      type: "delete",
    };
    allActions.push(builtInDelete);
  }

  // Process other actions to ensure they have proper translations
  const processedActions = allActions.map((action) => {
    // If it's already a standard action with translation, return as is
    if (["delete", "duplicate", "edit", "view"].includes(action.type || "")) {
      return action;
    }

    return {
      ...action,
      // If the label looks like a translation key, translate it
      label: action.label.includes(".") ? t(action.label) : action.label,
    };
  });

  return (
    <ActionsCell
      actions={processedActions}
      confirmedDelete={builtInDelete}
      deleteAppearance={appearance?.delete}
      deleteConfirmation={standardActions.deleteConfirmation}
      onRefresh={onRefresh}
      recordTitle={standardActions.recordTitle}
      row={row}
      tableId={standardActions.tableId}
    />
  );
}
