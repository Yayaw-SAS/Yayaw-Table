import { type RefObject, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { useLocale, useTranslations } from "../providers/table-provider";
import { translatedOr } from "../providers/translation-cache";
import {
  createKanbanMoveHistory,
  type KanbanHistoryStep,
  type KanbanMoveApply,
  type KanbanMoveRecord,
  kanbanHistoryLabels,
} from "../utils/kanban-move";
import { registerSelectionShortcuts } from "../utils/selection-shortcuts";

/**
 * Ctrl/Cmd+Z takes back the newest card move of a board, Ctrl/Cmd+Shift+Z or
 * Ctrl+Y moves it again. Other shortcuts (Select All, the table's own undo
 * when the board has nothing to take back) stay with the table.
 */
export function useKanbanMoveHistory(options: {
  root: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** Changing it (another grouping column) starts a new history. */
  resetKey: string;
  /** False while the board element is not rendered (an empty state instead). */
  attached?: boolean;
  apply: KanbanMoveApply;
}): (move: KanbanMoveRecord) => void {
  const history = useMemo(() => createKanbanMoveHistory(), []);
  const locale = useLocale();
  const { t } = useTranslations();
  const latest = useRef({ ...options, locale, t });
  latest.current = { ...options, locale, t };

  const resetKey = useRef(options.resetKey);
  if (resetKey.current !== options.resetKey) {
    resetKey.current = options.resetKey;
    history.clear();
  }

  useEffect(() => {
    const root = options.root.current;
    if (!root || options.attached === false) {
      return;
    }
    const run = async (kind: KanbanHistoryStep) => {
      const current = latest.current;
      const defaults = kanbanHistoryLabels(current.locale);
      try {
        const move = await history[kind](current.apply);
        if (move) {
          toast.success(
            translatedOr(
              current.t,
              kind === "undo"
                ? "views.kanban.moveUndone"
                : "views.kanban.moveRedone",
              defaults[kind]
            )
          );
        }
      } catch {
        // The board's move path already reports the failure.
      }
    };
    return registerSelectionShortcuts({
      root,
      enabled: () => latest.current.enabled,
      get undo() {
        return history.canUndo() ? () => run("undo") : undefined;
      },
      get redo() {
        return history.canRedo() ? () => run("redo") : undefined;
      },
    });
  }, [history, options.root, options.attached]);

  return history.record;
}
