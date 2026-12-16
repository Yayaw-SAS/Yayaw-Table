"use client";

import { flip, offset, shift, useFloating } from "@floating-ui/react-dom";
import type { Column, Table } from "@/components/ui/yayaw-table/tanstack";
import { useAtom, useSetAtom, useStore } from "jotai";
import {
  ArrowDownIcon,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpIcon,
  EyeOffIcon,
  FunnelIcon,
  GripVertical,
  MenuIcon,
  MoveHorizontal,
  PinOff,
  Tags,
} from "lucide-react";
import {
  createContext,
  memo,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/src/components/ui/button";
import {
  columnDragEnabledAtom,
  filterMenuMountedAtom,
  filterMenuRequestAtom,
  tableMenuOpenFilterColumnIdAtom,
  tableMenuOpenToViewAtom,
} from "../../../atoms/table-atoms";
import { useOnClickOutside } from "../../../hooks/use-on-click-outside";
import { useTableConfig } from "../../../hooks/use-table-config";
import { useTableTranslations } from "../../../hooks/use-table-translations";
import { useTagCatalog } from "../../../providers/tag-catalog-provider";
import { ManageTagsDialog } from "../../tags/manage-tags-dialog";

// Debug flag to help track sorting issues
const _DEBUG = false;

interface ColumnMenuProps<TData, TValue> {
  /**
   * Children elements to render inside the trigger
   */
  children?: ReactNode;

  /**
   * The column to show the menu for
   */
  column: Column<TData, TValue>;

  /**
   * The table instance
   */
  table: Table<TData>;

  /**
   * The ID of the table this column belongs to
   */
  tableId?: string;
}

// Create a stable context for translations
const TranslationsContext = createContext<
  ReturnType<typeof useTableTranslations>
>({} as ReturnType<typeof useTableTranslations>);

// Create a stable provider component to prevent unnecessary re-renders
const TranslationsProvider = memo(function TranslationsProviderComponent({
  children,
  translations,
}: {
  children: ReactNode;
  translations: ReturnType<typeof useTableTranslations>;
}) {
  return (
    <TranslationsContext.Provider value={translations}>
      {children}
    </TranslationsContext.Provider>
  );
});

const MENU_ICON_CLASS = "h-3.5 w-3.5";

type MenuItemIconComponent = React.ComponentType<{ className?: string }>;

// Memoized menu item component — accepts icon as component type to avoid inline JSX and unnecessary re-renders
const MenuItem = memo(function MenuItemComponent({
  disabled = false,
  icon: IconComponent,
  label,
  onClick,
}: {
  disabled?: boolean;
  icon: MenuItemIconComponent;
  label: string;
  onClick: () => void;
}) {
  return (
    <div
      className={cn(
        "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 outline-none transition-colors",
        disabled
          ? "cursor-not-allowed text-muted-foreground"
          : "cursor-pointer hover:bg-accent hover:text-accent-foreground"
      )}
      onClick={disabled ? undefined : onClick}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) {
          e.preventDefault();
          onClick?.();
        }
      }}
      role="menuitem"
      tabIndex={0}
    >
      <div className={cn("mr-2", MENU_ICON_CLASS)}>
        <IconComponent className={MENU_ICON_CLASS} />
      </div>
      {label}
    </div>
  );
});

// Memoized sorting menu items — stable callbacks to avoid breaking MenuItem memo
const SortingMenuItems = memo(function SortingMenuItemsComponent({
  canSort,
  onSortAsc,
  onSortDesc,
  sortDirection,
  translations,
}: {
  canSort: boolean;
  onSortAsc: () => void;
  onSortDesc: () => void;
  sortDirection: "asc" | "desc" | false;
  translations: ReturnType<typeof useTableTranslations>;
}) {
  if (!canSort) {
    return null;
  }

  return (
    <>
      <MenuItem
        disabled={sortDirection === "asc"}
        icon={ArrowUpIcon}
        label={translations.columnSortAsc}
        onClick={onSortAsc}
      />
      <MenuItem
        disabled={sortDirection === "desc"}
        icon={ArrowDownIcon}
        label={translations.columnSortDesc}
        onClick={onSortDesc}
      />
    </>
  );
});

// Memoized menu trigger
const MenuTrigger = memo(function MenuTriggerComponent({
  children,
  onClick,
  translations,
}: {
  children?: ReactNode;
  onClick: () => void;
  translations: ReturnType<typeof useTableTranslations>;
}) {
  if (children) {
    return (
      <Button
        aria-label={translations.toggleColumns}
        className={cn(
          "h-full min-h-0 w-full justify-start rounded-none px-0 font-normal text-[length:inherit]",
          "hover:bg-transparent hover:text-inherit",
          "aria-expanded:bg-transparent aria-expanded:text-inherit",
          "dark:hover:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
        )}
        onClick={onClick}
        type="button"
        variant="ghost"
      >
        {children}
      </Button>
    );
  }

  return (
    <Button
      aria-label={translations.toggleColumns}
      className="h-8 w-8 p-2"
      onClick={onClick}
      size="sm"
      type="button"
      variant="ghost"
    >
      <MenuIcon className="h-4 w-4" />
    </Button>
  );
});

