/**
 * Bulk Actions Menu Component
 * An overlay menu that appears when rows are selected, using expandable tabs design
 */
"use client";

import { AnimatePresence, domAnimation, LazyMotion, m } from "framer-motion";
import {
  BadgeMinus,
  BadgePlus,
  CheckCheck,
  Copy,
  Download,
  Edit,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import {
  type ComponentType,
  type CSSProperties,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { useOnClickOutside } from "usehooks-ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TableBehaviorConfig } from "../../config/helpers";
import type {
  BulkActionCustomHandlerResult,
  BulkActionResult,
  BulkDeleteCustomHandlerResult,
} from "../../hooks/use-bulk-actions";
import { normalizeBulkActionResult } from "../../hooks/use-bulk-actions";
import { useLocale, useTranslations } from "../../providers/table-provider";
import type { Row } from "../../tanstack";
import {
  type DeleteConfirmationConfig,
  deleteConfirmationMatches,
  deleteConfirmationValue,
  detailLabels,
} from "../../utils/record-details";
import type { BulkActionId } from "../../utils/table-contracts";
import { TypedConfirmation } from "../details/typed-confirmation";

export interface BulkActionContext<TData> {
  selectedRows: Row<TData>[];
  selectedOriginalRows: TData[];
  selectedCount: number;
}

export interface BulkActionConfirmConfig<TData> {
  cancelLabel?: string | ((ctx: BulkActionContext<TData>) => string);
  confirmLabel?: string | ((ctx: BulkActionContext<TData>) => string);
  description?: string | ((ctx: BulkActionContext<TData>) => string);
  title?: string | ((ctx: BulkActionContext<TData>) => string);
}

export type BulkActionVariant = "default" | "destructive";

// biome-ignore lint/suspicious/noConfusingVoidType: Bulk handlers may intentionally return void when the app owns feedback and follow-up behavior.
export type BulkActionHandlerResult = BulkActionResult | void;

export type BulkActionHandler<TData> = (
  ctx: BulkActionContext<TData>
) => Promise<BulkActionHandlerResult> | BulkActionHandlerResult;

export interface BulkAction<TData> {
  confirm?: BulkActionConfirmConfig<TData>;
  color?: string;
  disabled?: boolean | ((ctx: BulkActionContext<TData>) => boolean);
  icon: ComponentType<{ className?: string; size?: number }>;
  id: string;
  label: string;
  onClick: BulkActionHandler<TData>;
  variant?: BulkActionVariant;
}

export type CustomBulkActionsInput<TData> =
  | BulkAction<TData>[]
  | ((ctx: BulkActionContext<TData>) => BulkAction<TData>[]);

/**
 * Props for the BulkActionsMenu component
 */
export interface BulkActionsMenuProps<TData> {
  /**
   * Array of selected rows
   */
  selectedRows: Row<TData>[];

  /**
   * Callback when bulk edit is triggered
   */
  onBulkEdit?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;

  /**
   * Callback when bulk delete is triggered
   */
  onBulkDelete?: (
    rows: Row<TData>[]
  ) => Promise<BulkDeleteCustomHandlerResult> | BulkDeleteCustomHandlerResult;

  /**
   * Callback when bulk copy is triggered
   */
  onBulkCopy?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;

  /**
   * Callback when bulk export is triggered
   */
  onBulkExport?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;

  /**
   * Custom actions rendered in the bulk actions menu after export and before delete.
   */
  customBulkActions?: CustomBulkActionsInput<TData>;

  /**
   * Callback used by custom actions that explicitly request selection clearing.
   */
  onClearSelection?: () => void;

  /**
   * Callback when menu is closed
   */
  onClose?: () => void;

  /**
   * Optional CSS class name
   */
  className?: string;

  /**
   * Whether export action should be shown
   */
  showBulkExport?: boolean;

  /**
   * Whether bulk edit action should be shown
   */
  showBulkEdit?: boolean;

  /**
   * Whether bulk delete action should be shown
   */
  showBulkDelete?: boolean;

  /**
   * Controls whether the menu is anchored to the table, fixed to the bottom of
   * the viewport or fixed to its top.
   */
  positionMode?: BulkActionsMenuPositionMode;

  /**
   * Whether the menu should show a cross-page select all action.
   */
  canSelectAll?: boolean;

  /**
   * Total number of rows that can be selected across pages.
   */
  selectAllCount?: number;

  /**
   * The table's `selectAllMaxRows` when the matching rows exceed it: Select all
   * is then disabled and asks to narrow the filters.
   */
  selectAllLimit?: number;

  /**
   * Callback to select all matching rows across pages.
   */
  onSelectAll?: () => Promise<void> | void;

  /**
   * Whether the cross-page selection is loading.
   */
  isSelectingAll?: boolean;

  /**
   * Additional offset from the viewport bottom when the menu is fixed.
   */
  viewportBottomOffset?: number;

  /**
   * Offset from the viewport top when the menu is fixed to the top.
   */
  viewportTopOffset?: number;

  /** "Add tags" and "Remove tags", for tables with tags columns. */
  tagActions?: BulkTagActions;

  /** Typed confirmation of bulk deletion: the number of records or a fixed word. */
  deleteConfirmation?: DeleteConfirmationConfig;
  bulkActionAppearance?: TableBehaviorConfig["bulkActionAppearance"];
}

/** The bulk menu's tag actions and their labels. */
export interface BulkTagActions {
  addLabel: string;
  removeLabel: string;
  onAdd: () => void;
  onRemove: () => void;
}

export interface BuiltInBulkActionTab {
  color?: string;
  disabled?: boolean;
  icon: ComponentType<{ className?: string; size?: number }>;
  id: MenuActionId;
  kind: "built-in";
  /** A label of its own instead of `translationKey`. */
  label?: string;
  translationKey: string;
  translationParams?: Record<string, number | string>;
  variant: BulkActionVariant;
}

export interface CustomBulkActionTab<TData> {
  color?: string;
  action: BulkAction<TData>;
  disabled: boolean;
  icon: ComponentType<{ className?: string; size?: number }>;
  id: string;
  kind: "custom";
  label: string;
  variant: BulkActionVariant;
}

export type BulkActionsMenuActionTab<TData> =
  | BuiltInBulkActionTab
  | CustomBulkActionTab<TData>;

interface BulkActionsMenuActionTabsOptions<TData> {
  bulkActionAppearance?: TableBehaviorConfig["bulkActionAppearance"];
  canSelectAll: boolean;
  customBulkActions?: CustomBulkActionsInput<TData>;
  isSelectingAll: boolean;
  selectAllCount?: number;
  selectAllLimit?: number;
  selectedRows: Row<TData>[];
  showBulkDelete: boolean;
  showBulkEdit: boolean;
  showBulkExport: boolean;
  tagActions?: BulkTagActions;
}

type MenuActionId = BulkActionId;
type ConfirmableMenuActionId = "copy" | "delete";
type ExecutableBulkActionId = Exclude<
  MenuActionId,
  "addTags" | "removeTags" | "selectAll"
>;
export type BulkActionsMenuPositionMode = "anchored" | "fixed" | "top";

/** Where the table shows the bulk actions menu (`table.bulkActionsPosition`). */
export type BulkActionsPosition = "bottom" | "top";

interface BulkMenuOutsideClickState {
  hoveredAction: string | null;
  isConfirmingAction: boolean;
  selectedAction: string | null;
  showConfirmation: boolean;
}

const DEFAULT_BULK_ACTION_RESULTS: Record<
  ExecutableBulkActionId,
  BulkActionResult
> = {
  copy: {
    clearSelection: false,
    closeMenu: true,
    success: true,
  },
  delete: {
    clearSelection: false,
    closeMenu: false,
    success: false,
  },
  edit: {
    clearSelection: false,
    closeMenu: true,
    success: true,
  },
  export: {
    clearSelection: false,
    closeMenu: true,
    success: true,
  },
};

const DEFAULT_CUSTOM_BULK_ACTION_RESULT: BulkActionResult = {
  clearSelection: false,
  closeMenu: true,
  success: true,
};

const DEFAULT_CUSTOM_BULK_ACTION_FAILURE_RESULT: BulkActionResult = {
  clearSelection: false,
  closeMenu: false,
  success: false,
};

// Animation variants.
const buttonVariants = {
  initial: {
    gap: 0,
    paddingLeft: ".5rem",
    paddingRight: ".5rem",
  },
  animate: (isExpanded: boolean) => ({
    gap: isExpanded ? ".5rem" : 0,
    paddingLeft: isExpanded ? "1rem" : ".5rem",
    paddingRight: isExpanded ? "1rem" : ".5rem",
  }),
};

const spanVariants = {
  initial: { width: 0, opacity: 0 },
  animate: { width: "auto", opacity: 1 },
  exit: { width: 0, opacity: 0 },
};

const transition = {
  delay: 0.1,
  type: "spring" as const,
  bounce: 0,
  duration: 0.6,
};

/**
 * A destructive action on the bar's primary surface: the theme's destructive
 * color, mixed toward the bar's text so it stays readable on any primary.
 */
const BULK_DESTRUCTIVE_TEXT =
  "text-[color-mix(in_oklab,var(--destructive)_55%,var(--primary-foreground))]";

/** The table's bar always floats over the page, at the viewport's bottom or top, never under the table. */
export function getBulkActionsMenuWrapperClassName({
  className,
  positionMode,
}: {
  className?: string;
  positionMode: BulkActionsMenuPositionMode;
}): string {
  return cn(
    "z-50 flex w-full justify-center",
    "fade-in-0 pointer-events-none animate-in",
    positionMode === "top" ? "slide-in-from-top-2" : "slide-in-from-bottom-2",
    "duration-300 ease-out",
    positionMode === "anchored" && "px-0",
    positionMode === "fixed" && "fixed inset-x-0 bottom-6 px-4",
    positionMode === "top" && "fixed inset-x-0 top-6 px-4",
    className
  );
}

export function getBulkActionsMenuWrapperStyle({
  positionMode,
  viewportBottomOffset,
  viewportTopOffset,
}: {
  positionMode: BulkActionsMenuPositionMode;
  viewportBottomOffset?: number;
  viewportTopOffset?: number;
}): CSSProperties | undefined {
  if (positionMode === "top") {
    return viewportTopOffset === undefined
      ? undefined
      : { top: viewportTopOffset };
  }

  if (positionMode !== "fixed" || viewportBottomOffset === undefined) {
    return;
  }

  return {
    bottom: viewportBottomOffset,
  };
}

export function shouldRenderBulkActionsMenu<TData>(
  selectedRows: Row<TData>[] | undefined
): boolean {
  return Boolean(selectedRows && selectedRows.length > 0);
}

export function createBulkActionContext<TData>(
  selectedRows: Row<TData>[]
): BulkActionContext<TData> {
  return {
    selectedRows,
    selectedOriginalRows: selectedRows.map((row) => row.original),
    selectedCount: selectedRows.length,
  };
}

const isValidBulkAction = <TData,>(
  value: unknown
): value is BulkAction<TData> => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const action = value as Partial<BulkAction<TData>>;

  return (
    typeof action.id === "string" &&
    action.id.length > 0 &&
    typeof action.label === "string" &&
    action.label.length > 0 &&
    typeof action.icon === "function" &&
    typeof action.onClick === "function"
  );
};

export function resolveCustomBulkActions<TData>({
  context,
  customBulkActions,
}: {
  context: BulkActionContext<TData>;
  customBulkActions?: CustomBulkActionsInput<TData>;
}): BulkAction<TData>[] {
  if (!customBulkActions) {
    return [];
  }

  const resolvedActions =
    typeof customBulkActions === "function"
      ? customBulkActions(context)
      : customBulkActions;

  if (!Array.isArray(resolvedActions)) {
    return [];
  }

  return resolvedActions.filter(isValidBulkAction<TData>);
}

export function resolveBulkActionDisabled<TData>({
  action,
  context,
}: {
  action: BulkAction<TData>;
  context: BulkActionContext<TData>;
}): boolean {
  if (typeof action.disabled === "function") {
    return action.disabled(context);
  }

  return action.disabled === true;
}

export function buildBulkActionsMenuActionTabs<TData>({
  bulkActionAppearance,
  canSelectAll,
  customBulkActions,
  isSelectingAll,
  selectAllCount,
  selectAllLimit,
  selectedRows,
  showBulkDelete,
  showBulkEdit,
  showBulkExport,
  tagActions,
}: BulkActionsMenuActionTabsOptions<TData>): BulkActionsMenuActionTab<TData>[] {
  const selectedCount = selectedRows.length;
  const context = createBulkActionContext(selectedRows);
  const customActionTabs = resolveCustomBulkActions({
    context,
    customBulkActions,
  }).map((action) => ({
    action,
    color: action.color,
    disabled: resolveBulkActionDisabled({ action, context }),
    icon: action.icon,
    id: action.id,
    kind: "custom" as const,
    label: action.label,
    variant: action.variant ?? "default",
  }));

  const tabs: BulkActionsMenuActionTab<TData>[] = [
    ...(canSelectAll
      ? [
          {
            id: "selectAll" as const,
            icon: isSelectingAll ? Loader2 : CheckCheck,
            kind: "built-in" as const,
            translationKey:
              selectAllLimit === undefined
                ? "bulk.select_all"
                : "bulk.select_all_limit",
            translationParams: {
              count: selectAllCount ?? selectedCount,
              max: selectAllLimit ?? 0,
            },
            variant: "default" as const,
            disabled: isSelectingAll || selectAllLimit !== undefined,
          },
        ]
      : []),
    ...(showBulkEdit
      ? [
          {
            id: "edit" as const,
            icon: Edit,
            kind: "built-in" as const,
            translationKey: "actions.edit",
            variant: "default" as const,
          },
        ]
      : []),
    ...(tagActions
      ? [
          {
            id: "addTags" as const,
            icon: BadgePlus,
            kind: "built-in" as const,
            label: tagActions.addLabel,
            translationKey: "tags.addTags",
            variant: "default" as const,
          },
          {
            id: "removeTags" as const,
            icon: BadgeMinus,
            kind: "built-in" as const,
            label: tagActions.removeLabel,
            translationKey: "tags.removeTags",
            variant: "default" as const,
          },
        ]
      : []),
    {
      id: "copy" as const,
      icon: Copy,
      kind: "built-in" as const,
      translationKey: "actions.copy",
      variant: "default" as const,
    },
    ...(showBulkExport
      ? [
          {
            id: "export" as const,
            icon: Download,
            kind: "built-in" as const,
            translationKey: "actions.export",
            variant: "default" as const,
          },
        ]
      : []),
    ...customActionTabs,
    ...(showBulkDelete
      ? [
          {
            id: "delete" as const,
            icon: Trash2,
            kind: "built-in" as const,
            translationKey: "actions.delete",
            variant: "destructive" as const,
          },
        ]
      : []),
  ];

  return tabs.map((tab) => {
    if (tab.kind === "custom") {
      return tab;
    }
    const appearance = bulkActionAppearance?.[tab.id];
    return {
      ...tab,
      color: appearance?.color,
      icon:
        tab.id === "selectAll" && isSelectingAll
          ? tab.icon
          : (appearance?.icon ?? tab.icon),
      label: appearance?.label ?? tab.label,
      variant: appearance?.variant ?? tab.variant,
    };
  });
}

export async function executeCustomBulkAction<TData>({
  action,
  context,
}: {
  action: BulkAction<TData>;
  context: BulkActionContext<TData>;
}): Promise<BulkActionResult | undefined> {
  if (resolveBulkActionDisabled({ action, context })) {
    return;
  }

  try {
    const rawResult = await Promise.resolve(action.onClick(context));
    return normalizeBulkActionResult(
      rawResult,
      DEFAULT_CUSTOM_BULK_ACTION_RESULT
    );
  } catch (error) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : "Bulk action failed.";
    return {
      ...DEFAULT_CUSTOM_BULK_ACTION_FAILURE_RESULT,
      message,
    };
  }
}

