import assert from "node:assert/strict";
import type { registerSelectionShortcuts } from "../src/components/ui/yayaw-table/utils/selection-shortcuts";

type Test = (name: string, run: () => void) => void;

export function selectionShortcutsSuite(
  test: Test,
  register: typeof registerSelectionShortcuts
): void {
  const setup = () => {
    const roots: HTMLElement[] = [];
    const cleanup: (() => void)[] = [];
    const scope = (enabled = true, withRedo = true) => {
      const root = document.createElement("section");
      document.body.append(root);
      Object.defineProperty(root, "getClientRects", {
        value: () => [{ width: 600, height: 400 }],
        configurable: true,
      });
      let selected = 0;
      let undone = 0;
      let redone = 0;
      let duplicated = 0;
      cleanup.push(
        register({
          root,
          enabled: () => enabled,
          selectAll: () => {
            selected += 1;
          },
          duplicate: () => {
            duplicated += 1;
          },
          undo: () => {
            undone += 1;
          },
          redo: withRedo
            ? () => {
                redone += 1;
              }
            : undefined,
        })
      );
      roots.push(root);
      return {
        root,
        get selected() {
          return selected;
        },
        get duplicated() {
          return duplicated;
        },
        get undone() {
          return undone;
        },
        get redone() {
          return redone;
        },
      };
    };
    const press = (
      target: Element,
      key = "a",
      init: KeyboardEventInit = {}
    ) => {
      const event = new KeyboardEvent("keydown", {
        key,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    return {
      scope,
      press,
      destroy: () => {
        for (const stop of cleanup) {
          stop();
        }
        for (const root of roots) {
          root.remove();
        }
      },
    };
  };
  test("captures Ctrl/Cmd+A before the browser even when focus stays on body", () => {
    const f = setup();
    try {
      const table = f.scope();
      assert.equal(f.press(document.body), true);
      assert.equal(
        f.press(document.body, "A", { ctrlKey: false, metaKey: true }),
        true
      );
      assert.equal(table.selected, 2);
    } finally {
      f.destroy();
    }
  });
  test("lets a nested board take undo and leaves its other shortcuts to the table", () => {
    const f = setup();
    try {
      const table = f.scope();
      const board = document.createElement("div");
      Object.defineProperty(board, "getClientRects", {
        value: () => [{ width: 600, height: 300 }],
        configurable: true,
      });
      table.root.append(board);
      let boardUndone = 0;
      let canUndo = true;
      const stop = register({
        root: board,
        enabled: () => true,
        get undo() {
          return canUndo
            ? () => {
                boardUndone += 1;
              }
            : undefined;
        },
      });
      try {
        assert.equal(f.press(board, "z"), true);
        assert.equal(boardUndone, 1);
        assert.equal(table.undone, 0);
        assert.equal(f.press(board, "a"), true);
        assert.equal(table.selected, 1);
        canUndo = false;
        assert.equal(f.press(board, "z"), true);
        assert.equal(boardUndone, 1);
        assert.equal(table.undone, 1);
      } finally {
        stop();
      }
    } finally {
      f.destroy();
    }
  });
  test("routes commands only to the active table on multi-table pages", () => {
    const f = setup();
    try {
      const first = f.scope();
      const second = f.scope();
      assert.equal(f.press(document.body), false);
      second.root.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      assert.equal(f.press(document.body), true);
      assert.equal(first.selected, 0);
      assert.equal(second.selected, 1);
      assert.equal(f.press(first.root), true);
      assert.equal(first.selected, 1);
    } finally {
      f.destroy();
    }
  });
  test("routes page controls to the visible table and retains its last active scope", () => {
    const f = setup();
    const main = document.createElement("main");
    const button = document.createElement("button");
    try {
      const first = f.scope();
      document.body.append(main);
      main.append(button, first.root);
      assert.equal(f.press(button), true);
      const second = f.scope();
      main.append(second.root);
      assert.equal(f.press(button), false);
      second.root.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      button.dispatchEvent(new Event("focusin", { bubbles: true }));
      assert.equal(f.press(button), true);
      assert.equal(first.selected, 1);
      assert.equal(second.selected, 1);
      const input = document.createElement("input");
      main.append(input);
      assert.equal(f.press(input), false);
    } finally {
      main.remove();
      f.destroy();
    }
  });
  test("preserves native selection and undo in editors and dialogs", () => {
    const f = setup();
    try {
      const table = f.scope();
      for (const tag of ["input", "textarea", "select", "dialog"]) {
        const target = document.createElement(tag);
        table.root.append(target);
        assert.equal(f.press(target), false);
        assert.equal(f.press(target, "z"), false);
        assert.equal(f.press(target, "d"), false);
        target.remove();
      }
      const editor = document.createElement("div");
      editor.setAttribute("contenteditable", "true");
      table.root.append(editor);
      assert.equal(f.press(editor), false);
      assert.equal(table.selected, 0);
      assert.equal(table.undone, 0);
    } finally {
      f.destroy();
    }
  });
  test("selects all from a row checkbox or radio", () => {
    const f = setup();
    try {
      const table = f.scope();
      for (const type of ["checkbox", "radio"]) {
        const input = document.createElement("input");
        input.type = type;
        table.root.append(input);
        assert.equal(f.press(input), true);
        input.remove();
      }
      assert.equal(table.selected, 2);
    } finally {
      f.destroy();
    }
  });
  test("does not steal shortcuts from unrelated page controls or an open portal", () => {
    const f = setup();
    const button = document.createElement("button");
    const dialog = document.createElement("div");
    try {
      f.scope();
      document.body.append(button, dialog);
      assert.equal(f.press(button), false);
      dialog.setAttribute("role", "dialog");
      Object.defineProperty(dialog, "getClientRects", { value: () => [{}] });
      assert.equal(f.press(document.body), false);
    } finally {
      button.remove();
      dialog.remove();
      f.destroy();
    }
  });
  test("handles a table hosted by a dialog, not the overlays above it", () => {
    const f = setup();
    const host = document.createElement("div");
    const menu = document.createElement("div");
    try {
      const table = f.scope();
      host.setAttribute("role", "dialog");
      menu.setAttribute("role", "menu");
      for (const overlay of [host, menu]) {
        Object.defineProperty(overlay, "getClientRects", { value: () => [{}] });
      }
      document.body.append(host);
      host.append(table.root);
      assert.equal(f.press(table.root, "z"), true);
      assert.equal(f.press(document.body, "z"), true);
      assert.equal(table.undone, 2);
      document.body.append(menu);
      assert.equal(f.press(table.root, "z"), false);
      assert.equal(table.undone, 2);
    } finally {
      host.remove();
      menu.remove();
      f.destroy();
    }
  });
  test("ignores disabled or hidden tables and unregisters cleanly", () => {
    const f = setup();
    try {
      f.scope(false);
      const table = f.scope();
      table.root.hidden = true;
      assert.equal(f.press(document.body), false);
    } finally {
      f.destroy();
    }
    assert.equal(f.press(document.body), false);
  });
  test("dispatches one undo per keypress and suppresses repeated keydown", () => {
    const f = setup();
    try {
      const table = f.scope();
      assert.equal(f.press(document.body, "z"), true);
      assert.equal(f.press(document.body, "z", { repeat: true }), true);
      assert.equal(table.undone, 1);
      assert.equal(table.selected, 0);
    } finally {
      f.destroy();
    }
  });
  test("dispatches Ctrl/Cmd+D once and leaves unsupported browser shortcuts alone", () => {
    const f = setup();
    try {
      const table = f.scope();
      assert.equal(f.press(document.body, "d"), true);
      assert.equal(
        f.press(document.body, "D", { ctrlKey: false, metaKey: true }),
        true
      );
      assert.equal(f.press(document.body, "d", { repeat: true }), true);
      assert.equal(f.press(document.body, "d", { shiftKey: true }), false);
      assert.equal(table.duplicated, 2);
    } finally {
      f.destroy();
    }
    assert.equal(f.press(document.body, "d"), false);
  });
  test("redoes on Ctrl/Cmd+Shift+Z and Ctrl+Y, never on macOS Cmd+Y", () => {
    const f = setup();
    try {
      const table = f.scope();
      assert.equal(f.press(document.body, "Z", { shiftKey: true }), true);
      assert.equal(
        f.press(document.body, "Z", {
          ctrlKey: false,
          metaKey: true,
          shiftKey: true,
        }),
        true
      );
      assert.equal(f.press(document.body, "y"), true);
      assert.equal(
        f.press(document.body, "y", { ctrlKey: false, metaKey: true }),
        false
      );
      assert.equal(table.redone, 3);
      assert.equal(table.undone, 0);
    } finally {
      f.destroy();
    }
  });
  test("leaves redo keys to the browser without a redo handler", () => {
    const f = setup();
    try {
      const table = f.scope(true, false);
      assert.equal(f.press(document.body, "Z", { shiftKey: true }), false);
      assert.equal(f.press(document.body, "y"), false);
      assert.equal(table.undone, 0);
    } finally {
      f.destroy();
    }
  });
}