// Memoize floating-ui middleware to prevent recreation
const floatingMiddleware = [offset(4), flip(), shift()];

// Memoized floating options
const floatingOptions = {
  middleware: floatingMiddleware,
  placement: "bottom-end" as const,
};

/**
 * Column menu component that provides options for sorting, filtering, and visibility
 */
function ColumnMenuBase<TData, TValue>({
  children,
  column,
  table,
  tableId = "default-table",
}: ColumnMenuProps<TData, TValue>) {
  const [isOpen, setIsOpen] = useState(false);
  const [isManagingTags, setIsManagingTags] = useState(false);
  const translations = useTableTranslations(tableId);
  const tagCatalog = useTagCatalog();
  const canManageTags = tagCatalog?.canManage(column.id) === true;

  // Always call useFloating but only use it when needed
  const floating = useFloating(floatingOptions);

  // Use refs to avoid recreating elements
  const referenceRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Handle click outside
  useOnClickOutside(
    [referenceRef as RefObject<HTMLElement>, menuRef as RefObject<HTMLElement>],
    () => {
      if (isOpen) {
        setIsOpen(false);
      }
    }
  );

  // Set reference ref so floating-ui has the trigger position (reference is inside sortable header)
  useEffect(() => {
    if (referenceRef.current) {
      floating.refs.setReference(referenceRef.current);
    }
  }, [floating.refs]);

  // When menu opens: set floating ref and recalc position (menu is portaled to body to avoid sortable transform)
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const floatingEl = menuRef.current;
    if (floatingEl) {
      floating.refs.setFloating(floatingEl);
      queueMicrotask(() => {
        floating.update();
      });
    }
  }, [isOpen, floating.refs, floating.update]);

  const columnCapabilities = {
    canFilter: column.getCanFilter(),
    canHide: column.getCanHide(),
    canPin: column.getCanPin(),
    // Offered only once the user dragged this column away from its configured width.
    canResetWidth:
      table.options.enableColumnResizing === true &&
      column.getCanResize() &&
      Object.hasOwn(table.store.state.columnSizing ?? {}, column.id),
    canSort: column.getCanSort(),
    isVisible: column.getIsVisible(),
    pinnedPosition: column.getIsPinned(),
    sortDirection: column.getIsSorted(),
  };

  const {
    canFilter,
    canHide,
    canPin,
    canResetWidth,
    canSort,
    isVisible,
    pinnedPosition,
    sortDirection,
  } = columnCapabilities;
  const [isDragEnabled, setIsDragEnabled] = useAtom(
    columnDragEnabledAtom(tableId)
  );
  const setTableMenuOpenToView = useSetAtom(tableMenuOpenToViewAtom(tableId));
  const store = useStore();
  const setTableMenuOpenFilterColumnId = useSetAtom(
    tableMenuOpenFilterColumnIdAtom(tableId)
  );
  const { config } = useTableConfig(tableId);
  const dndFeatureEnabled = config?.table?.enableColumnDnd !== false;
  const effectiveDragEnabled = dndFeatureEnabled && isDragEnabled;

  // Safety: when the feature flag is disabled, force persisted state off.
  useEffect(() => {
    if (!(dndFeatureEnabled === false && isDragEnabled)) {
      return;
    }

    setIsDragEnabled(false);
  }, [dndFeatureEnabled, isDragEnabled, setIsDragEnabled]);

  // Memoize handlers to prevent recreation
  const handleSort = useCallback(
    (desc: boolean) => {
      const sortingObj = [{ desc, id: column.id }];
      queueMicrotask(() => {
        table.setSorting(sortingObj);
      });
      setIsOpen(false);
    },
    [column.id, table]
  );

  const handleToggleVisibility = useCallback(() => {
    column.toggleVisibility(!isVisible);
    setIsOpen(false);
  }, [column, isVisible]);

  const handlePinLeft = useCallback(() => {
    column.pin("start");
    setIsOpen(false);
  }, [column]);

  const handlePinRight = useCallback(() => {
    column.pin("end");
    setIsOpen(false);
  }, [column]);

  const handleUnpin = useCallback(() => {
    column.pin(false);
    setIsOpen(false);
  }, [column]);

  const handleResetWidth = useCallback(() => {
    column.resetSize();
    setIsOpen(false);
  }, [column]);

  const handleToggleDrag = useCallback(() => {
    if (!dndFeatureEnabled) {
      setIsDragEnabled(false);
      setIsOpen(false);
      return;
    }

    setIsDragEnabled(!isDragEnabled);
    setIsOpen(false);
  }, [dndFeatureEnabled, isDragEnabled, setIsDragEnabled]);

  const handleSortAsc = useCallback(() => {
    handleSort(false);
  }, [handleSort]);

  const handleSortDesc = useCallback(() => {
    handleSort(true);
  }, [handleSort]);

  const handleOpenFilters = useCallback(() => {
    // The toolbar's filter menu opens the column's rule as a chip.
    if (store.get(filterMenuMountedAtom(tableId)) > 0) {
      store.set(filterMenuRequestAtom(tableId), column.id);
    } else {
      setTableMenuOpenToView("filters");
      setTableMenuOpenFilterColumnId(column.id);
    }
    setIsOpen(false);
  }, [
    column.id,
    setTableMenuOpenFilterColumnId,
    setTableMenuOpenToView,
    store,
    tableId,
  ]);

  const handleTriggerClick = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleManageTags = useCallback(() => {
    setIsOpen(false);
    setIsManagingTags(true);
  }, []);

  // Memoize trigger component
  const trigger = useMemo(
    () => (
      <div className="h-full w-full" ref={referenceRef}>
        <MenuTrigger
          onClick={handleTriggerClick}
          translations={translations}
        >
          {children}
        </MenuTrigger>
      </div>
    ),
    [children, handleTriggerClick, translations]
  );

  // Memoize menu items to prevent recreation
  const menuItems = useMemo(() => {
    if (!isOpen) {
      return null;
    }

    return (
      <div className="z-50" ref={menuRef} style={floating.floatingStyles}>
        <div className="rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          <div className="text-sm">
            <SortingMenuItems
              canSort={canSort}
              onSortAsc={handleSortAsc}
              onSortDesc={handleSortDesc}
              sortDirection={sortDirection}
              translations={translations}
            />

            {canFilter && (
              <MenuItem
                icon={FunnelIcon}
                label={translations.columnFilter}
                onClick={handleOpenFilters}
              />
            )}

            {canManageTags && tagCatalog ? (
              <MenuItem
                icon={Tags}
                label={tagCatalog.labels.manageTags}
                onClick={handleManageTags}
              />
            ) : null}

            {canPin && (
              <div className="mt-1 border-t pt-1">
                <MenuItem
                  disabled={pinnedPosition === "start"}
                  icon={ArrowLeftToLine}
                  label={translations.columnPinLeft}
                  onClick={handlePinLeft}
                />
                <MenuItem
                  disabled={pinnedPosition === "end"}
                  icon={ArrowRightToLine}
                  label={translations.columnPinRight}
                  onClick={handlePinRight}
                />
                {pinnedPosition && (
                  <MenuItem
                    icon={PinOff}
                    label={translations.columnUnpin}
                    onClick={handleUnpin}
                  />
                )}
              </div>
            )}

            {canResetWidth && (
              <MenuItem
                icon={MoveHorizontal}
                label={translations.columnResetWidth}
                onClick={handleResetWidth}
              />
            )}

            {canHide && (
              <MenuItem
                icon={EyeOffIcon}
                label={translations.columnHide}
                onClick={handleToggleVisibility}
              />
            )}

            {dndFeatureEnabled && (
              <div className="mt-1 border-t pt-1">
                <MenuItem
                  icon={GripVertical}
                  label={
                    translations.columnReorder + (effectiveDragEnabled ? " ✓" : "")
                  }
                  onClick={handleToggleDrag}
                />
                {!effectiveDragEnabled && (
                  <div className="px-2 py-1 text-muted-foreground text-xs">
                    Enable to drag columns in header and here
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }, [
    isOpen,
    floating.floatingStyles,
    canSort,
    handleSortAsc,
    handleSortDesc,
    sortDirection,
    translations,
    canFilter,
    handleOpenFilters,
    canManageTags,
    tagCatalog,
    handleManageTags,
    canPin,
    pinnedPosition,
    handlePinLeft,
    handlePinRight,
    handleUnpin,
    canResetWidth,
    handleResetWidth,
    canHide,
    handleToggleVisibility,
    handleToggleDrag,
    effectiveDragEnabled,
    dndFeatureEnabled,
  ]);

  return (
    <TranslationsProvider translations={translations}>
      <div className="h-full w-full">
        {trigger}
        {menuItems && createPortal(menuItems, document.body)}
        {canManageTags && tagCatalog ? (
          <ManageTagsDialog
            catalog={tagCatalog}
            columnId={column.id}
            onOpenChange={setIsManagingTags}
            open={isManagingTags}
          />
        ) : null}
      </div>
    </TranslationsProvider>
  );
}

export const ColumnMenu = ColumnMenuBase;
