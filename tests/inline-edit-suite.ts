import assert from "node:assert/strict";
import type * as InlineEdit from "../src/components/ui/yayaw-table/utils/inline-edit";
import type * as InlineGrid from "../src/components/ui/yayaw-table/utils/inline-grid";

type Test = (name: string, run: () => void | Promise<void>) => void;

/** The inline editing contract, run against the React source and its Vue copy. */
export type InlineEditApi = Pick<
  typeof InlineEdit,
  | "createInlineUndoStack"
  | "INLINE_PANEL_MIN_WIDTH"
  | "INLINE_UNDO_MS"
  | "inlineBatchChanges"
  | "inlineBatchHeadline"
  | "inlineCellKeyAction"
  | "inlineEditorKeyAction"
  | "inlineEditorUsesPanel"
  | "inlineLabel"
  | "inlineValuesEqual"
  | "isInlineUndoKey"
  | "parseBooleanText"
  | "parseClipboardColumn"
  | "parseInlineText"
  | "resolveInlineEditBehavior"
  | "summarizeInlineBatch"
  | "withPrimaryFirst"
> &
  Pick<
    typeof InlineGrid,
    | "applyInlineBatch"
    | "inlineUndoAllowed"
    | "planInlineFill"
    | "planInlinePaste"
    | "revertInlineBatch"
  >;

type Handle = InlineGrid.InlineCellHandle;

const numberHandle = (key: string, initial: number | null) => {
  const state = { value: initial as unknown };
  const handle: Handle = {
    key,
    columnId: "price",
    value: () => state.value,
    fromText: (text) => {
      const value = Number(text);
      return Number.isFinite(value) && text.trim() !== ""
        ? { value }
        : { error: "Enter a number" };
    },
    check: (value) =>
      typeof value === "number" && value < 0 ? "Must be positive" : undefined,
    describe: (value) => (value === null ? "" : String(value)),
    apply: (value) => {
      if (value === 13) {
        return Promise.resolve({ success: false, errorMessage: "Refused" });
      }
      state.value = value;
      return Promise.resolve({ success: true });
    },
  };
  return { handle, state };
};

