import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import { toast } from "vue-sonner";
import { z } from "zod";
import { defineTableConfig } from "../../config";
import type {
  FormConfig,
  TableActionResult,
  TableRecord,
  YayawTableProps,
} from "../../types";
import YayawDataTable from "../YayawDataTable.vue";

const rows: TableRecord[] = [
  {
    id: "1",
    name: "Alpha",
    amount: 10,
    active: true,
    tags: [1],
    note: "first",
    kind: "a",
  },
  {
    id: "2",
    name: "Beta",
    amount: 20,
    active: false,
    tags: [2],
    note: "second",
    kind: "b",
  },
  { id: "3", name: "Gamma", amount: 30, active: true, kind: "a" },
];
const config = defineTableConfig({
  id: "catalogue-bulk",
  columns: {
    definitions: [
      { id: "name", header: "Name", type: "text", inlineEdit: true },
    ],
    mandatory: [],
    visible: ["name"],
    order: ["name"],
  },
  translations: { namespace: "bulk", keys: {} },
});
const form: FormConfig = {
  id: "item",
  submitMode: "patch",
  presentation: "modal",
  fields: [
    {
      name: "name",
      label: "Name",
      type: "text",
      required: true,
      schema: z.string().min(2),
    },
    {
      name: "amount",
      label: "Amount",
      type: "number",
      schema: z.number().min(0),
    },
    { name: "active", label: "Active", type: "switch" },
    {
      name: "tags",
      label: "Tags",
      type: "multiSelect",
      options: [{ value: 1, label: "One" }],
    },
    { name: "note", label: "Note", type: "text" },
  ],
};
const mountTable = (props: Partial<YayawTableProps> = {}) =>
  mount(YayawDataTable, {
    props: {
      tableType: "items",
      config,
      data: structuredClone(rows),
      syncUrl: false,
      getFormConfig: () => form,
      ...props,
    },
    attachTo: document.body,
    global: {
      stubs: {
        DialogPortal: { template: "<div><slot /></div>" },
        // jsdom has no geometry for the tooltip restored with keyboard focus.
        PopperArrow: true,
        PopperContent: { template: "<div><slot /></div>" },
      },
    },
  });
type Wrapper = ReturnType<typeof mountTable>;
const open = async (wrapper: Wrapper) => {
  await flushPromises();
  for (const checkbox of wrapper
    .findAll('tbody input[type="checkbox"]')
    .slice(0, 2)) {
    await checkbox.setValue(true);
  }
  const trigger = wrapper.get<HTMLButtonElement>('[aria-label="Bulk edit"]');
  trigger.element.focus();
  await trigger.trigger("click");
  await flushPromises();
};
const available = async (wrapper: Wrapper) => {
  // Up to twelve fields left to change are listed with what they hold; more go in the picker.
  const listed = wrapper.findAll("[data-bulk-pick]");
  if (listed.length) {
    return listed.map((pick) => pick.attributes("data-bulk-pick"));
  }
  const add = wrapper
    .findAll("button")
    .find((button) => button.text() === "Add a field");
  if (!add) {
    throw new Error("Missing Add a field button");
  }
  if (add.attributes("aria-expanded") !== "true") {
    await add.trigger("click");
  }
  await flushPromises();
  return wrapper
    .findAll("[data-bulk-option]")
    .map((option) => option.attributes("data-bulk-option"));
};
const apply = async (wrapper: Wrapper, name: string) => {
  await available(wrapper);
  const pick = wrapper.find(`[data-bulk-pick="${name}"]`);
  await (pick.exists()
    ? pick
    : wrapper.get(`[data-bulk-option="${name}"]`)
  ).trigger("click");
  await flushPromises();
};
// Every added field starts on "Keep": tests pick an operation, preview, then apply.
const choose = async (wrapper: Wrapper, name: string, op = "replace") => {
  await wrapper
    .get<HTMLInputElement>(
      `[data-bulk-field="${name}"] [data-bulk-op="${op}"] input`
    )
    .setValue(true);
  await flushPromises();
};
const preview = async (wrapper: Wrapper) => {
  await flushPromises();
  await wrapper.get("form").trigger("submit");
  await flushPromises();
};
const confirm = async (wrapper: Wrapper) => {
  await wrapper.get("[data-bulk-apply]").trigger("click");
  await flushPromises();
};
const submit = async (wrapper: Wrapper) => {
  await preview(wrapper);
  if (wrapper.find("[data-bulk-apply]").exists()) {
    await confirm(wrapper);
  }
};
const submitDisabled = (wrapper: Wrapper) =>
  wrapper.get('button[type="submit"]').attributes("disabled") !== undefined;
