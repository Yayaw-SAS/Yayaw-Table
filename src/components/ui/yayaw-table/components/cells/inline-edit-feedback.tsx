"use client";

import { toast } from "sonner";
import {
  createInlineUndoStack,
  INLINE_UNDO_MS,
  type InlineUndoEntry,
  isInlineUndoKey,
} from "../../utils/inline-edit";

/** The page's undoable inline changes (every table shares Ctrl/⌘+Z). */
const undoStack = createInlineUndoStack();
let shortcutInstalled = false;

const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)
  );
};

const runUndo = async (entry: InlineUndoEntry) => {
  undoStack.remove(entry);
  await entry.undo();
};

function installUndoShortcut() {
  if (shortcutInstalled || typeof document === "undefined") {
    return;
  }
  shortcutInstalled = true;
  document.addEventListener("keydown", (event) => {
    // Text fields keep their own undo.
    if (!isInlineUndoKey(event) || isEditableTarget(event.target)) {
      return;
    }
    const entry = undoStack.pop();
    if (!entry) {
      return;
    }
    event.preventDefault();
    runUndo(entry).catch(() => undefined);
  });
}

export interface InlineChangeAnnouncement {
  /** Toast id: a newer change of the same cell replaces its toast. */
  id: string;
  /** "Price updated". */
  message: string;
  /** "Undo". */
  undoLabel: string;
  /** Saves the previous values again; resolves once done. */
  undo: () => Promise<unknown>;
}

/**
 * The toast of a saved inline change, with its Undo action, and the same
 * undo on Ctrl/⌘+Z while the toast lasts (10 s).
 */
export function announceInlineChange({
  id,
  message,
  undoLabel,
  undo,
}: InlineChangeAnnouncement) {
  installUndoShortcut();
  const entry = undoStack.push({ message, undo });
  toast(message, {
    id,
    duration: INLINE_UNDO_MS,
    action: {
      label: undoLabel,
      onClick: () => {
        runUndo(entry).catch(() => undefined);
      },
    },
  });
}

/** For tests: forget every undoable change. */
export function resetInlineUndo() {
  while (undoStack.size() > 0) {
    undoStack.pop(Number.NEGATIVE_INFINITY);
  }
}
