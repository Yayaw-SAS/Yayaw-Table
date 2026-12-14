import { onBeforeUnmount, type Ref, watch } from "vue";
import { useTableContext } from "../context";
import {
  createKanbanMoveHistory,
  type KanbanHistoryStep,
  type KanbanMoveApply,
  type KanbanMoveRecord,
} from "../kanban-move";
import { registerSelectionShortcuts } from "../selection-shortcuts";

/**
 * Ctrl/Cmd+Z takes back the newest card move of a board, Ctrl/Cmd+Shift+Z or
 * Ctrl+Y moves it again. Other shortcuts (Select All, the table's own undo
 * when the board has nothing to take back) stay with the table.
 */
export function useKanbanMoveHistory(options: {
  root: Ref<HTMLElement | undefined>;
  enabled: () => boolean;
  /** Changing it (another grouping column) starts a new history. */
  resetKey: () => unknown;
  apply: KanbanMoveApply;
}): (move: KanbanMoveRecord) => void {
  const context = useTableContext();
  const history = createKanbanMoveHistory();
  const run = async (kind: KanbanHistoryStep): Promise<void> => {
    try {
      const move = await history[kind](options.apply);
      if (move) {
        const key = kind === "undo" ? "kanbanMoveUndone" : "kanbanMoveRedone";
        context.status.value = {
          type: "success",
          message: String(context.translations.value[key] ?? key),
        };
      }
    } catch {
      // The board's move path already reports the failure.
    }
  };
  let remove: (() => void) | undefined;
  watch(
    options.root,
    (root) => {
      remove?.();
      remove = root
        ? registerSelectionShortcuts({
            root,
            enabled: options.enabled,
            get undo() {
              return history.canUndo()
                ? () => {
                    run("undo").catch(() => undefined);
                  }
                : undefined;
            },
            get redo() {
              return history.canRedo()
                ? () => {
                    run("redo").catch(() => undefined);
                  }
                : undefined;
            },
          })
        : undefined;
    },
    { immediate: true, flush: "post" }
  );
  watch(options.resetKey, () => history.clear());
  onBeforeUnmount(() => remove?.());
  return history.record;
}