const selected = (wrapper: Wrapper) =>
  wrapper
    .findAll<HTMLInputElement>('tbody input[type="checkbox"]')
    .filter((input) => input.element.checked).length;

enableAutoUnmount((unmount) =>
  afterEach(() => {
    unmount();
    document.body.replaceChildren();
  })
);
beforeEach(() => {
  window.history.replaceState({}, "", "/");
  // jsdom has no layout; Reka's keyboard listbox still calls the browser scrolling API.
  Element.prototype.scrollIntoView = vi.fn();
});

describe("generated bulk catalogue", () => {
  it("uses each table's catalogue by default and only validates fields being changed", async () => {
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const update = vi.fn();
    const wrapper = mountTable({
      getTableActions: () => ({ bulkUpdate, update }),
    });
    await open(wrapper);
    expect(wrapper.find('textarea[aria-label="JSON fields"]').exists()).toBe(
      false
    );
    expect(wrapper.findAll("[data-bulk-field]")).toHaveLength(0);
    expect(await available(wrapper)).toHaveLength(5);
    expect(submitDisabled(wrapper)).toBe(true);
    await apply(wrapper, "amount");
    // Added but kept: nothing to apply.
    expect(submitDisabled(wrapper)).toBe(true);
    await choose(wrapper, "amount");
    await wrapper.get('[data-field-name="amount"] input').setValue(-1);
    await submit(wrapper);
    expect(bulkUpdate).not.toHaveBeenCalled();
    await wrapper.get('[data-field-name="amount"] input').setValue(0);
    await submit(wrapper);
    expect(bulkUpdate).toHaveBeenCalledExactlyOnceWith(["1", "2"], {
      amount: 0,
    });
    expect(update).not.toHaveBeenCalled();
    expect(selected(wrapper)).toBe(0);
    expect(wrapper.find("form").exists()).toBe(false);
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(wrapper.element)
    );
  });

  it("added fields without an operation change nothing (no silent clearing)", async () => {
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
    await open(wrapper);
    for (const name of ["active", "tags", "note"]) {
      await apply(wrapper, name);
    }
    expect(wrapper.get('[data-bulk-summary="note"]').text()).toBe(
      "Several values (2)"
    );
    expect(wrapper.get('[data-bulk-summary="note"]').attributes("title")).toBe(
      "first ×1, second ×1"
    );
    expect(wrapper.get('[data-bulk-summary="active"]').text()).toBe(
      "Several values (2)"
    );
    expect(
      wrapper.get('[data-bulk-summary="active"]').attributes("title")
    ).toBe("Yes ×1, No ×1");
    expect(submitDisabled(wrapper)).toBe(true);
    await preview(wrapper);
    expect(bulkUpdate).not.toHaveBeenCalled();
  });

  it("allows false and explicit clears, confirmed, without overwriting unselected fields", async () => {
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
    await open(wrapper);
    await apply(wrapper, "active");
    // "Replace" on a mixed switch starts from off: false is a real value to write.
    await choose(wrapper, "active");
    expect(
      wrapper
        .get('[data-bulk-field="active"] [role="switch"]')
        .attributes("aria-checked")
    ).toBe("false");
    for (const name of ["tags", "note"]) {
      await apply(wrapper, name);
      await choose(wrapper, name, "clear");
    }
    await preview(wrapper);
    expect(wrapper.get("[data-bulk-preview-count]").text()).toBe(
      "2 of 2 rows change"
    );
    expect(wrapper.get("[data-bulk-confirm]").text()).toContain(
      "Tags, Note will be cleared"
    );
    expect(
      wrapper.get("[data-bulk-apply]").attributes("disabled")
    ).toBeDefined();
    await wrapper
      .get('[data-bulk-confirm] input[type="checkbox"]')
      .setValue(true);
    await confirm(wrapper);
    expect(bulkUpdate.mock.calls).toEqual([
      [["1"], { active: false, tags: [], note: "" }],
      [["2"], { tags: [], note: "" }],
    ]);
  });

  it("reuses transforms on each row's patch and skips single-row initial loaders", async () => {
    const loadInitialValues = vi.fn();
    const transform = vi.fn((values: TableRecord) => ({
      cents: Number(values.amount) * 100,
    }));
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const wrapper = mountTable({
      getTableActions: () => ({ bulkUpdate }),
      getFormConfig: () => ({
        ...form,
        loadInitialValues,
        transform,
        schema: z.object({ name: z.string().min(1) }),
      }),
    });
    await open(wrapper);
    await apply(wrapper, "amount");
    await choose(wrapper, "amount");
    await wrapper.get('[data-field-name="amount"] input').setValue(2);
    await submit(wrapper);
    expect(loadInitialValues).not.toHaveBeenCalled();
    expect(transform).toHaveBeenCalledWith(
      { amount: 2 },
      expect.objectContaining({
        bulkEdit: expect.objectContaining({ fields: ["amount"] }),
      })
    );
    expect(bulkUpdate).toHaveBeenCalledWith(["1", "2"], { cents: 200 });
  });

  it("computes number operations on each row's stored value", async () => {
    const onBulkUpdate = vi.fn(async () => ({ success: true }));
    const wrapper = mountTable({ getTableActions: () => ({ onBulkUpdate }) });
    await open(wrapper);
    await apply(wrapper, "amount");
    await choose(wrapper, "amount", "increasePercent");
    await wrapper.get('[data-bulk-amount="amount"]').setValue("10");
    await submit(wrapper);
    expect(onBulkUpdate).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ id: "1", patch: { amount: 11 } }),
      expect.objectContaining({ id: "2", patch: { amount: 22 } }),
    ]);
  });

  it("checks hidden, disabled, and excluded fields against every selected row", async () => {
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const fields: FormConfig["fields"] = [
      { name: "id", label: "ID", type: "text" },
      { name: "secret", label: "Secret", type: "text", bulkEdit: false },
      { name: "code", label: "Code", type: "text", unique: true },
      { name: "ref", label: "Ref", type: "text", bulk: false },
      {
        name: "locked",
        label: "Locked",
        type: "text",
        disabled: (context) => context.row?.id === "2",
      },
      {
        name: "hidden",
        label: "Hidden",
        type: "text",
        hidden: (context) => context.values.kind === "b",
      },
      { name: "kind", label: "Kind", type: "text" },
    ];
    const wrapper = mountTable({
      getTableActions: () => ({ bulkUpdate }),
      getFormConfig: () => ({ ...form, fields }),
    });
    await open(wrapper);
    expect(await available(wrapper)).toEqual(["kind"]);
    await apply(wrapper, "kind");
    await choose(wrapper, "kind");
    await wrapper.get('[data-field-name="kind"] input').setValue("a");
    await flushPromises();
    expect(await available(wrapper)).toContain("hidden");
    await apply(wrapper, "hidden");
    await choose(wrapper, "hidden");
    await wrapper.get('[data-field-name="hidden"] input').setValue("draft");
    await wrapper.get('[data-field-name="kind"] input').setValue("b");
    await submit(wrapper);
    expect(bulkUpdate).toHaveBeenCalledWith(["1"], { kind: "b" });
  });

  it("does not open a catalogue for mixed resolved form types", async () => {
    const wrapper = mountTable({
      config: {
        ...config,
        form: { resolveEditFormType: (row) => String(row.kind) },
      },
      getTableActions: () => ({ bulkUpdate: vi.fn() }),
    });
    await open(wrapper);
    expect(wrapper.find("form").exists()).toBe(false);
    expect(toast.getHistory().at(-1)).toMatchObject({
      type: "error",
      title: "Select rows with the same edit form.",
    });
  });

  it("keeps the opened target IDs, names refused rows and retries only them", async () => {
    const bulkUpdate = vi
      .fn<
        (
          ids: string[],
          values: TableRecord
        ) => Promise<TableActionResult<TableRecord[]>>
      >()
      .mockResolvedValueOnce({
        success: false,
        failedIds: ["2"],
        error: "Second row denied",
      })
      .mockResolvedValueOnce({ success: true });
    const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
    await open(wrapper);
    await wrapper.findAll('tbody input[type="checkbox"]')[2]?.setValue(true);
    await apply(wrapper, "note");
    await choose(wrapper, "note");
    await wrapper.get('[data-field-name="note"] input').setValue("draft");
    await submit(wrapper);
    expect(bulkUpdate).toHaveBeenNthCalledWith(1, ["1", "2"], {
      note: "draft",
    });
    expect(wrapper.get('[data-bulk-failed="2"]').text()).toContain(
      "Second row denied"
    );
    expect(wrapper.get('[data-bulk-failed="2"]').text()).toContain("Beta");
    expect(selected(wrapper)).toBe(2);
    expect(
      wrapper.get<HTMLInputElement>('[data-field-name="note"] input').element
        .value
    ).toBe("draft");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Retry the refused rows")
      ?.trigger("click");
    await flushPromises();
    expect(bulkUpdate).toHaveBeenNthCalledWith(2, ["2"], { note: "draft" });
    expect(selected(wrapper)).toBe(1);
  });

  it("keeps drafts after rejection and blocks duplicate submissions", async () => {
    let reject!: (error: Error) => void;
    const bulkUpdate = vi.fn(
      () =>
        new Promise<TableActionResult<TableRecord[]>>((_resolve, fail) => {
          reject = fail;
        })
    );
    const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
    await open(wrapper);
    await apply(wrapper, "note");
    await choose(wrapper, "note");
    await wrapper.get('[data-field-name="note"] input').setValue("draft");
    await submit(wrapper);
    await submit(wrapper);
    expect(bulkUpdate).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-bulk-progress]").exists()).toBe(true);
    expect(
      wrapper.get('button[aria-label="Close"]').attributes("disabled")
    ).toBeDefined();
    reject(new Error("Offline"));
    await flushPromises();
    expect(wrapper.get("[data-bulk-result]").text()).toContain("Offline");
    expect(selected(wrapper)).toBe(2);
    expect(
      wrapper.get<HTMLInputElement>('[data-field-name="note"] input').element
        .value
    ).toBe("draft");
  });

  it("preserves callback precedence and allows explicit JSON compatibility", async () => {
    const onBulkEdit = vi.fn();
    const wrapper = mountTable({ onBulkEdit });
    await open(wrapper);
    expect(onBulkEdit).toHaveBeenCalledOnce();
    expect(wrapper.find("form").exists()).toBe(false);
    wrapper.unmount();
    const legacy = mountTable({
      config: { ...config, form: { bulkEditMode: "json" } },
      getTableActions: () => ({ bulkUpdate: vi.fn() }),
    });
    await open(legacy);
    expect(legacy.find('textarea[aria-label="JSON fields"]').exists()).toBe(
      true
    );
  });

  it("keeps catalogues isolated between two table instances", async () => {
    const first = mountTable({
      getTableActions: () => ({ bulkUpdate: vi.fn() }),
    });
    const second = mountTable({
      config: { ...config, id: "second" },
      getTableActions: () => ({ bulkUpdate: vi.fn() }),
      getFormConfig: () => ({
        id: "second-form",
        fields: [{ name: "address", label: "Address", type: "text" }],
      }),
    });
    await open(first);
    expect(await available(first)).toHaveLength(5);
    await first.get('button[aria-label="Close"]').trigger("click");
    await open(second);
    expect(await available(second)).toEqual(["address"]);
  });

  it("blocks rows without edit permission: the preview refuses them before saving", async () => {
    const permission = reactive({ allowed: false });
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const wrapper = mountTable({
      config: {
        ...config,
        table: { ...config.table, canEditRow: () => permission.allowed },
      },
      getTableActions: () => ({ bulkUpdate }),
    });
    await flushPromises();
    for (const checkbox of wrapper
      .findAll('tbody input[type="checkbox"]')
      .slice(0, 2)) {
      await checkbox.setValue(true);
    }
    expect(wrapper.find('[aria-label="Bulk edit"]').exists()).toBe(false);
    permission.allowed = true;
    await flushPromises();
    await wrapper.get('[aria-label="Bulk edit"]').trigger("click");
    await flushPromises();
    await apply(wrapper, "note");
    await choose(wrapper, "note");
    await wrapper.get('[data-field-name="note"] input').setValue("x");
    permission.allowed = false;
    await submit(wrapper);
    expect(bulkUpdate).not.toHaveBeenCalled();
    expect(wrapper.get("[data-bulk-preview]").text()).toContain("Read-only");
    expect(
      wrapper.get("[data-bulk-apply]").attributes("disabled")
    ).toBeDefined();
  });

  it("supports an explicit generated-column catalogue without a form provider", async () => {
    const bulkUpdate = vi.fn(async () => ({ success: true }));
    const wrapper = mountTable({
      getFormConfig: undefined,
      config: { ...config, form: { bulkEditMode: "catalogue" } },
      getTableActions: () => ({ bulkUpdate }),
    });
    await open(wrapper);
    expect(await available(wrapper)).toEqual(["name"]);
    await apply(wrapper, "name");
    await choose(wrapper, "name");
    await wrapper.get('[data-field-name="name"] input').setValue("Updated");
    await submit(wrapper);
    expect(bulkUpdate).toHaveBeenCalledWith(["1", "2"], { name: "Updated" });
  });

  it("restores focus to the bulk trigger on cancellation without clearing selection", async () => {
    const bulkUpdate = vi.fn();
    const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
    await open(wrapper);
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Cancel")
      ?.trigger("click");
    await flushPromises();
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(
        wrapper.get('[aria-label="Bulk edit"]').element
      )
    );
    expect(selected(wrapper)).toBe(2);
    expect(bulkUpdate).not.toHaveBeenCalled();
  });
});

