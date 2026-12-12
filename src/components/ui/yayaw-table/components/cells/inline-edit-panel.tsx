"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  useLayerContainer,
  useLayerEntry,
  useLayerZIndex,
} from "../../providers/layer-provider";
import { INLINE_PANEL_MIN_WIDTH } from "../../utils/inline-edit";
import { inlinePanelOwns } from "../../utils/inline-grid";
import type { LayerDismissReason } from "../../utils/layers";

/**
 * React events bubble from a portal to its React parents: the row would take
 * a click in the panel for a row click (and open the record).
 */
const keepInPanel = (event: SyntheticEvent) => event.stopPropagation();

/** Wide editors (long text, JSON) open in a larger panel. */
const WIDE_PANEL_WIDTH = 420;
const VIEWPORT_MARGIN = 8;

interface PanelPosition {
  top: number;
  left: number;
  width: number;
}

/**
 * Where the panel goes: over its cell, at least 280 px wide, kept in the
 * viewport (above the cell when it would leave the bottom). Coordinates are
 * relative to the portal host when the panel opens in a surface.
 */
function panelPosition(
  anchor: HTMLElement,
  panel: HTMLElement | null,
  host: HTMLElement | null | undefined,
  minWidth: number
): PanelPosition {
  const rect = anchor.getBoundingClientRect();
  const viewportWidth = window.innerWidth || rect.right;
  const viewportHeight = window.innerHeight || rect.bottom;
  const width = Math.min(
    Math.max(minWidth, rect.width),
    Math.max(minWidth, viewportWidth - 2 * VIEWPORT_MARGIN)
  );
  const height = panel?.offsetHeight ?? 0;
  let top = rect.top;
  if (height && top + height > viewportHeight - VIEWPORT_MARGIN) {
    top = Math.max(VIEWPORT_MARGIN, rect.bottom - height);
  }
  let left = rect.left;
  if (left + width > viewportWidth - VIEWPORT_MARGIN) {
    left = Math.max(VIEWPORT_MARGIN, viewportWidth - VIEWPORT_MARGIN - width);
  }
  if (host) {
    const origin = host.getBoundingClientRect();
    return { top: top - origin.top, left: left - origin.left, width };
  }
  return { top, left, width };
}

export interface InlineEditPanelProps {
  /** The cell the panel covers. */
  anchor: HTMLElement | null;
  children: ReactNode;
  /** Accessible name ("Edit Price"). */
  label: string;
  /** Keyboard reminder at the bottom. */
  hint?: string;
  /** Long text and JSON: a larger panel. */
  wide?: boolean;
  /** Escape or a press outside, when the editor inside did not handle it. */
  onDismiss?: (reason: LayerDismissReason) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  className?: string;
}

/**
 * The anchored panel of an inline editor: it floats over the cell, on the
 * layer stack (`--z-popover`, inside the surface around the table), so the
 * row keeps its width and height whatever the editor needs.
 */
export function InlineEditPanel({
  anchor,
  children,
  label,
  hint,
  wide = false,
  onDismiss,
  onKeyDown,
  className,
}: InlineEditPanelProps) {
  const container = useLayerContainer();
  const zIndex = useLayerZIndex("popover");
  const panel = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<PanelPosition>();
  const minWidth = wide ? WIDE_PANEL_WIDTH : INLINE_PANEL_MIN_WIDTH;
  const place = useCallback(() => {
    if (anchor) {
      setPosition(
        panelPosition(anchor, panel.current, container?.current, minWidth)
      );
    }
  }, [anchor, container, minWidth]);
  useLayoutEffect(() => {
    place();
    // A second pass once the panel has its height (flip above the cell).
    const frame =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(place)
        : undefined;
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [place]);
  useLayerEntry({
    dismiss: onDismiss,
    contains: (node) =>
      inlinePanelOwns(panel.current, node) || Boolean(anchor?.contains(node)),
  });
  if (typeof document === "undefined") {
    return null;
  }
  const host = container?.current ?? document.body;
  return createPortal(
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: These handlers act on nothing: they keep the panel's events from bubbling through the portal to the row.
    <div
      aria-label={label}
      className={cn(
        "flex flex-col gap-1.5 rounded-md bg-popover p-1.5 text-popover-foreground text-sm shadow-md ring-1 ring-foreground/10",
        className
      )}
      data-inline-panel=""
      data-slot="inline-edit-panel"
      onClick={keepInPanel}
      onContextMenu={keepInPanel}
      onDoubleClick={keepInPanel}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        keepInPanel(event);
      }}
      onMouseDown={keepInPanel}
      onPointerDown={keepInPanel}
      ref={panel}
      role="dialog"
      style={{
        position: container?.current ? "absolute" : "fixed",
        top: position?.top ?? 0,
        left: position?.left ?? 0,
        width: position?.width ?? minWidth,
        zIndex,
      }}
    >
      {children}
      {hint ? (
        <p
          className="px-1 text-[11px] text-muted-foreground leading-tight"
          data-inline-panel-hint=""
        >
          {hint}
        </p>
      ) : null}
    </div>,
    host
  );
}