export function applyCustomBulkActionResult({
  onClearSelection,
  onDismissMenu,
  result,
}: {
  onClearSelection?: () => void;
  onDismissMenu?: () => void;
  result: BulkActionResult;
}): void {
  if (result.clearSelection) {
    onClearSelection?.();
  }

  if (result.closeMenu) {
    onDismissMenu?.();
  }
}

function showBulkActionResultMessage(result: BulkActionResult): void {
  if (!result.message || result.message.trim().length === 0) {
    return;
  }

  if (result.success) {
    toast.success(result.message);
    return;
  }

  toast.error(result.message);
}

export function shouldIgnoreOutsideClickForBulkMenu(
  state: Pick<
    BulkMenuOutsideClickState,
    "isConfirmingAction" | "showConfirmation"
  >
): boolean {
  return state.showConfirmation || state.isConfirmingAction;
}

export function getBulkMenuStateAfterOutsideClick(
  state: BulkMenuOutsideClickState
): BulkMenuOutsideClickState {
  if (shouldIgnoreOutsideClickForBulkMenu(state)) {
    return state;
  }

  return {
    ...state,
    hoveredAction: null,
    selectedAction: null,
    showConfirmation: false,
  };
}

async function executeImmediateBulkAction<TData>({
  actionId,
  onBulkEdit,
  onBulkExport,
  selectedRows,
}: {
  actionId: "edit" | "export";
  onBulkEdit?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  onBulkExport?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  selectedRows: Row<TData>[];
}): Promise<BulkActionResult> {
  try {
    if (actionId === "edit") {
      const rawResult = await Promise.resolve(onBulkEdit?.(selectedRows));
      return normalizeBulkActionResult(
        rawResult,
        DEFAULT_BULK_ACTION_RESULTS[actionId]
      );
    }

    const rawResult = await Promise.resolve(onBulkExport?.(selectedRows));
    return normalizeBulkActionResult(
      rawResult,
      DEFAULT_BULK_ACTION_RESULTS[actionId]
    );
  } catch {
    return {
      ...DEFAULT_BULK_ACTION_RESULTS[actionId],
      closeMenu: false,
      success: false,
    };
  }
}

