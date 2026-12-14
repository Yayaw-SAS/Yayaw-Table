import assert from "node:assert/strict";
import type {
  createKanbanMoveHistory,
  kanbanHistoryLabels,
} from "../src/components/ui/yayaw-table/utils/kanban-move";

const SERVER_REFUSED = /Server refused/;

type Test = (name: string, run: () => Promise<void> | void) => void;

export function kanbanHistorySuite(
  test: Test,
  create: typeof createKanbanMoveHistory,
  labels: typeof kanbanHistoryLabels
): void {
  test("undoes and redoes card moves through the board's move path", async () => {
    const history = create();
    const writes: string[] = [];
    const apply = (rowId: string, target: string) => {
      writes.push(`${rowId}->${target}`);
      return Promise.resolve(true);
    };
    history.record({ rowId: "1", from: "todo", to: "doing" });
    history.record({ rowId: "2", from: "doing", to: "done" });
    history.record({ rowId: "3", from: "done", to: "done" });
    assert.equal(history.canRedo(), false);
    assert.deepEqual(await history.undo(apply), {
      rowId: "2",
      from: "doing",
      to: "done",
    });
    await history.undo(apply);
    assert.equal(history.canUndo(), false);
    assert.equal(await history.undo(apply), undefined);
    await history.redo(apply);
    assert.deepEqual(writes, ["2->doing", "1->todo", "1->doing"]);
    assert.equal(history.canUndo(), true);
    assert.equal(history.canRedo(), true);
    history.record({ rowId: "4", from: "todo", to: "done" });
    assert.equal(history.canRedo(), false);
  });

  test("keeps the history when a step is refused or fails", async () => {
    const history = create();
    history.record({ rowId: "1", from: "todo", to: "doing" });
    assert.equal(await history.undo(() => Promise.resolve(false)), undefined);
    assert.equal(history.canUndo(), true);
    await assert.rejects(
      history.undo(() => Promise.reject(new Error("Server refused"))),
      SERVER_REFUSED
    );
    assert.equal(history.canUndo(), true);
    assert.equal(history.canRedo(), false);
  });

  test("runs one step at a time, bounds and clears the history", async () => {
    const history = create(2);
    for (const rowId of ["1", "2", "3"]) {
      history.record({ rowId, from: "a", to: "b" });
    }
    let release: (value: boolean) => void = () => undefined;
    const first = history.undo(
      () =>
        new Promise<boolean>((resolve) => {
          release = resolve;
        })
    );
    assert.equal(history.canUndo(), false);
    assert.equal(await history.undo(() => Promise.resolve(true)), undefined);
    release(true);
    assert.equal((await first)?.rowId, "3");
    assert.equal((await history.undo(() => Promise.resolve(true)))?.rowId, "2");
    assert.equal(history.canUndo(), false);
    history.clear();
    assert.equal(history.canRedo(), false);
  });

  test("says what Ctrl/Cmd+Z did in English and French", () => {
    assert.deepEqual(labels("fr-FR"), {
      undo: "Déplacement annulé",
      redo: "Déplacement rétabli",
    });
    assert.equal(labels("en").undo, "Move undone");
  });
}
