"use client";

/**
 * The table's dialogs and drawers: the host's shadcn components, given a
 * depth on the layer scale (`--z-surface + 10 × depth`) and a portal host for
 * the lists opened inside them. Surfaces nest without limit.
 */

import { type ComponentProps, useId, useRef } from "react";
import { AlertDialogContent as ShadcnAlertDialogContent } from "@/src/components/ui/alert-dialog";
import { DialogContent as ShadcnDialogContent } from "@/src/components/ui/dialog";
import { DrawerContent as ShadcnDrawerContent } from "@/src/components/ui/drawer";
import {
  isTopLayer,
  LayerProvider,
  useSurfaceLayerStyle,
} from "../../providers/layer-provider";

function LayerHost({
  depth,
  host,
}: {
  depth: number;
  host: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="yayaw-layer-host" data-yayaw-layer={depth} ref={host} />
  );
}

export function DialogContent({
  children,
  style,
  ...props
}: ComponentProps<typeof ShadcnDialogContent>) {
  const host = useRef<HTMLDivElement>(null);
  const layer = useSurfaceLayerStyle(
    typeof style === "object" ? style : undefined
  );
  return (
    <ShadcnDialogContent style={layer.style} {...props}>
      <LayerProvider container={host} depth={layer.depth}>
        {children}
      </LayerProvider>
      <LayerHost depth={layer.depth} host={host} />
    </ShadcnDialogContent>
  );
}

export function AlertDialogContent({
  children,
  style,
  ...props
}: ComponentProps<typeof ShadcnAlertDialogContent>) {
  const host = useRef<HTMLDivElement>(null);
  const layer = useSurfaceLayerStyle(
    typeof style === "object" ? style : undefined
  );
  return (
    <ShadcnAlertDialogContent style={layer.style} {...props}>
      <LayerProvider container={host} depth={layer.depth}>
        {children}
      </LayerProvider>
      <LayerHost depth={layer.depth} host={host} />
    </ShadcnAlertDialogContent>
  );
}

/**
 * A vaul drawer. Its Escape and outside-press handling (Radix) runs before
 * the lists opened in it, so it waits until nothing covers it.
 */
export function DrawerContent({
  children,
  onEscapeKeyDown,
  onPointerDownOutside,
  style,
  ...props
}: ComponentProps<typeof ShadcnDrawerContent>) {
  const host = useRef<HTMLDivElement>(null);
  const id = useId();
  const layer = useSurfaceLayerStyle(style);
  return (
    <ShadcnDrawerContent
      onEscapeKeyDown={(event) => {
        if (!isTopLayer(id)) {
          event.preventDefault();
          return;
        }
        onEscapeKeyDown?.(event);
      }}
      onPointerDownOutside={(event) => {
        if (!isTopLayer(id)) {
          event.preventDefault();
          return;
        }
        onPointerDownOutside?.(event);
      }}
      style={layer.style}
      {...props}
    >
      <LayerProvider container={host} depth={layer.depth} id={id}>
        {children}
      </LayerProvider>
      <LayerHost depth={layer.depth} host={host} />
    </ShadcnDrawerContent>
  );
}
