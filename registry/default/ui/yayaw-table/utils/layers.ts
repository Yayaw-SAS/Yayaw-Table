/**
 * Stacking layers shared by the React and Vue editions. Every floating part
 * of the table (sticky cells, headers, overlays, drawers and modals, lists,
 * toasts, tooltips) takes its `z-index` from one scale of CSS variables, so
 * the order no longer depends on where an element sits in the DOM.
 *
 * A surface (drawer, modal, stacked panel, bulk editor) has a depth: the
 * table's own surface is 0, a surface opened from it 1, and so on. Its
 * z-index is `--z-surface + 10 × depth`, its veil sits just below, and the
 * lists it opens use `--z-popover + 10 × depth`, so a nested list always
 * covers the surface that opened it.
 *
 * The layer stack keeps the open layers in order: Escape and a press outside
 * close only the top one, opening a surface closes the lists of the layers
 * below it, and closing a layer gives the focus back to the element that
 * opened it.
 */

/** The z-index scale. Hosts override a step with the matching `--z-*` variable. */
export const LAYER_Z = {
  sticky: 10,
  header: 20,
  overlay: 40,
  surface: 50,
  popover: 60,
  toast: 70,
  tooltip: 80,
} as const;

export type LayerKind = keyof typeof LAYER_Z;

/** z-index distance between two nested surfaces. */
export const LAYER_DEPTH_STEP = 10;

/** The CSS variable of a step: `--z-popover`. */
export const layerVariable = (kind: LayerKind): `--z-${LayerKind}` =>
  `--z-${kind}`;

/** Every scale variable with its default value, for a `:root` rule or inline style. */
export const LAYER_CSS_VARIABLES: Readonly<Record<`--z-${LayerKind}`, string>> =
  Object.fromEntries(
    Object.entries(LAYER_Z).map(([kind, value]) => [
      layerVariable(kind as LayerKind),
      String(value),
    ])
  ) as Record<`--z-${LayerKind}`, string>;

const depthOf = (depth: number | undefined): number =>
  Number.isFinite(depth) && (depth ?? 0) > 0 ? Math.floor(depth ?? 0) : 0;

/**
 * The numeric z-index of a layer at a depth, with the default scale. The
 * veil (`"overlay"`) of a surface sits one below that surface.
 */
export function layerZIndex(kind: LayerKind, depth = 0): number {
  const offset = depthOf(depth) * LAYER_DEPTH_STEP;
  if (kind === "overlay") {
    return depthOf(depth) === 0
      ? LAYER_Z.overlay
      : LAYER_Z.surface + offset - 1;
  }
  if (kind === "sticky" || kind === "header") {
    return LAYER_Z[kind];
  }
  return LAYER_Z[kind] + offset;
}

/**
 * The CSS value of a layer's z-index, reading the host's `--z-*` override:
 * `calc(var(--z-surface, 50) + 10)` for a surface at depth 1.
 */
export function layerZIndexValue(kind: LayerKind, depth = 0): string {
  const level = depthOf(depth);
  if (kind === "overlay" && level > 0) {
    return `calc(var(--z-surface, ${LAYER_Z.surface}) + ${level * LAYER_DEPTH_STEP - 1})`;
  }
  const base = `var(${layerVariable(kind)}, ${LAYER_Z[kind]})`;
  if (level === 0 || kind === "sticky" || kind === "header") {
    return base;
  }
  return `calc(${base} + ${level * LAYER_DEPTH_STEP})`;
}

/** Why a layer is asked to close. */
export type LayerDismissReason = "escape" | "outside" | "covered";

export interface LayerEntry {
  /** Unique id of the layer (one per open surface or list). */
  id: string;
  /** `surface` for drawers, modals and panels; `popover` for lists, menus and calendars. */
  kind: "popover" | "surface";
  /** Nesting depth of the surface the layer belongs to. */
  depth: number;
  /**
   * Closes the layer. Layers whose primitive already handles Escape and
   * outside presses (a Base UI or Reka popover) leave it out: the stack only
   * keeps their place so the layers below know they are covered.
   */
  dismiss?: (reason: LayerDismissReason) => void;
  /** Whether a node belongs to the layer, for outside presses. */
  contains?: (node: Node) => boolean;
  /** Give the focus back to the element focused when the layer opened. Default true. */
  restoreFocus?: boolean;
  /**
   * Whether the layer is still open. A list closing (its exit animation, the
   * focus given back) answers false and no longer covers the layers below.
   */
  isOpen?: () => boolean;
}

