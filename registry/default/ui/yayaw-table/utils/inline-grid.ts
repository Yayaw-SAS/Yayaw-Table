/**
 * The DOM side of inline editing, shared by the React and Vue editions:
 * editable cells carry `data-inline-cell="<column id>"` and register a
 * handle, so the spreadsheet keyboard can move between them and a paste or
 * a fill can read and save the cells below, each with its own format,
 * options and permissions.
 */
import {
  type InlineBatchItem,
  inlineBatchChanges,
  inlineValuesEqual,
} from "./inline-edit";

export const INLINE_CELL_ATTRIBUTE = "data-inline-cell";
export const INLINE_CELL_SELECTOR = `[${INLINE_CELL_ATTRIBUTE}]`;
/** The focusable element of a cell (React's button; Vue's cell itself). */
export const INLINE_TRIGGER_SELECTOR = "[data-inline-trigger]";
/** Marks the cells a fill range covers. */
export const INLINE_FILL_TARGET_ATTRIBUTE = "data-inline-fill-target";

/** What an editable cell tells a paste or a fill. */
export interface InlineCellHandle {
  /** Row id and column, unique on the page. */
  key: string;
  columnId: string;
  /** The cell's current value. */
  value: () => unknown;
  /** Reads pasted text with the cell's editor and format. */
  fromText: (text: string) => { value?: unknown; error?: string };
  /** Checks a value the cell would receive (a fill); a message when refused. */
  check?: (value: unknown) => string | undefined;
  /** A value as the cell shows it, for previews. */
  describe: (value: unknown) => string;
  /** Saves a value through the cell's own validation and the host's update. */
  apply: (
    value: unknown
  ) => Promise<{ success: boolean; errorMessage?: string }>;
}

const HANDLES = new WeakMap<Element, InlineCellHandle>();

/** Registers a cell's handle; returns the function that removes it. */
export function registerInlineCell(
  element: Element,
  handle: InlineCellHandle
): () => void {
  HANDLES.set(element, handle);
  return () => {
    if (HANDLES.get(element) === handle) {
      HANDLES.delete(element);
    }
  };
}

/** The handle of a registered cell. */
export const inlineCellHandle = (
  element: Element | null | undefined
): InlineCellHandle | undefined => (element ? HANDLES.get(element) : undefined);

/** The editable cell holding a node. */
export function inlineCellOf(node: unknown): HTMLElement | null {
  if (!node || typeof (node as Element).closest !== "function") {
    return null;
  }
  return (node as Element).closest<HTMLElement>(INLINE_CELL_SELECTOR);
}

const rowOf = (cell: Element): Element | null =>
  cell.closest("tr, [role='row']");

const cellsOfRow = (row: Element): HTMLElement[] =>
  [...row.querySelectorAll<HTMLElement>(INLINE_CELL_SELECTOR)].filter(
    (cell) => rowOf(cell) === row
  );

const siblingRows = (row: Element): Element[] =>
  row.parentElement ? [...row.parentElement.children] : [row];

const columnOf = (cell: Element): string =>
  cell.getAttribute(INLINE_CELL_ATTRIBUTE) ?? "";

function cellInRow(row: Element, columnId: string): HTMLElement | null {
  return cellsOfRow(row).find((cell) => columnOf(cell) === columnId) ?? null;
}

export type InlineGridDirection =
  | "up"
  | "down"
  | "left"
  | "right"
  | "next"
  | "previous";

function verticalNeighbour(
  cell: HTMLElement,
  step: 1 | -1
): HTMLElement | null {
  const row = rowOf(cell);
  if (!row) {
    return null;
  }
  const rows = siblingRows(row);
  const columnId = columnOf(cell);
  for (
    let index = rows.indexOf(row) + step;
    index >= 0 && index < rows.length;
    index += step
  ) {
    const candidate = rows[index];
    const target = candidate ? cellInRow(candidate, columnId) : null;
    if (target) {
      return target;
    }
  }
  return null;
}

