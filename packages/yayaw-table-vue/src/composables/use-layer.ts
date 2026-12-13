import {
  type ComputedRef,
  computed,
  getCurrentInstance,
  type InjectionKey,
  inject,
  onBeforeUnmount,
  provide,
  type Ref,
  ref,
  useId,
  watch,
} from "vue";
import {
  documentLayerStack,
  type LayerDismissReason,
  type LayerKind,
  layerZIndexValue,
} from "../layers";
import "../layers.css";

/**
 * Stacking layers of the Vue edition, the counterpart of React's
 * `LayerProvider` / `useLayerContainer()`. A surface (drawer, modal, stacked
 * panel, bulk editor) calls `provideLayerSurface()` and renders a
 * `.yayaw-layer-host` element; the lists, menus, calendars and tooltips
 * opened inside it teleport there (`useLayerTarget()`), above its content.
 */
export interface LayerContext {
  /** Depth of the surface; -1 on the page itself. */
  depth: number;
  /** The surface's portal host, once mounted. */
  host: Readonly<Ref<HTMLElement | undefined>>;
  /** Stack id of the surface. */
  id?: string;
}

export const LAYER_CONTEXT: InjectionKey<LayerContext> =
  Symbol("yayaw-table-layer");

const PAGE_LAYER: LayerContext = { depth: -1, host: ref<HTMLElement>() };

/** The layer around the caller (the page when no surface provides one). */
export function useLayerContext(): LayerContext {
  return getCurrentInstance() ? inject(LAYER_CONTEXT, PAGE_LAYER) : PAGE_LAYER;
}

/** Depth of the surface around the caller: -1 on the page, 0 in a first drawer or modal. */
export function useLayerDepth(): number {
  return useLayerContext().depth;
}

/**
 * The `to` of a Reka portal or a `<Teleport>` opened here: the surface's
 * layer host inside a drawer or modal, `"body"` on the page.
 */
export function useLayerTarget(): ComputedRef<HTMLElement | string> {
  const layer = useLayerContext();
  return computed(() => layer.host.value ?? "body");
}

/** Like `useLayerTarget()`, without the `"body"` fallback. */
export function useLayerContainer(): Readonly<Ref<HTMLElement | undefined>> {
  return useLayerContext().host;
}

/** The z-index (CSS value) of a layer kind at the caller's depth. */
export function useLayerZIndex(kind: LayerKind): string {
  const depth = useLayerContext().depth;
  return layerZIndexValue(
    kind,
    kind === "surface" || kind === "overlay" ? depth : 0
  );
}

/**
 * Keeps an open list or panel on the page's layer stack while `active`, so
 * the surfaces below it know they are covered. `dismiss` lets the stack close
 * it on Escape or an outside press, one layer at a time.
 */
export function useLayerEntry(
  active: Readonly<Ref<boolean>>,
  options: {
    dismiss?: (reason: LayerDismissReason) => void;
    contains?: (node: Node) => boolean;
    kind?: "popover" | "surface";
    id?: string;
  } = {}
): string {
  const layer = useLayerContext();
  const id = options.id ?? `layer-${useId()}`;
  let release: (() => void) | undefined;
  const stop = () => {
    release?.();
    release = undefined;
  };
  watch(
    active,
    (open) => {
      stop();
      if (!open || typeof document === "undefined") {
        return;
      }
      release = documentLayerStack(document).register({
        id,
        kind: options.kind ?? "popover",
        depth: Math.max(
          options.kind === "surface" ? layer.depth + 1 : layer.depth,
          0
        ),
        dismiss: options.dismiss,
        contains: options.contains,
      });
    },
    { immediate: true }
  );
  onBeforeUnmount(stop);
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

/**
 * Declares a surface: its descendants read their depth from it and teleport
 * their lists into `host`. Returns the surface's depth, inline z-index styles
 * for the surface and its veil, and its stack id. Surfaces nest without limit.
 */
export function provideLayerSurface(options: {
  host: Readonly<Ref<HTMLElement | undefined>>;
  /** Whether the surface is open (it is on the stack only then). */
  open?: Readonly<Ref<boolean>>;
  dismiss?: (reason: LayerDismissReason) => void;
}): {
  depth: number;
  id: string;
  surfaceStyle: { zIndex: string; "--yayaw-layer-depth": string };
  overlayStyle: { zIndex: string };
} {
  const parent = useLayerContext();
  const depth = parent.depth + 1;
  const id = `surface-${useId()}`;
  provide(LAYER_CONTEXT, { depth, host: options.host, id });
  useLayerEntry(options.open ?? ref(true), {
    id,
    kind: "surface",
    dismiss: options.dismiss,
    contains: (node) =>
      options.host.value?.parentElement?.contains(node) ?? false,
  });
  return {
    depth,
    id,
    surfaceStyle: {
      zIndex: layerZIndexValue("surface", depth),
      "--yayaw-layer-depth": String(depth),
    },
    overlayStyle: { zIndex: layerZIndexValue("overlay", depth) },
  };
}