interface StackedLayer extends LayerEntry {
  returnFocus: HTMLElement | null;
}

export interface LayerStack {
  /** Adds a layer on top; returns the function that removes it. */
  register: (entry: LayerEntry) => () => void;
  /** The open layers, bottom first. */
  layers: () => readonly LayerEntry[];
  /** The top layer, if any. */
  top: () => LayerEntry | undefined;
  /** Whether a layer is the top one (nothing covers it). */
  isTop: (id: string) => boolean;
  /** Closes the top layer when it can close itself; true when it did. */
  dismissTop: (reason: LayerDismissReason) => boolean;
  /** Escape handler: closes the top managed layer only. */
  handleKeyDown: (event: KeyboardEvent) => void;
  /** Outside-press handler: closes the top managed layer only. */
  handlePointerDown: (event: PointerEvent) => void;
}

const focusedElement = (doc: Document | undefined): HTMLElement | null => {
  const active = doc?.activeElement;
  return active && active !== doc?.body && "focus" in active
    ? (active as HTMLElement)
    : null;
};

/**
 * A stack of open layers. `createLayerStack()` makes an independent one (for
 * tests); `documentLayerStack(document)` returns the one a page shares.
 */
export function createLayerStack(doc?: Document): LayerStack {
  const stack: StackedLayer[] = [];
  const top = () => {
    for (let index = stack.length - 1; index >= 0; index -= 1) {
      const layer = stack[index];
      if (layer && layer.isOpen?.() !== false) {
        return layer;
      }
    }
    return;
  };
  const remove = (id: string) => {
    const index = stack.findIndex((layer) => layer.id === id);
    if (index < 0) {
      return;
    }
    const [removed] = stack.splice(index, 1);
    const target = removed?.returnFocus;
    if (!(removed && removed.restoreFocus !== false && target?.isConnected)) {
      return;
    }
    const active = focusedElement(doc);
    // Only when the focus was in the closed layer or fell back to the page.
    const lost = !active || removed.contains?.(active) === true;
    if (lost) {
      target.focus({ preventScroll: true });
    }
  };
  const dismissTop = (reason: LayerDismissReason) => {
    const layer = top();
    if (!layer?.dismiss) {
      return false;
    }
    layer.dismiss(reason);
    return true;
  };
  return {
    register(entry) {
      // A new surface covers the lists of the layers below: they close first.
      if (entry.kind === "surface") {
        for (const layer of [...stack].reverse()) {
          if (layer.kind === "popover" && layer.depth <= entry.depth) {
            layer.dismiss?.("covered");
          }
        }
      }
      remove(entry.id);
      stack.push({ ...entry, returnFocus: focusedElement(doc) });
      return () => remove(entry.id);
    },
    layers: () => stack,
    top,
    isTop: (id) => top()?.id === id,
    dismissTop,
    handleKeyDown(event) {
      if (event.key !== "Escape" || event.defaultPrevented) {
        return;
      }
      if (dismissTop("escape")) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    handlePointerDown(event) {
      const layer = top();
      const target = event.target as Node | null;
      if (!(layer?.dismiss && target) || layer.contains?.(target) !== false) {
        return;
      }
      layer.dismiss("outside");
    },
  };
}

const STACKS = new WeakMap<Document, LayerStack>();

/**
 * The layer stack shared by every table on a page. Its Escape and outside
 * press listeners run in the capture phase, so only the top layer reacts.
 */
export function documentLayerStack(doc: Document): LayerStack {
  const existing = STACKS.get(doc);
  if (existing) {
    return existing;
  }
  const stack = createLayerStack(doc);
  STACKS.set(doc, stack);
  doc.addEventListener("keydown", stack.handleKeyDown, true);
  doc.addEventListener("pointerdown", stack.handlePointerDown, true);
  return stack;
}

let layerCount = 0;

/** A unique layer id. */
export const nextLayerId = (prefix = "layer"): string => {
  layerCount += 1;
  return `${prefix}-${layerCount}`;
};

/** Attribute set on a surface's portal host, read by tests and styles. */
export const LAYER_PORTAL_ATTRIBUTE = "data-yayaw-layer";