it("retains insertion order and removes a prepared property from the update", async () => {
  const bulkUpdate = vi.fn(async () => ({ success: true }));
  const wrapper = mountTable({
    getTableActions: () => ({ bulkUpdate }),
    getFormConfig: () => ({
      ...form,
      fields: form.fields.filter((field) =>
        ["note", "amount"].includes(field.name)
      ),
    }),
  });
  await open(wrapper);
  await apply(wrapper, "note");
  await choose(wrapper, "note");
  await wrapper.get('[data-field-name="note"] input').setValue("Keep this");
  await apply(wrapper, "amount");
  await choose(wrapper, "amount");
  await wrapper.get('[data-field-name="amount"] input').setValue(24);
  expect(
    wrapper
      .findAll("[data-bulk-field]")
      .map((field) => field.attributes("data-bulk-field"))
  ).toEqual(["note", "amount"]);
  // The fields left are listed with what they hold; a removed field returns to the list and takes the focus.
  expect(wrapper.find('[data-bulk-pick="amount"]').exists()).toBe(false);
  await wrapper.get('[aria-label="Remove Amount"]').trigger("click");
  await flushPromises();
  expect(document.activeElement).toBe(
    wrapper.get('[data-bulk-pick="amount"]').element
  );
  await submit(wrapper);
  expect(bulkUpdate).toHaveBeenCalledWith(["1", "2"], { note: "Keep this" });
});

