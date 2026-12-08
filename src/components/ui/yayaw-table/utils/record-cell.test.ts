import { describe, expect, test } from "bun:test";
import { isRecordCellColumn, resolveRecordCell } from "./record-cell";

describe("record cells", () => {
  const row = { name: "Acme", place: "Paris, France", logo: " /acme.png ", tags: ["a", "b"] };

  test("an ordinary column draws no record cell", () => {
    expect(isRecordCellColumn({ id: "name", type: "text" })).toBe(false);
    expect(resolveRecordCell({ id: "name" }, row, "Acme")).toBeUndefined();
  });

  test("the second line is the subtitle column's value, absent when empty", () => {
    expect(resolveRecordCell({ subtitleColumn: "place" }, row, "Acme")).toEqual({ subtitle: "Paris, France" });
    expect(resolveRecordCell({ subtitleColumn: "tags" }, row, "Acme")).toEqual({ subtitle: "a, b" });
    expect(resolveRecordCell({ subtitleColumn: "missing" }, row, "Acme")).toEqual({});
  });

  test("the avatar is named by the cell's value unless a column names it", () => {
    expect(resolveRecordCell({ avatar: true }, row, "Acme SAS")?.avatar).toEqual({ name: "Acme SAS", shape: undefined, source: undefined });
    expect(resolveRecordCell({ avatar: { nameColumn: "place", imageColumn: "logo", shape: "square" } }, row, "x")?.avatar)
      .toEqual({ name: "Paris, France", shape: "square", source: "/acme.png" });
  });

  test("image columns keep avatar for their placeholder", () => {
    expect(isRecordCellColumn({ type: "image", avatar: true, subtitleColumn: "place" })).toBe(false);
  });
});
