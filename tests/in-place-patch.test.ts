import { expect, test } from "bun:test";
import { inPlacePatch } from "../src/components/ui/yayaw-table/utils/form-experience";

const start = { name: "Ada", city: "", tags: [1] };

test("an edit in place saves only what changed, its own control's other values included", async () => {
  expect(
    await inPlacePatch({
      context: {},
      field: {},
      name: "name",
      start,
      values: { ...start, tags: [1, 2] },
    })
  ).toEqual({ tags: [1, 2] });
  expect(
    await inPlacePatch({
      context: {},
      field: {},
      name: "name",
      start,
      values: { ...start },
    })
  ).toEqual({});
});

test("what a choice prefills never replaces what the control set, and its failure changes nothing", async () => {
  const values = { ...start, name: "Grace", city: "Paris" };
  expect(
    await inPlacePatch({
      context: {},
      field: { afterChange: () => ({ city: "London", tags: [] }) },
      name: "name",
      start,
      values,
    })
  ).toEqual({ name: "Grace", city: "Paris", tags: [] });
  expect(
    await inPlacePatch({
      context: {},
      field: { afterChange: () => Promise.reject(new Error("offline")) },
      name: "name",
      start,
      values,
    })
  ).toEqual({ name: "Grace", city: "Paris" });
});