async function executeConfirmableBulkAction<TData>({
  action,
  onBulkCopy,
  onBulkDelete,
  selectedRows,
}: {
  action: ConfirmableMenuActionId;
  onBulkCopy?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  onBulkDelete?: (
    rows: Row<TData>[]
  ) => Promise<BulkDeleteCustomHandlerResult> | BulkDeleteCustomHandlerResult;
  selectedRows: Row<TData>[];
}): Promise<BulkActionResult> {
  try {
    if (action === "copy") {
      const rawResult = await Promise.resolve(onBulkCopy?.(selectedRows));
      return normalizeBulkActionResult(
        rawResult,
        DEFAULT_BULK_ACTION_RESULTS[action]
      );
    }

    const rawResult = await Promise.resolve(onBulkDelete?.(selectedRows));
    return normalizeBulkActionResult(
      rawResult,
      DEFAULT_BULK_ACTION_RESULTS[action]
    );
  } catch {
    return {
      ...DEFAULT_BULK_ACTION_RESULTS[action],
      closeMenu: false,
      success: false,
    };
  }
}

export async function executeConfirmableBulkActionWithLock<TData>({
  action,
  lockRef,
  onBulkCopy,
  onBulkDelete,
  selectedRows,
}: {
  action: ConfirmableMenuActionId;
  lockRef: { current: boolean };
  onBulkCopy?: (
    rows: Row<TData>[]
  ) => Promise<BulkActionCustomHandlerResult> | BulkActionCustomHandlerResult;
  onBulkDelete?: (
    rows: Row<TData>[]
  ) => Promise<BulkDeleteCustomHandlerResult> | BulkDeleteCustomHandlerResult;
  selectedRows: Row<TData>[];
}): Promise<BulkActionResult | undefined> {
  if (lockRef.current) {
    return;
  }

  lockRef.current = true;
  try {
    return await executeConfirmableBulkAction({
      action,
      onBulkCopy,
      onBulkDelete,
      selectedRows,
    });
  } finally {
    lockRef.current = false;
  }
}