it("disables invalid drafts and never offers Clear on required fields", async () => {
  const bulkUpdate = vi.fn(async () => ({ success: true }));
  const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
  await open(wrapper);
  expect(submitDisabled(wrapper)).toBe(true);
  await apply(wrapper, "amount");
  await choose(wrapper, "amount");
  await wrapper.get('[data-field-name="amount"] input').setValue(-1);
  await flushPromises();
  expect(submitDisabled(wrapper)).toBe(true);
  await apply(wrapper, "name");
  expect(
    wrapper.find('[data-bulk-field="name"] [data-bulk-op="clear"]').exists()
  ).toBe(false);
  await wrapper.get('[aria-label="Remove Name"]').trigger("click");
  await wrapper.get('[data-field-name="amount"] input').setValue(0);
  await flushPromises();
  expect(submitDisabled(wrapper)).toBe(false);
});

it("searches properties and keeps a required field out of the patch after removal", async () => {
  const bulkUpdate = vi.fn(async () => ({ success: true }));
  const wrapper = mountTable({ getTableActions: () => ({ bulkUpdate }) });
  await open(wrapper);
  // A short list shows every field with what it holds: no search needed.
  expect(await available(wrapper)).toContain("name");
  expect(wrapper.get('[data-bulk-pick="name"]').text()).toContain("Name");
  await apply(wrapper, "name");
  await choose(wrapper, "name");
  await apply(wrapper, "note");
  await choose(wrapper, "note");
  await wrapper.get('[data-field-name="note"] input').setValue("Updated");
  await wrapper.get('[aria-label="Remove Name"]').trigger("click");
  await submit(wrapper);
  expect(bulkUpdate).toHaveBeenCalledWith(["1", "2"], { note: "Updated" });
});
