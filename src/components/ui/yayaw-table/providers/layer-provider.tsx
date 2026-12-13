"use client";

import {
  type CSSProperties,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { DrawerFormPortalContainerContext } from "../components/forms/drawer-form-portal-context";
import {
  documentLayerStack,
  LAYER_PORTAL_ATTRIBUTE,
  type LayerDismissReason,
  type LayerKind,
  layerZIndexValue,
} from "../utils/layers";
import "../utils/layers.css";

interface LayerContextValue {
  /** Depth of the surface the children belong to; -1 on the page itself. */
  depth: number;
  /** Where the surface's lists, menus, calendars and tooltips are portalled. */
  container: RefObject<HTMLElement | null> | null;
  /** Stack id of the surface, when it registered one. */
  id?: string;
}

const PAGE_LAYER: LayerContextValue = { depth: -1, container: null };

const LayerContext = createContext<LayerContextValue>(PAGE_LAYER);

/** The depth of the surface around the caller: -1 on the page, 0 in a first drawer or modal. */
export function useLayerDepth(): number {
  return useContext(LayerContext).depth;
}

/**
 * Where a list, menu, calendar or tooltip opened here is portalled: inside
 * the surface around it (drawer, modal, stacked panel), so its focus trap and
 * outside presses treat the list as part of it; `undefined` on the page,
 * where lists go to `document.body`.
 */
export function useLayerContainer(): RefObject<HTMLElement | null> | undefined {
  const layer = useContext(LayerContext);
  const legacy = useContext(DrawerFormPortalContainerContext);
  return layer.container ?? legacy ?? undefined;
}

/** The z-index (CSS value) of a layer kind at the caller's depth. */
export function useLayerZIndex(kind: LayerKind): string {
  const depth = useContext(LayerContext).depth;
  // Lists inside a surface stack inside its portal host, above its content.
  return layerZIndexValue(kind, kind === "surface" || kind === "overlay" ? depth : 0);
}

/**
 * Keeps an open list or panel on the page's layer stack while it is mounted,
 * so the surfaces below it know they are covered (Escape and outside presses
 * then close the list first). `dismiss` makes the stack close it itself.
 */
export function useLayerEntry({
  active = true,
  dismiss,
  contains,
  isOpen,
  kind = "popover",
}: {
  active?: boolean;
  isOpen?: () => boolean;
  dismiss?: (reason: LayerDismissReason) => void;
  contains?: (node: Node) => boolean;
  kind?: "popover" | "surface";
} = {}): string {
  const depth = useContext(LayerContext).depth;
  const id = useId();
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;
  const containsRef = useRef(contains);
  containsRef.current = contains;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const managed = Boolean(dismiss);
  useEffect(() => {
    if (!active || typeof document === "undefined") {
      return;
    }
    return documentLayerStack(document).register({
      id,
      kind,
      depth: Math.max(depth, 0),
      dismiss: managed
        ? (reason) => dismissRef.current?.(reason)
        : undefined,
      contains: (node) => containsRef.current?.(node) ?? false,
      isOpen: () => isOpenRef.current?.() ?? true,
    });
  }, [active, depth, id, kind, managed]);
  return id;
}

/** Whether a layer is the top one of the page's stack (nothing opened above it). */
export function isTopLayer(id: string): boolean {
  if (typeof document === "undefined") {
    return true;
  }
  const stack = documentLayerStack(document);
  return stack.layers().length === 0 || stack.isTop(id);
}

/** Whether a popup element is open: Base UI marks it `data-open` / `data-closed`. */
const popupIsOpen = (popup: Element | null | undefined): boolean =>
  !popup?.hasAttribute("data-closed");

/**
 * Registers the list it sits in while that list is open. Some popups (a
 * select's list) stay mounted while closed: the marker follows the popup's
 * `data-open` / `data-closed` state, so a closed list never covers its surface.
 */
export function LayerMarker({
  dismiss,
}: {
  dismiss?: (reason: LayerDismissReason) => void;
}) {
  const [node, setNode] = useState<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const popup = node?.parentElement;
    if (!popup || typeof MutationObserver === "undefined") {
      return;
    }
    let closing: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(closing);
      if (popupIsOpen(popup)) {
        setOpen(true);
        return;
      }
      // The primitive gives the focus back as it closes: leave the stack after.
      closing = setTimeout(() => setOpen(false), 0);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(popup, {
      attributeFilter: ["data-closed", "data-open"],
      attributes: true,
    });
    return () => {
      clearTimeout(closing);
      observer.disconnect();
    };
  }, [node]);
  useLayerEntry({
    active: open,
    dismiss,
    isOpen: () => {
      const popup = node?.parentElement;
      return popup ? popupIsOpen(popup) : true;
    },
  });
  return <span data-yayaw-layer-marker="" hidden ref={setNode} />;
}

/**
 * Declares a surface (drawer, modal, stacked panel, bulk editor): its
 * children read their depth from it and portal their lists into its host,
 * a zero-size element stacked above the surface's content. Surfaces nest
 * without limit; each one is 10 above the surface that opened it.
 */
export function LayerProvider({
  children,
  depth: depthProp,
  container: containerProp,
  id: idProp,
  onDismiss,
}: {
  children: ReactNode;
  /** Stack id of the surface, to ask `isTopLayer(id)` before closing it. */
  id?: string;
  /** Explicit depth; one more than the surrounding surface by default. */
  depth?: number;
  /** Portal target to use instead of the provider's own host element. */
  container?: RefObject<HTMLElement | null> | null;
  /** Lets the stack close this surface on Escape or an outside press, one layer at a time. */
  onDismiss?: (reason: LayerDismissReason) => void;
}) {
  const parent = useContext(LayerContext);
  const depth = depthProp ?? parent.depth + 1;
  const host = useRef<HTMLDivElement>(null);
  const id = useLayerEntryAt(depth, onDismiss, containerProp ?? host, idProp);
  const value = useMemo<LayerContextValue>(
    () => ({ depth, container: containerProp ?? host, id }),
    [containerProp, depth, id]
  );
  return (
    <LayerContext.Provider value={value}>
      {children}
      {containerProp ? null : (
        <div
          {...{ [LAYER_PORTAL_ATTRIBUTE]: String(depth) }}
          className="yayaw-layer-host"
          ref={host}
        />
      )}
    </LayerContext.Provider>
  );
}

function useLayerEntryAt(
  depth: number,
  dismiss: ((reason: LayerDismissReason) => void) | undefined,
  host: RefObject<HTMLElement | null>,
  idProp?: string
): string {
  const generated = useId();
  const id = idProp ?? generated;
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;
  const managed = Boolean(dismiss);
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    return documentLayerStack(document).register({
      id,
      kind: "surface",
      depth,
      dismiss: managed ? (reason) => dismissRef.current?.(reason) : undefined,
      contains: (node) =>
        host.current?.parentElement?.contains(node) ?? false,
    });
  }, [depth, host, id, managed]);
  return id;
}

/** The inline z-index style of a surface at the depth it is about to open. */
export function useSurfaceLayerStyle(style?: CSSProperties): {
  depth: number;
  style: CSSProperties;
} {
  const depth = useContext(LayerContext).depth + 1;
  return {
    depth,
    style: { zIndex: layerZIndexValue("surface", depth), ...style },
  };
}

/** The id of the surface around the caller, to ask whether it is on top. */
export function useSurfaceLayerId(): string | undefined {
  return useContext(LayerContext).id;
}