/**
 * BulkActionsMenu Component
 *
 * Displays an overlay menu with expandable tabs for bulk actions
 * when multiple rows are selected in the data table
 */
export function BulkActionsMenu<TData>({
  selectedRows,
  onBulkEdit,
  onBulkDelete,
  onBulkCopy,
  onBulkExport,
  customBulkActions,
  onClearSelection,
  onClose,
  className,
  showBulkExport = true,
  showBulkEdit = true,
  showBulkDelete = true,
  positionMode = "anchored",
  canSelectAll = false,
  selectAllCount,
  selectAllLimit,
  onSelectAll,
  isSelectingAll = false,
  viewportBottomOffset,
  viewportTopOffset,
  tagActions,
  deleteConfirmation,
  bulkActionAppearance,
}: BulkActionsMenuProps<TData>) {
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isConfirmingAction, setIsConfirmingAction] = useState(false);
  const [dismissedSelectionKey, setDismissedSelectionKey] = useState<
    string | null
  >(null);
  const pendingActionRef = useRef<BulkActionsMenuActionTab<TData> | null>(null);
  const confirmationLockRef = useRef(false);
  const outsideClickRef = useRef<HTMLDivElement>(null);
  const typedInputRef = useRef<HTMLInputElement>(null);
  const [typedConfirmation, setTypedConfirmation] = useState("");
  const { t } = useTranslations();
  const locale = useLocale();
  const showSelectAllAction = canSelectAll && typeof onSelectAll === "function";
  const selectedRowsKey = useMemo(
    () => selectedRows.map((row) => row.id).join("|"),
    [selectedRows]
  );
  const actionContext = useMemo(
    () => createBulkActionContext(selectedRows),
    [selectedRows]
  );
  const selectedCount = actionContext.selectedCount;
  const actionTabs = useMemo(
    () =>
      buildBulkActionsMenuActionTabs({
        bulkActionAppearance,
        canSelectAll: showSelectAllAction,
        customBulkActions,
        isSelectingAll,
        selectAllCount,
        selectAllLimit,
        selectedRows,
        showBulkDelete,
        showBulkEdit,
        showBulkExport,
        tagActions,
      }),
    [
      selectAllLimit,
      bulkActionAppearance,
      customBulkActions,
      isSelectingAll,
      selectAllCount,
      selectedRows,
      showBulkDelete,
      showBulkEdit,
      showBulkExport,
      showSelectAllAction,
      tagActions,
    ]
  );

  useOnClickOutside(outsideClickRef as RefObject<HTMLElement>, () => {
    const nextState = getBulkMenuStateAfterOutsideClick({
      hoveredAction,
      isConfirmingAction,
      selectedAction,
      showConfirmation,
    });

    setHoveredAction(nextState.hoveredAction);
    setSelectedAction(nextState.selectedAction);
    setShowConfirmation(nextState.showConfirmation);
  });

  if (
    !shouldRenderBulkActionsMenu(selectedRows) ||
    dismissedSelectionKey === selectedRowsKey
  ) {
    return null;
  }

  const typedLabels = detailLabels(locale);
  const typedExpected = deleteConfirmationValue(
    deleteConfirmation,
    { count: selectedCount },
    typedLabels
  );
  const typedConfirmed = deleteConfirmationMatches(
    typedExpected,
    typedConfirmation,
    deleteConfirmation
  );

  const dismissMenu = () => {
    setDismissedSelectionKey(selectedRowsKey);
  };

  const handleCustomActionResult = (result: BulkActionResult | undefined) => {
    if (!result) {
      return;
    }

    showBulkActionResultMessage(result);
    applyCustomBulkActionResult({
      result,
      onClearSelection: onClearSelection ?? onClose,
      onDismissMenu: dismissMenu,
    });
  };

  const tagHandlers = {
    addTags: tagActions?.onAdd,
    removeTags: tagActions?.onRemove,
  };

  const handleTabClick = (tab: BulkActionsMenuActionTab<TData>) => {
    if (isConfirmingAction) {
      return;
    }

    if (tab.disabled) {
      return;
    }

    if (tab.kind === "custom") {
      if (tab.action.confirm) {
        pendingActionRef.current = tab;
        setSelectedAction(tab.id);
        setShowConfirmation(true);
        return;
      }

      executeCustomBulkAction({
        action: tab.action,
        context: actionContext,
      }).then(handleCustomActionResult);
      return;
    }

    if (tab.id === "selectAll") {
      if (!onSelectAll || isSelectingAll) {
        return;
      }

      Promise.resolve(onSelectAll()).catch(() => undefined);
      return;
    }

    const tagHandler = tagHandlers[tab.id as "addTags" | "removeTags"];
    if (tagHandler) {
      tagHandler();
      return;
    }

    if (tab.id === "edit" || tab.id === "export") {
      executeImmediateBulkAction({
        actionId: tab.id,
        onBulkEdit,
        onBulkExport,
        selectedRows,
      }).then((result) => {
        if (result.closeMenu) {
          onClose?.();
        }
      });
      return;
    }

    pendingActionRef.current = tab;
    setTypedConfirmation("");
    setSelectedAction(tab.id);
    setShowConfirmation(true);
  };

  const handleConfirmAction = () => {
    const pendingAction = pendingActionRef.current;
    if (
      !pendingAction ||
      confirmationLockRef.current ||
      isConfirmingAction ||
      (pendingAction.id === "delete" && !typedConfirmed)
    ) {
      return;
    }

    setIsConfirmingAction(true);
    if (pendingAction.kind === "custom") {
      confirmationLockRef.current = true;
      executeCustomBulkAction({
        action: pendingAction.action,
        context: actionContext,
      })
        .then(handleCustomActionResult)
        .finally(() => {
          confirmationLockRef.current = false;
          pendingActionRef.current = null;
          setSelectedAction(null);
          setShowConfirmation(false);
          setIsConfirmingAction(false);
        });
      return;
    }

    if (pendingAction.id !== "copy" && pendingAction.id !== "delete") {
      pendingActionRef.current = null;
      setSelectedAction(null);
      setShowConfirmation(false);
      setIsConfirmingAction(false);
      return;
    }

    executeConfirmableBulkActionWithLock({
      action: pendingAction.id,
      lockRef: confirmationLockRef,
      onBulkCopy,
      onBulkDelete,
      selectedRows,
    })
      .then((result) => {
        if (result?.closeMenu) {
          onClose?.();
        }
      })
      .finally(() => {
        pendingActionRef.current = null;
        setSelectedAction(null);
        setShowConfirmation(false);
        setIsConfirmingAction(false);
      });
  };

  const handleCancel = () => {
    if (isConfirmingAction || confirmationLockRef.current) {
      return;
    }
    pendingActionRef.current = null;
    setSelectedAction(null);
    setShowConfirmation(false);
  };

  const handleClose = () => {
    if (isConfirmingAction || confirmationLockRef.current) {
      return;
    }
    pendingActionRef.current = null;
    setSelectedAction(null);
    setHoveredAction(null);
    setShowConfirmation(false);
    onClose?.();
  };

  const getSelectedAction = () => {
    return actionTabs.find((tab) => tab.id === selectedAction);
  };

  const getActionLabel = (tab: BulkActionsMenuActionTab<TData> | undefined) => {
    if (!tab) {
      return "";
    }

    if (tab.kind === "custom") {
      return tab.label;
    }
    return tab.label ?? t(tab.translationKey, tab.translationParams);
  };

  const resolveConfirmText = (
    value: string | ((ctx: BulkActionContext<TData>) => string) | undefined
  ) => {
    return typeof value === "function" ? value(actionContext) : value;
  };

  const selectedActionTab = getSelectedAction();
  const builtInConfirmation =
    selectedActionTab?.kind === "built-in"
      ? bulkActionAppearance?.[selectedActionTab.id]
      : undefined;
  const customConfirmation =
    selectedActionTab?.kind === "custom"
      ? selectedActionTab.action.confirm
      : undefined;
  const hasDeleteDescription =
    selectedActionTab?.kind === "built-in"
      ? selectedActionTab.id === "delete"
      : selectedActionTab?.variant === "destructive";

  const getConfirmationTitle = () =>
    builtInConfirmation?.confirmTitle ??
    (resolveConfirmText(customConfirmation?.title) ||
      t("bulk.confirm_title", {
        action: getActionLabel(selectedActionTab),
        count: selectedCount,
      }));

  const getConfirmationDescription = () =>
    builtInConfirmation?.confirmDescription ??
    (resolveConfirmText(customConfirmation?.description) ||
      (hasDeleteDescription
        ? t("bulk.confirm_delete_description")
        : t("bulk.confirm_copy_description", { count: selectedCount })));

  const getCancelLabel = () =>
    resolveConfirmText(customConfirmation?.cancelLabel) || t("actions.cancel");

  const getConfirmLabel = () => {
    if (isConfirmingAction) {
      return t("common.loading");
    }
    return (
      builtInConfirmation?.confirmLabel ??
      builtInConfirmation?.label ??
      (resolveConfirmText(customConfirmation?.confirmLabel) ||
        t("actions.confirm"))
    );
  };

  return (
    <LazyMotion features={domAnimation}>
      <div
        className={getBulkActionsMenuWrapperClassName({
          className,
          positionMode,
        })}
        style={getBulkActionsMenuWrapperStyle({
          positionMode,
          viewportBottomOffset,
          viewportTopOffset,
        })}
      >
        <div className="pointer-events-auto flex flex-col items-center gap-4">
          {/* Confirmation dialog (consistent AlertDialog for copy/delete) */}
          <AlertDialog
            onOpenChange={(open) => {
              if (
                !(open || isConfirmingAction || confirmationLockRef.current)
              ) {
                handleCancel();
              }
            }}
            open={showConfirmation && !!selectedAction}
          >
            <AlertDialogContent
              initialFocus={
                selectedAction === "delete" && typedExpected !== undefined
                  ? typedInputRef
                  : undefined
              }
            >
              <AlertDialogHeader>
                <AlertDialogTitle>{getConfirmationTitle()}</AlertDialogTitle>
                <AlertDialogDescription>
                  {getConfirmationDescription()}
                </AlertDialogDescription>
              </AlertDialogHeader>
              {selectedAction === "delete" && typedExpected !== undefined ? (
                <TypedConfirmation
                  confirmation={deleteConfirmation}
                  disabled={isConfirmingAction}
                  expected={typedExpected}
                  inputRef={typedInputRef}
                  labels={typedLabels}
                  onChange={setTypedConfirmation}
                  onSubmit={handleConfirmAction}
                  value={typedConfirmation}
                />
              ) : null}
              <AlertDialogFooter>
                <AlertDialogCancel
                  disabled={isConfirmingAction}
                  onClick={handleCancel}
                >
                  {getCancelLabel()}
                </AlertDialogCancel>
                <AlertDialogAction
                  className={
                    !selectedActionTab?.color &&
                    selectedActionTab?.variant === "destructive"
                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      : undefined
                  }
                  disabled={
                    isConfirmingAction ||
                    (selectedAction === "delete" && !typedConfirmed)
                  }
                  onClick={handleConfirmAction}
                  style={{ color: selectedActionTab?.color }}
                  variant={selectedActionTab?.color ? "outline" : "default"}
                >
                  {getConfirmLabel()}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Main menu with custom expandable tabs */}
          <div
            className="flex flex-wrap items-center gap-1 rounded-2xl bg-primary p-1 pl-2 text-primary-foreground shadow-xl sm:rounded-full"
            data-slot="bulk-actions-bar"
            ref={outsideClickRef}
          >
            {/* Count indicator */}
            <div className="flex items-center gap-2 px-3">
              <div className="h-2 w-2 animate-pulse rounded-full bg-primary-foreground" />
              <span className="font-medium text-sm">
                {t("selection.rows", { count: selectedCount })}
              </span>
            </div>

            {/* Action tabs */}
            {actionTabs.map((tab) => {
              const Icon = tab.icon;
              const isExpanded =
                hoveredAction === tab.id || selectedAction === tab.id;

              return (
                <m.button
                  animate="animate"
                  aria-label={getActionLabel(tab)}
                  className={cn(
                    "relative flex items-center rounded-full px-4 py-2 font-medium text-sm outline-none transition-colors duration-300 hover:bg-primary-foreground/15 focus-visible:ring-2 focus-visible:ring-primary-foreground/70",
                    tab.disabled &&
                      (tab.kind === "built-in" && tab.id === "selectAll"
                        ? "cursor-wait opacity-70"
                        : "cursor-not-allowed opacity-50"),
                    tab.variant === "destructive"
                      ? BULK_DESTRUCTIVE_TEXT
                      : "text-primary-foreground/80 hover:text-primary-foreground"
                  )}
                  custom={isExpanded}
                  disabled={tab.disabled}
                  initial={false}
                  key={tab.id}
                  onBlur={() => setHoveredAction(null)}
                  onClick={() => handleTabClick(tab)}
                  onFocus={() => setHoveredAction(tab.id)}
                  onMouseEnter={() => setHoveredAction(tab.id)}
                  onMouseLeave={() => setHoveredAction(null)}
                  style={{ color: tab.color }}
                  transition={transition}
                  type="button"
                  variants={buttonVariants}
                >
                  <Icon
                    className={cn(
                      tab.kind === "built-in" &&
                        tab.id === "selectAll" &&
                        isSelectingAll &&
                        "animate-spin"
                    )}
                    size={20}
                  />
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <m.span
                        animate="animate"
                        className="overflow-hidden whitespace-nowrap"
                        exit="exit"
                        initial="initial"
                        transition={transition}
                        variants={spanVariants}
                      >
                        {getActionLabel(tab)}
                      </m.span>
                    )}
                  </AnimatePresence>
                </m.button>
              );
            })}

            {/* Separator */}
            <div
              aria-hidden="true"
              className="mx-1 h-6 w-px bg-primary-foreground/25"
            />

            {/* Close button */}
            <Button
              aria-label={t("bulk.close_menu")}
              className="h-8 w-8 rounded-full p-0 text-primary-foreground/80 hover:bg-primary-foreground/15 hover:text-primary-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-primary-foreground/70 dark:hover:bg-primary-foreground/15"
              onClick={handleClose}
              size="sm"
              variant="ghost"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </LazyMotion>
  );
}
