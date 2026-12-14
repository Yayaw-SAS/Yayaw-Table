interface MoveTable {
  allowEdit?: boolean;
  allowInlineEdit?: boolean;
  inlineEdit?: { enabled?: boolean };
  kanban?: { allowDragUpdate?: boolean; groupBy?: string; server?: unknown };
}

interface MoveColumn {
  accessorKey?: string;
  type?: string;
  inlineEdit?: boolean | { enabled?: boolean; readonly?: boolean };
  options?: readonly { value: unknown }[];
}

/** An inline-only table may move cards only through an editable grouping column. */
export function canUpdateKanbanColumn(
  table: MoveTable,
  column: MoveColumn | undefined
): boolean {
  if (!column) {
    return false;
  }
  if (table.allowEdit !== false) {
    return true;
  }
  const inline =
    typeof column.inlineEdit === "object"
      ? column.inlineEdit
      : { enabled: column.inlineEdit };
  return Boolean(
    table.allowInlineEdit &&
      table.inlineEdit?.enabled !== false &&
      column.type !== "multiSelect" &&
      column.type !== "tag" &&
      !inline.readonly &&
      inline.enabled === true
  );
}

/** Lane keys are strings; writes retain the option's original type and accessor. */
export function kanbanMovePatch(
  column: MoveColumn,
  groupBy: string,
  target: string
) {
  const option = column.options?.find((item) => String(item.value) === target);
  return { [column.accessorKey ?? groupBy]: option ? option.value : target };
}

/** Remote sources keep their configured grouping field when writing lane moves. */
export function canMoveKanbanRows(
  table: MoveTable,
  column: MoveColumn | undefined,
  groupBy: string,
  hasUpdateAction: boolean
): boolean {
  return Boolean(
    table.kanban?.allowDragUpdate &&
      hasUpdateAction &&
      groupBy &&
      (!table.kanban.server || groupBy === table.kanban.groupBy) &&
      canUpdateKanbanColumn(table, column)
  );
}

/** Presses on interactive content never start a card move. */
export function isKanbanDragControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        "button,a,input,select,textarea,label,[role=button],[contenteditable=true]"
      )
    )
  );
}

/** Keyboard movement is scoped to a focused card, never one of its controls. */
export function kanbanKeyboardDirection(
  event: Pick<
    KeyboardEvent,
    | "key"
    | "altKey"
    | "shiftKey"
    | "ctrlKey"
    | "metaKey"
    | "target"
    | "currentTarget"
  >
): -1 | 0 | 1 {
  if (
    event.target !== event.currentTarget ||
    !event.altKey ||
    !event.shiftKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return 0;
  }
  if (event.key === "ArrowLeft") {
    return -1;
  }
  return event.key === "ArrowRight" ? 1 : 0;
}

/** A card move the board can take back: the card, its lane before and after. */
export interface KanbanMoveRecord {
  rowId: string;
  from: string;
  to: string;
}

export type KanbanHistoryStep = "undo" | "redo";

/** Writes a card into a lane; resolves false when the board refused the move. */
export type KanbanMoveApply = (
  rowId: string,
  target: string
) => Promise<boolean>;

export interface KanbanMoveHistory {
  record: (move: KanbanMoveRecord) => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  /** Moves the newest card back; resolves the move taken back, if any. */
  undo: (apply: KanbanMoveApply) => Promise<KanbanMoveRecord | undefined>;
  /** Moves the newest card taken back forward again. */
  redo: (apply: KanbanMoveApply) => Promise<KanbanMoveRecord | undefined>;
  clear: () => void;
}

const KANBAN_HISTORY_LIMIT = 50;

/**
 * Ctrl/Cmd+Z history of card moves. Undo and redo write through the board's
 * own move path, so permissions, server checks and refreshes still apply; a
 * refused or failed step leaves the history as it was. A new move clears redo.
 */
export function createKanbanMoveHistory(
  limit = KANBAN_HISTORY_LIMIT
): KanbanMoveHistory {
  const done: KanbanMoveRecord[] = [];
  const undone: KanbanMoveRecord[] = [];
  let running = false;
  const step = async (
    kind: KanbanHistoryStep,
    apply: KanbanMoveApply
  ): Promise<KanbanMoveRecord | undefined> => {
    const source = kind === "undo" ? done : undone;
    const target = kind === "undo" ? undone : done;
    const move = source.at(-1);
    if (!move || running) {
      return;
    }
    running = true;
    try {
      const applied = await apply(
        move.rowId,
        kind === "undo" ? move.from : move.to
      );
      if (!applied) {
        return;
      }
      source.pop();
      target.push(move);
      return move;
    } finally {
      running = false;
    }
  };
  return {
    record: (move) => {
      if (move.from === move.to) {
        return;
      }
      done.push(move);
      if (done.length > limit) {
        done.shift();
      }
      undone.length = 0;
    },
    canUndo: () => done.length > 0 && !running,
    canRedo: () => undone.length > 0 && !running,
    undo: (apply) => step("undo", apply),
    redo: (apply) => step("redo", apply),
    clear: () => {
      done.length = 0;
      undone.length = 0;
    },
  };
}

/** Default English and French feedback after Ctrl/Cmd+Z on a board. */
export function kanbanHistoryLabels(
  locale: string
): Record<KanbanHistoryStep, string> {
  return locale.toLowerCase().startsWith("fr")
    ? { undo: "Déplacement annulé", redo: "Déplacement rétabli" }
    : { undo: "Move undone", redo: "Move redone" };
}