export function inlineEditSuite(test: Test, api: InlineEditApi): void {
  const {
    applyInlineBatch,
    createInlineUndoStack,
    INLINE_PANEL_MIN_WIDTH,
    INLINE_UNDO_MS,
    inlineBatchChanges,
    inlineBatchHeadline,
    inlineCellKeyAction,
    inlineEditorKeyAction,
    inlineEditorUsesPanel,
    inlineLabel,
    inlineValuesEqual,
    isInlineUndoKey,
    parseBooleanText,
    parseClipboardColumn,
    parseInlineText,
    planInlineFill,
    planInlinePaste,
    resolveInlineEditBehavior,
    revertInlineBatch,
    summarizeInlineBatch,
    withPrimaryFirst,
  } = api;

  test("defaults to the panel, hover hint, debounced save, paste, fill and undo", () => {
    assert.deepEqual(resolveInlineEditBehavior(), {
      surface: "popover",
      hint: "hover",
      saveMode: "debounce",
      paste: true,
      fill: true,
      undo: true,
    });
    assert.equal(INLINE_PANEL_MIN_WIDTH, 280);
  });

  test("lets the column override the table's inline behavior", () => {
    const behavior = resolveInlineEditBehavior(
      { surface: "cell", hint: "always", saveMode: "confirm", paste: false },
      { surface: "popover", fill: false }
    );
    assert.equal(behavior.surface, "popover");
    assert.equal(behavior.hint, "always");
    assert.equal(behavior.saveMode, "confirm");
    assert.equal(behavior.paste, false);
    assert.equal(behavior.fill, false);
  });

  test("opens a panel for every editor but booleans, places and tags", () => {
    for (const editor of [
      "text",
      "textarea",
      "json",
      "select",
      "multiSelect",
      "date",
      "custom",
    ]) {
      assert.equal(inlineEditorUsesPanel("popover", editor), true, editor);
    }
    for (const editor of ["boolean", "location", "tags"]) {
      assert.equal(inlineEditorUsesPanel("popover", editor), false, editor);
    }
    assert.equal(inlineEditorUsesPanel("cell", "text"), false);
  });

  test("maps the spreadsheet keys of a focused cell", () => {
    assert.equal(inlineCellKeyAction({ key: "ArrowDown" }, "text"), "down");
    assert.equal(inlineCellKeyAction({ key: "ArrowLeft" }, "select"), "left");
    assert.equal(inlineCellKeyAction({ key: "Enter" }, "select"), "edit");
    assert.equal(inlineCellKeyAction({ key: "F2" }, "text"), "edit");
    assert.equal(inlineCellKeyAction({ key: "a" }, "text"), "type");
    assert.equal(inlineCellKeyAction({ key: "a" }, "select"), null);
    assert.equal(
      inlineCellKeyAction({ key: "a", ctrlKey: true }, "text"),
      null
    );
    assert.equal(inlineCellKeyAction({ key: "Backspace" }, "number"), "clear");
    assert.equal(inlineCellKeyAction({ key: " " }, "boolean"), "toggle");
    assert.equal(inlineCellKeyAction({ key: "Enter" }, "boolean"), "toggle");
    assert.equal(
      inlineCellKeyAction({ key: "a", isComposing: true }, "text"),
      null
    );
  });

  test("sizes and applies a fill range from the keyboard", () => {
    const fill = { fill: true };
    assert.equal(
      inlineCellKeyAction({ key: "ArrowDown", shiftKey: true }, "text", fill),
      "fill-extend"
    );
    assert.equal(
      inlineCellKeyAction({ key: "ArrowUp", shiftKey: true }, "text", fill),
      "fill-shrink"
    );
    assert.equal(
      inlineCellKeyAction({ key: "ArrowDown", shiftKey: true }, "text"),
      null
    );
    const filling = { fill: true, filling: true };
    assert.equal(
      inlineCellKeyAction({ key: "d", metaKey: true }, "text", filling),
      "fill-apply"
    );
    assert.equal(
      inlineCellKeyAction({ key: "Escape" }, "text", filling),
      "fill-cancel"
    );
  });

  test("maps the keys of an open editor", () => {
    assert.equal(inlineEditorKeyAction({ key: "Enter" }, "text"), "commit");
    assert.equal(inlineEditorKeyAction({ key: "Enter" }, "textarea"), null);
    assert.equal(
      inlineEditorKeyAction({ key: "Enter", metaKey: true }, "json"),
      "commit"
    );
    assert.equal(inlineEditorKeyAction({ key: "Tab" }, "text"), "commit-next");
    assert.equal(
      inlineEditorKeyAction({ key: "Tab", shiftKey: true }, "text"),
      "commit-previous"
    );
    assert.equal(inlineEditorKeyAction({ key: "Escape" }, "select"), "cancel");
    assert.equal(isInlineUndoKey({ key: "z", ctrlKey: true }), true);
    assert.equal(
      isInlineUndoKey({ key: "Z", metaKey: true, shiftKey: true }),
      false
    );
  });

  test("reads one spreadsheet column from the clipboard", () => {
    assert.deepEqual(parseClipboardColumn("12\n15\r\n18\n"), [
      "12",
      "15",
      "18",
    ]);
    assert.deepEqual(parseClipboardColumn("a\tb\nc\td"), ["a", "c"]);
    assert.deepEqual(parseClipboardColumn('"two\nlines"\nnext'), [
      "two\nlines",
      "next",
    ]);
    assert.deepEqual(parseClipboardColumn(""), []);
  });

  test("reads pasted text with the cell's editor", () => {
    const options = [
      { label: "Élevée", value: "high" },
      { label: "Basse", value: "low" },
      { label: "Archivée", value: "old", disabled: true },
    ];
    assert.deepEqual(parseInlineText("elevee", "select", options), {
      ok: true,
      value: "high",
    });
    assert.deepEqual(parseInlineText("low", "select", options), {
      ok: true,
      value: "low",
    });
    assert.deepEqual(parseInlineText("Archivée", "select", options), {
      ok: false,
      reason: "option",
    });
    assert.deepEqual(
      parseInlineText("Basse; élevée, basse", "multiSelect", options),
      {
        ok: true,
        value: ["low", "high"],
      }
    );
    assert.deepEqual(parseInlineText("oui", "boolean"), {
      ok: true,
      value: true,
    });
    assert.deepEqual(parseInlineText("maybe", "boolean"), {
      ok: false,
      reason: "boolean",
    });
    assert.deepEqual(parseInlineText('{"a":1}', "json"), {
      ok: true,
      value: { a: 1 },
    });
    assert.deepEqual(parseInlineText("{a:1}", "json"), {
      ok: false,
      reason: "json",
    });
    assert.deepEqual(parseInlineText("example.com", "url"), {
      ok: false,
      reason: "url",
    });
    assert.equal(parseBooleanText("FAUX"), false);
    assert.equal(parseBooleanText("✓"), true);
  });

  test("compares values by content and moves the main item first", () => {
    assert.equal(inlineValuesEqual(["a"], ["a"]), true);
    assert.equal(inlineValuesEqual(null, ""), true);
    assert.equal(inlineValuesEqual(1, 2), false);
    assert.deepEqual(withPrimaryFirst(["a", "b", "c"], "c"), ["c", "a", "b"]);
    assert.deepEqual(withPrimaryFirst(["a", "b"], "z"), ["a", "b"]);
  });

  test("plans a paste: each value read by the cell that receives it", () => {
    const first = numberHandle("1:price", 10);
    const second = numberHandle("2:price", 20);
    const third = numberHandle("3:price", 30);
    const items = planInlinePaste(
      [first.handle, second.handle, third.handle],
      ["10", "abc", "35", "40"]
    );
    assert.equal(items.length, 3);
    assert.equal(items[0]?.changed, false);
    assert.equal(items[1]?.error, "Enter a number");
    assert.equal(items[1]?.after, "abc");
    assert.equal(items[2]?.changed, true);
    const summary = summarizeInlineBatch(items, 4);
    assert.deepEqual(summary, {
      changing: 1,
      rejected: 1,
      unchanged: 1,
      skipped: 1,
    });
    assert.deepEqual(
      inlineBatchChanges(items).map((item) => item.key),
      ["3:price"]
    );
    assert.equal(inlineBatchHeadline(summary, "fr"), "1 valeur va changer");
    assert.equal(
      inlineBatchHeadline({ ...summary, changing: 3 }, "en"),
      "3 values will change"
    );
  });

  test("plans a fill checked by each cell, saves it and reverts it", async () => {
    const first = numberHandle("1:price", 10);
    const second = numberHandle("2:price", 20);
    const handles = [first.handle, second.handle];
    assert.equal(planInlineFill(handles, -1)[0]?.error, "Must be positive");
    const items = planInlineFill(handles, 25);
    const result = await applyInlineBatch(handles, items);
    assert.equal(result.saved.length, 2);
    assert.equal(first.state.value, 25);
    assert.equal(second.state.value, 25);
    await revertInlineBatch(handles, result.saved);
    assert.equal(first.state.value, 10);
    assert.equal(second.state.value, 20);
    const refused = await applyInlineBatch(
      handles,
      planInlineFill(handles, 13)
    );
    assert.equal(refused.saved.length, 0);
    assert.equal(refused.failed[0]?.message, "Refused");
  });

  test("keeps the undoable changes of the last ten seconds", () => {
    const stack = createInlineUndoStack(2);
    const undo = () => undefined;
    stack.push({ message: "a", undo }, 0);
    const second = stack.push({ message: "b", undo }, 1000);
    stack.push({ message: "c", undo }, 2000);
    assert.equal(stack.size(), 2);
    stack.remove(second);
    assert.equal(stack.pop(2000 + INLINE_UNDO_MS + 1), undefined);
    stack.push({ message: "d", undo }, 5000);
    assert.equal(stack.pop(6000)?.message, "d");
  });

  test("labels in English and French, overridable by the host", () => {
    assert.equal(
      inlineLabel("inline.changed", "fr", undefined, { label: "Prix" }),
      "Prix modifié"
    );
    assert.equal(
      inlineLabel("inline.changed", "en", undefined, { label: "Price" }),
      "Price updated"
    );
    assert.equal(
      inlineLabel("inline.undo", "fr", (key) =>
        key === "inline.undo" ? "Défaire" : key
      ),
      "Défaire"
    );
    assert.equal(
      inlineLabel("inline.undo", "en", (key) => key),
      "Undo"
    );
    assert.equal(
      inlineLabel("inline.not_editable", "fr"),
      "Ce champ ne peut pas être modifié dans le tableau."
    );
  });

  test("leaves Ctrl/⌘+Z to fields, editors and open overlays", () => {
    assert.equal(api.inlineUndoAllowed(document.body), true);
    assert.equal(api.inlineUndoAllowed(null), true);
    for (const tag of ["input", "textarea", "select", "dialog"]) {
      assert.equal(api.inlineUndoAllowed(document.createElement(tag)), false);
    }
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    const item = document.createElement("button");
    menu.append(item);
    assert.equal(api.inlineUndoAllowed(item), false);
    const cell = document.createElement("button");
    cell.setAttribute("data-inline-trigger", "");
    assert.equal(api.inlineUndoAllowed(cell), true);
  });
}
