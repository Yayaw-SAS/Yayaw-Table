"use client";

/**
 * The table's lists, menus, calendars, comboboxes and tooltips. They keep the
 * shadcn names, props and tokens, and add what the host's shadcn files cannot
 * know: each one portals into the surface around it (`useLayerContainer`),
 * takes its z-index from the `--z-*` scale, and stays on the page's layer
 * stack while open so Escape and outside presses close it before the drawer
 * or modal below it.
 */

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import {
  LayerMarker,
  useLayerContainer,
  useLayerZIndex,
} from "../../providers/layer-provider";

const POPOVER_CLASSES =
  "bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 flex flex-col gap-4 rounded-md p-4 text-sm shadow-md ring-1 duration-100 data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2 w-72 origin-(--transform-origin) outline-hidden";

type PopoverContentProps = PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    | "align"
    | "alignOffset"
    | "anchor"
    | "collisionPadding"
    | "side"
    | "sideOffset"
  >;

export function PopoverContent({
  align = "center",
  alignOffset = 0,
  anchor,
  children,
  className,
  collisionPadding,
  side = "bottom",
  sideOffset = 4,
  ...props
}: PopoverContentProps) {
  const container = useLayerContainer();
  const zIndex = useLayerZIndex("popover");
  return (
    <PopoverPrimitive.Portal container={container}>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="isolate"
        collisionPadding={collisionPadding}
        positionMethod={container ? "absolute" : undefined}
        side={side}
        sideOffset={sideOffset}
        style={{ zIndex }}
      >
        <PopoverPrimitive.Popup
          className={cn(POPOVER_CLASSES, className)}
          data-slot="popover-content"
          {...props}
        >
          <LayerMarker />
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

const SELECT_CLASSES =
  "bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 min-w-36 rounded-md shadow-md ring-1 duration-100 data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2 relative isolate max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto data-[align-trigger=true]:animate-none";

const SCROLL_BUTTON_CLASSES =
  "bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 w-full";

type SelectContentProps = SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    | "align"
    | "alignOffset"
    | "alignItemWithTrigger"
    | "anchor"
    | "side"
    | "sideOffset"
  >;

export function SelectContent({
  align = "center",
  alignOffset = 0,
  alignItemWithTrigger = true,
  anchor,
  children,
  className,
  side = "bottom",
  sideOffset = 4,
  ...props
}: SelectContentProps) {
  const container = useLayerContainer();
  const zIndex = useLayerZIndex("popover");
  // Inside a surface the list opens under its trigger, not over it.
  const alignItem = container ? false : alignItemWithTrigger;
  return (
    <SelectPrimitive.Portal container={container}>
      <SelectPrimitive.Positioner
        align={align}
        alignItemWithTrigger={alignItem}
        alignOffset={alignOffset}
        anchor={anchor}
        className="isolate"
        positionMethod={container ? "absolute" : undefined}
        side={side}
        sideOffset={sideOffset}
        style={{ zIndex }}
      >
        <SelectPrimitive.Popup
          className={cn(SELECT_CLASSES, className)}
          data-align-trigger={alignItem}
          data-slot="select-content"
          {...props}
        >
          <LayerMarker />
          <SelectPrimitive.ScrollUpArrow
            className={cn(SCROLL_BUTTON_CLASSES, "top-0")}
            data-slot="select-scroll-up-button"
          >
            <ChevronUpIcon />
          </SelectPrimitive.ScrollUpArrow>
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
          <SelectPrimitive.ScrollDownArrow
            className={cn(SCROLL_BUTTON_CLASSES, "bottom-0")}
            data-slot="select-scroll-down-button"
          >
            <ChevronDownIcon />
          </SelectPrimitive.ScrollDownArrow>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

const MENU_CLASSES =
  "data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 bg-popover text-popover-foreground min-w-32 rounded-md p-1 shadow-md ring-1 duration-100 data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2 max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto outline-none data-closed:overflow-hidden";

type DropdownMenuContentProps = MenuPrimitive.Popup.Props &
  Pick<
    MenuPrimitive.Positioner.Props,
    "align" | "alignOffset" | "anchor" | "side" | "sideOffset"
  > & {
    /** Overrides the surface's portal target (a native `<dialog>`, for example). */
    container?: HTMLElement | null;
  };

export function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  anchor,
  children,
  className,
  container: containerProp,
  side = "bottom",
  sideOffset = 4,
  ...props
}: DropdownMenuContentProps) {
  const layerContainer = useLayerContainer();
  const container = containerProp ?? layerContainer;
  const zIndex = useLayerZIndex("popover");
  return (
    <MenuPrimitive.Portal container={container}>
      <MenuPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="isolate outline-none"
        positionMethod={container ? "absolute" : undefined}
        side={side}
        sideOffset={sideOffset}
        style={{ zIndex }}
      >
        <MenuPrimitive.Popup
          className={cn(MENU_CLASSES, className)}
          data-slot="dropdown-menu-content"
          {...props}
        >
          <LayerMarker />
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

export function DropdownMenuSubContent({
  align = "start",
  alignOffset = -3,
  side = "right",
  sideOffset = 0,
  className,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      align={align}
      alignOffset={alignOffset}
      className={cn("w-auto min-w-[96px] shadow-lg", className)}
      data-slot="dropdown-menu-sub-content"
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  );
}

const TOOLTIP_CLASSES =
  "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95";

type TooltipContentProps = TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  >;

export function TooltipContent({
  align = "center",
  alignOffset = 0,
  children,
  className,
  side = "top",
  sideOffset = 4,
  ...props
}: TooltipContentProps) {
  const container = useLayerContainer();
  const zIndex = useLayerZIndex("tooltip");
  return (
    <TooltipPrimitive.Portal container={container}>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        className="isolate"
        positionMethod={container ? "absolute" : undefined}
        side={side}
        sideOffset={sideOffset}
        style={{ zIndex }}
      >
        <TooltipPrimitive.Popup
          className={cn(TOOLTIP_CLASSES, className)}
          data-slot="tooltip-content"
          {...props}
        >
          {children}
          <TooltipPrimitive.Arrow className="size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=inline-end]:top-1/2! data-[side=inline-start]:top-1/2! data-[side=left]:top-1/2! data-[side=right]:top-1/2! data-[side=inline-start]:-right-1 data-[side=left]:-right-1 data-[side=top]:-bottom-2.5 data-[side=inline-end]:-left-1 data-[side=right]:-left-1 data-[side=inline-end]:-translate-y-1/2 data-[side=inline-start]:-translate-y-1/2 data-[side=left]:-translate-y-1/2 data-[side=right]:-translate-y-1/2" />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

const COMBOBOX_CLASSES =
  "bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:border-input/30 overflow-hidden rounded-md shadow-md ring-1 duration-100 *:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-8 *:data-[slot=input-group]:shadow-none data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2 group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+--spacing(7))] origin-(--transform-origin) data-[chips=true]:min-w-(--anchor-width)";

type ComboboxContentProps = ComboboxPrimitive.Popup.Props &
  Pick<
    ComboboxPrimitive.Positioner.Props,
    "align" | "alignOffset" | "anchor" | "side" | "sideOffset"
  >;

export function ComboboxContent({
  align = "start",
  alignOffset = 0,
  anchor,
  children,
  className,
  side = "bottom",
  sideOffset = 6,
  ...props
}: ComboboxContentProps) {
  const container = useLayerContainer();
  const zIndex = useLayerZIndex("popover");
  return (
    <ComboboxPrimitive.Portal container={container}>
      <ComboboxPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="isolate"
        positionMethod={container ? "absolute" : undefined}
        side={side}
        sideOffset={sideOffset}
        style={{ zIndex }}
      >
        <ComboboxPrimitive.Popup
          className={cn(COMBOBOX_CLASSES, className)}
          data-chips={Boolean(anchor)}
          data-slot="combobox-content"
          {...props}
        >
          <LayerMarker />
          {children}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}