function horizontalNeighbour(
  cell: HTMLElement,
  step: 1 | -1,
  wrap: boolean
): HTMLElement | null {
  const row = rowOf(cell);
  if (!row) {
    return null;
  }
  const cells = cellsOfRow(row);
  const next = cells[cells.indexOf(cell) + step];
  if (next) {
    return next;
  }
  if (!wrap) {
    return null;
  }
  const rows = siblingRows(row);
  for (
    let index = rows.indexOf(row) + step;
    index >= 0 && index < rows.length;
    index += step
  ) {
    const candidate = rows[index];
    const candidates = candidate ? cellsOfRow(candidate) : [];
    const target = step === 1 ? candidates[0] : candidates.at(-1);
    if (target) {
      return target;
    }
  }
  return null;
}

/**
 * The editable cell next to another: above or below in the same column,
 * before or after in the same row; `next` and `previous` continue on the
 * following or preceding row, as Tab does in a spreadsheet.
 */
export function adjacentInlineCell(
  from: Element,
  direction: InlineGridDirection
): HTMLElement | null {
  const cell = inlineCellOf(from);
  if (!cell) {
    return null;
  }
  switch (direction) {
    case "up":
      return verticalNeighbour(cell, -1);
    case "down":
      return verticalNeighbour(cell, 1);
    case "left":
      return horizontalNeighbour(cell, -1, false);
    case "right":
      return horizontalNeighbour(cell, 1, false);
    case "previous":
      return horizontalNeighbour(cell, -1, true);
    default:
      return horizontalNeighbour(cell, 1, true);
  }
}

/** Focuses a cell's trigger; true when it took the focus. */
export function focusInlineCell(cell: Element | null | undefined): boolean {
  if (!cell) {
    return false;
  }
  const trigger = cell.matches(INLINE_TRIGGER_SELECTOR)
    ? cell
    : cell.querySelector(INLINE_TRIGGER_SELECTOR);
  if (trigger && "focus" in trigger) {
    (trigger as HTMLElement).focus();
    return true;
  }
  return false;
}

/** The editable cells below a cell in its column, `count` at most. */
export function inlineCellsBelow(from: Element, count: number): HTMLElement[] {
  const cells: HTMLElement[] = [];
  let current = inlineCellOf(from);
  while (current && cells.length < count) {
    current = verticalNeighbour(current, 1);
    if (current) {
      cells.push(current);
    }
  }
  return cells;
}

/** The cells from a cell down to another of the same column (the cell itself excluded). */
export function inlineCellsDownTo(from: Element, to: Element): HTMLElement[] {
  const start = inlineCellOf(from);
  const end = inlineCellOf(to);
  if (!(start && end) || columnOf(start) !== columnOf(end) || start === end) {
    return [];
  }
  const cells: HTMLElement[] = [];
  let current: HTMLElement | null = start;
  while (current && current !== end) {
    current = verticalNeighbour(current, 1);
    if (current) {
      cells.push(current);
    }
  }
  return current === end ? cells : [];
}

/** Marks the cells of a fill range (and clears the previous marks). */
export function markInlineFillTargets(
  root: ParentNode | null | undefined,
  cells: readonly Element[]
): void {
  for (const marked of root?.querySelectorAll(
    `[${INLINE_FILL_TARGET_ATTRIBUTE}]`
  ) ?? []) {
    marked.removeAttribute(INLINE_FILL_TARGET_ATTRIBUTE);
  }
  for (const cell of cells) {
    cell.setAttribute(INLINE_FILL_TARGET_ATTRIBUTE, "");
  }
}

const describeItem = (
  handle: InlineCellHandle,
  value: unknown,
  error: string | undefined,
  text?: string
): InlineBatchItem => {
  const previous = handle.value();
  return {
    key: handle.key,
    before: handle.describe(previous),
    after: error ? (text ?? handle.describe(value)) : handle.describe(value),
    value,
    previous,
    error,
    changed: !(error || inlineValuesEqual(previous, value)),
  };
};

/** A paste over cells: each value read by the cell that receives it. */
export function planInlinePaste(
  handles: readonly InlineCellHandle[],
  values: readonly string[]
): InlineBatchItem[] {
  return handles.slice(0, values.length).map((handle, index) => {
    const text = values[index] ?? "";
    const read = handle.fromText(text);
    return describeItem(handle, read.value, read.error, text);
  });
}

/** A fill over cells: the same value, checked by each cell. */
export function planInlineFill(
  handles: readonly InlineCellHandle[],
  value: unknown
): InlineBatchItem[] {
  return handles.map((handle) =>
    describeItem(handle, value, handle.check?.(value))
  );
}

export interface InlineBatchResult {
  saved: InlineBatchItem[];
  failed: { item: InlineBatchItem; message?: string }[];
}

/** Saves the changed, accepted items of a plan through their cells. */
export async function applyInlineBatch(
  handles: readonly InlineCellHandle[],
  items: readonly InlineBatchItem[]
): Promise<InlineBatchResult> {
  const byKey = new Map(handles.map((handle) => [handle.key, handle]));
  const changes = inlineBatchChanges(items);
  const results = await Promise.all(
    changes.map(async (item) => {
      const handle = byKey.get(item.key);
      if (!handle) {
        return { item, success: false };
      }
      try {
        const result = await handle.apply(item.value);
        return { item, ...result };
      } catch (error) {
        return {
          item,
          success: false,
          errorMessage: error instanceof Error ? error.message : undefined,
        };
      }
    })
  );
  return {
    saved: results.filter((result) => result.success).map((r) => r.item),
    failed: results
      .filter((result) => !result.success)
      .map((result) => ({
        item: result.item,
        message: "errorMessage" in result ? result.errorMessage : undefined,
      })),
  };
}

/** Saves the previous values of saved items again (undo of a paste or fill). */
export async function revertInlineBatch(
  handles: readonly InlineCellHandle[],
  saved: readonly InlineBatchItem[]
): Promise<void> {
  const byKey = new Map(handles.map((handle) => [handle.key, handle]));
  await Promise.all(
    saved.map((item) => byKey.get(item.key)?.apply(item.previous))
  );
}

/** The handles of registered cells, in order. */
export const inlineHandlesOf = (
  cells: readonly Element[]
): InlineCellHandle[] =>
  cells
    .map((cell) => inlineCellHandle(cell))
    .filter((handle): handle is InlineCellHandle => Boolean(handle));

const ID_LIST = /\s+/;

/**
 * Whether a node belongs to an inline panel: inside it, or inside a list it
 * controls (a select's or a combobox's options float in their own layer).
 */
export function inlinePanelOwns(
  panel: Element | null | undefined,
  node: unknown
): boolean {
  if (!(panel && node instanceof Node)) {
    return false;
  }
  if (panel.contains(node)) {
    return true;
  }
  const element = node instanceof Element ? node : node.parentElement;
  if (!element) {
    return false;
  }
  for (const control of panel.querySelectorAll("[aria-controls]")) {
    for (const id of (control.getAttribute("aria-controls") ?? "").split(
      ID_LIST
    )) {
      const popup = id ? panel.ownerDocument.getElementById(id) : null;
      if (popup?.contains(element)) {
        return true;
      }
    }
  }
  return false;
}

/** Fields, editors and overlays keep their own Ctrl/⌘+Z. */
const OWN_UNDO_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Whether Ctrl/⌘+Z pressed on this target may undo the last inline change:
 * not in a text field, an editor or an open dialog, menu or list, which keep
 * their own undo.
 */
export function inlineUndoAllowed(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return true;
  }
  if (target instanceof HTMLElement && target.isContentEditable) {
    return false;
  }
  return target.closest(OWN_UNDO_SELECTOR) === null;
}
