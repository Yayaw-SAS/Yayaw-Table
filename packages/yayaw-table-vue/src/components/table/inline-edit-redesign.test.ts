import {
  DOMWrapper,
  flushPromises,
  mount,
  type VueWrapper,
} from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import { computed, defineComponent, h, reactive } from "vue";
import { inlineTestPortals } from "../../../tests/menu-helpers";
import { defineTableConfig } from "../../config";
import { type TableContextValue, tableContextKey } from "../../context";
import { createTranslations } from "../../translations";
import type {
  ColumnDefinition,
  TableActionResult,
  TableActions,
  TableRecord,
} from "../../types";
import YayawDataTable from "../YayawDataTable.vue";
import CellRenderer from "./CellRenderer.vue";
import InlineEditField from "./InlineEditField.vue";

inlineTestPortals();

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  vi.useRealTimers();
  document.body.replaceChildren();
});

const page = () => new DOMWrapper(document.body);
const panel = () => document.querySelector<HTMLElement>("[data-inline-panel]");
const settle = async () => {
  await flushPromises();
  await new Promise((resolve) => setTimeout(resolve, 10));
  await flushPromises();
};

const createCell = (input: {
  row: TableRecord;
  column: ColumnDefinition;
  table?: Record<string, unknown>;
  update?: (id: string, values: TableRecord) => Promise<TableActionResult>;
}) => {
  const row = reactive(input.row);
  const { column } = input;
  const update = vi.fn(input.update ?? (async () => ({ success: true })));
  const context = {
    config: defineTableConfig({
      id: "inline-redesign",
      columns: { definitions: [column], mandatory: [], visible: [], order: [] },
      translations: { namespace: "items", keys: {} },
      table: {
        allowInlineEdit: true,
        inlineEdit: { enabled: true, debounceMs: 40, ...input.table },
      },
    }),
    tableType: "items",
    actions: computed(() => ({ update })),
    translations: computed(() => createTranslations("en")),
    getFormConfig: vi.fn(() => undefined),
    getRowId: () => "1",
    refresh: vi.fn(async () => undefined),
  } as unknown as TableContextValue;
  const wrapper = mount(CellRenderer, {
    props: { row, column, value: row[column.accessorKey ?? column.id] },
    attachTo: document.body,
    global: {
      provide: { [tableContextKey as symbol]: context },
      stubs: {
        PopperArrow: true,
        PopperContent: { template: "<div><slot /></div>" },
      },
    },
  });
  mounted.push(wrapper);
  return { wrapper, update, row };
};

const open = async (wrapper: VueWrapper) => {
  await wrapper.trigger("click");
  await settle();
};

const panelInput = () =>
  page().get<HTMLInputElement>("[data-inline-panel] input");

it("opens the editor in an anchored panel and keeps the cell in the row", async () => {
  const { wrapper } = createCell({
    row: { id: "1", name: "Ada" },
    column: { id: "name", header: "Name", type: "text" },
  });
  await open(wrapper);
  const opened = panel();
  expect(opened?.getAttribute("role")).toBe("dialog");
  expect(opened?.getAttribute("aria-label")).toBe("Edit Name");
  expect(Number.parseFloat(opened?.style.width ?? "0")).toBeGreaterThanOrEqual(
    280
  );
  expect(opened?.textContent).toContain(
    "Enter to save · Tab next · Esc to cancel"
  );
  // The display stays in the row, so its height does not change.
  expect(wrapper.text()).toContain("Ada");
  expect(wrapper.attributes("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(panelInput().element);
});

it("opens long text in a wide panel with the multi-line reminder", async () => {
  const { wrapper } = createCell({
    row: { id: "1", notes: "Long" },
    column: {
      id: "notes",
      header: "Notes",
      type: "text",
      inlineEdit: { enabled: true, editor: "textarea" },
    },
  });
  await open(wrapper);
  expect(Number.parseFloat(panel()?.style.width ?? "0")).toBeGreaterThanOrEqual(
    420
  );
  expect(panel()?.textContent).toContain("Ctrl/⌘+Enter to save");
});

it("saves with Enter, cancels with Escape and returns focus to the cell", async () => {
  const { wrapper, update } = createCell({
    row: { id: "1", name: "Ada" },
    column: { id: "name", header: "Name", type: "text" },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  await panelInput().setValue("Grace");
  await panelInput().trigger("keydown", { key: "Escape" });
  await settle();
  expect(panel()).toBeNull();
  expect(update).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(wrapper.element);
  await wrapper.trigger("keydown", { key: "F2" });
  await settle();
  await panelInput().setValue("Grace");
  await panelInput().trigger("keydown", { key: "Enter" });
  await settle();
  expect(update).toHaveBeenCalledWith(
    "1",
    { name: "Grace" },
    expect.anything()
  );
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(wrapper.element);
});

it("starts the editor from a typed key", async () => {
  const { wrapper } = createCell({
    row: { id: "1", name: "Ada" },
    column: { id: "name", header: "Name", type: "text" },
  });
  await wrapper.trigger("keydown", { key: "G" });
  await settle();
  expect(panelInput().element.value).toBe("G");
});

it("shows a precise error in the panel, keeps the input and blocks Enter", async () => {
  const { wrapper, update } = createCell({
    row: { id: "1", name: "Ada" },
    column: {
      id: "name",
      header: "Name",
      type: "text",
      inlineEdit: {
        enabled: true,
        validate: (value: unknown) =>
          String(value).length < 3 ? "At least 3 letters" : undefined,
      },
    },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  await panelInput().setValue("Al");
  await panelInput().trigger("keydown", { key: "Enter" });
  await settle();
  const error = document.querySelector<HTMLElement>(
    "[data-inline-panel] [data-inline-error]"
  );
  expect(error?.textContent?.trim()).toBe("At least 3 letters");
  expect(panelInput().attributes("aria-invalid")).toBe("true");
  expect(panelInput().attributes("aria-describedby")).toBe(error?.id);
  expect(panelInput().element.value).toBe("Al");
  expect(update).not.toHaveBeenCalled();
});

it("shows a server refusal in the panel where the value was typed", async () => {
  const { wrapper } = createCell({
    row: { id: "1", code: "A1" },
    column: { id: "code", header: "Code", type: "text" },
    table: { debounceMs: 10_000 },
    update: async () => ({
      success: false,
      fieldErrors: { code: "This code is already used" },
    }),
  });
  await open(wrapper);
  await panelInput().setValue("B2");
  await panelInput().trigger("keydown", { key: "Enter" });
  await settle();
  expect(
    document
      .querySelector("[data-inline-panel] [data-inline-error]")
      ?.textContent?.trim()
  ).toBe("This code is already used");
  expect(panelInput().element.value).toBe("B2");
});

it("refuses broken JSON with a translated message", async () => {
  const { wrapper, update } = createCell({
    row: { id: "1", meta: null },
    column: { id: "meta", header: "Meta", type: "json" },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  const area = page().get<HTMLTextAreaElement>("[data-inline-panel] textarea");
  await area.setValue("{a:1}");
  await area.trigger("keydown", { key: "Enter", ctrlKey: true });
  await settle();
  expect(
    document.querySelector("[data-inline-panel] [data-inline-error]")
      ?.textContent
  ).toContain("Invalid JSON");
  expect(update).not.toHaveBeenCalled();
});

it("flips a boolean in one click without opening a panel", async () => {
  const { wrapper, update } = createCell({
    row: { id: "1", active: false },
    column: { id: "active", header: "Active", type: "boolean" },
  });
  await open(wrapper);
  expect(panel()).toBeNull();
  expect(update).toHaveBeenCalledWith("1", { active: true }, expect.anything());
});

it("lights the saved cell up after a save", async () => {
  const { wrapper } = createCell({
    row: { id: "1", name: "Ada" },
    column: { id: "name", header: "Name", type: "text" },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  await panelInput().setValue("Grace");
  await panelInput().trigger("keydown", { key: "Enter" });
  await settle();
  expect(wrapper.attributes("data-inline-saved")).toBe("");
});

it("waits for Enter when the column saves on confirmation", async () => {
  const { wrapper, update } = createCell({
    row: { id: "1", name: "Ada" },
    column: {
      id: "name",
      header: "Name",
      type: "text",
      inlineEdit: { enabled: true, saveMode: "confirm" },
    },
  });
  await open(wrapper);
  await panelInput().setValue("Grace");
  await new Promise((resolve) => setTimeout(resolve, 120));
  await flushPromises();
  expect(update).not.toHaveBeenCalled();
  await panelInput().trigger("keydown", { key: "Enter" });
  await settle();
  expect(update).toHaveBeenCalledWith(
    "1",
    { name: "Grace" },
    expect.anything()
  );
});

it("shows the outline at rest when the hint is always", () => {
  const { wrapper } = createCell({
    row: { id: "1", name: "Ada" },
    column: { id: "name", header: "Name", type: "text" },
    table: { hint: "always" },
  });
  expect(wrapper.attributes("data-inline-hint")).toBe("always");
});

const RatingEditor = defineComponent({
  props: { modelValue: { type: null, default: undefined } },
  emits: ["update:modelValue", "commit", "cancel"],
  setup(props, { emit }) {
    return () =>
      h(
        "div",
        { "data-rating-editor": "" },
        [1, 2, 3].map((rating) =>
          h(
            "button",
            {
              type: "button",
              "aria-pressed": props.modelValue === rating,
              onClick: () => {
                emit("update:modelValue", rating);
                emit("commit", rating);
              },
            },
            `${rating} stars`
          )
        )
      );
  },
});

it("edits a custom type with the column's own editor in the panel", async () => {
  const { wrapper, update } = createCell({
    row: { id: "1", rating: 1 },
    column: {
      id: "rating",
      header: "Rating",
      type: "text",
      inlineEdit: { enabled: true, component: RatingEditor },
    },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  const editor = page().get("[data-inline-panel] [data-rating-editor]");
  await editor.findAll("button")[2]?.trigger("click");
  await settle();
  expect(update).toHaveBeenCalledWith("1", { rating: 3 }, expect.anything());
});

it("creates an option from the cell through onCreateOption", async () => {
  const onCreateOption = vi.fn((label: string) =>
    Promise.resolve({ value: label.toLowerCase(), label })
  );
  const { wrapper } = createCell({
    row: { id: "1", status: "draft" },
    column: {
      id: "status",
      header: "Status",
      type: "select",
      options: [{ value: "draft", label: "Draft" }],
      inlineEdit: { enabled: true, onCreateOption },
    },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  await page()
    .get('[data-inline-panel] input[role="combobox"]')
    .setValue("Review");
  await settle();
  const create = page()
    .findAll('[role="option"]')
    .find((option) => option.text().includes("Review"));
  expect(create).toBeDefined();
  await create?.trigger("click");
  await settle();
  expect(onCreateOption).toHaveBeenCalled();
  expect(onCreateOption.mock.calls[0]?.[0]).toBe("Review");
});

it("makes a list item the main one with its star", async () => {
  const { wrapper } = createCell({
    row: { id: "1", tags: ["a", "b"] },
    column: {
      id: "tags",
      header: "Tags",
      type: "multiSelect",
      options: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
      ],
      inlineEdit: { enabled: true, primary: true },
    },
    table: { debounceMs: 10_000 },
  });
  await open(wrapper);
  const star = page().get('[aria-label="Make Beta the main one"]');
  expect(star.attributes("aria-pressed")).toBe("false");
  await star.trigger("click");
  await settle();
  expect(
    page()
      .get('[aria-label="Make Beta the main one"]')
      .attributes("aria-pressed")
  ).toBe("true");
});

it("edits the same field outside a table", async () => {
  const onSave = vi.fn(async () => ({ success: true }));
  const wrapper = mount(InlineEditField, {
    attachTo: document.body,
    props: {
      column: { id: "name", header: "Name", type: "text" },
      row: { id: "7", name: "Ada" },
      onSave,
    },
  });
  mounted.push(wrapper);
  await wrapper.get("[data-inline-trigger]").trigger("click");
  await settle();
  await panelInput().setValue("Grace");
  await panelInput().trigger("keydown", { key: "Enter" });
  await settle();
  expect(onSave).toHaveBeenCalled();
});

// In a table ---------------------------------------------------------------------

const tableRows = [
  { id: "1", name: "Alpha", price: 10, owner: "Ann", locked: false },
  { id: "2", name: "Beta", price: 20, owner: "Bob", locked: true },
];

const mountTable = (actions: TableActions) => {
  const wrapper = mount(YayawDataTable, {
    attachTo: document.body,
    global: {
      stubs: {
        PopperArrow: true,
        PopperContent: { template: "<div><slot /></div>" },
      },
    },
    props: {
      config: defineTableConfig({
        id: "inline-grid",
        translations: { namespace: "grid", keys: {} },
        columns: {
          definitions: [
            { id: "name", header: "Name", type: "text", inlineEdit: true },
            {
              id: "price",
              header: "Price",
              type: "number",
              inlineEdit: {
                enabled: true,
                canEdit: (row: TableRecord) => row.locked !== true,
              },
            },
            { id: "owner", header: "Owner", type: "text" },
          ],
          mandatory: [],
          visible: ["name", "price", "owner"],
          order: ["name", "price", "owner"],
        },
        table: {
          allowInlineEdit: true,
          enablePagination: false,
          inlineEdit: { debounceMs: 10_000 },
        },
      }),
      tableType: "grid",
      data: tableRows.map((row) => ({ ...row })),
      getTableActions: () => actions,
      syncUrl: false,
    },
  });
  mounted.push(wrapper);
  return wrapper;
};

const gridCell = (wrapper: VueWrapper, row: number, column: string) =>
  wrapper.findAll("tbody tr")[row]?.find(`[data-inline-cell="${column}"]`);

it("shows no header lock by default, marks read-only cells and honors canEdit per row", async () => {
  const wrapper = mountTable({
    update: vi.fn(async () => ({ success: true })),
  });
  await settle();
  const headers = wrapper.findAll("thead th");
  const owner = headers.find((th) => th.text().includes("Owner"));
  const name = headers.find((th) => th.text().includes("Name"));
  expect(owner?.find("[data-inline-locked]").exists()).toBe(false);
  expect(name?.find("[data-inline-locked]").exists()).toBe(false);
  expect(
    wrapper
      .find('tbody td[data-column-id="owner"]')
      .attributes("data-inline-read-only")
  ).toBe("");
  expect(
    wrapper
      .find('tbody td[data-column-id="name"]')
      .attributes("data-inline-read-only")
  ).toBeUndefined();
  expect(gridCell(wrapper, 0, "price")?.exists()).toBe(true);
  // The second row is locked by `canEdit`.
  expect(gridCell(wrapper, 1, "price")?.exists()).toBe(false);
});

it("moves between cells with the arrows and saves then moves with Tab", async () => {
  const update = vi.fn(async () => ({ success: true }));
  const wrapper = mountTable({ update });
  await settle();
  const first = gridCell(wrapper, 0, "name");
  (first?.element as HTMLElement).focus();
  await first?.trigger("keydown", { key: "ArrowDown" });
  expect(document.activeElement).toBe(gridCell(wrapper, 1, "name")?.element);
  await first?.trigger("keydown", { key: "ArrowRight" });
  expect(document.activeElement).toBe(gridCell(wrapper, 0, "price")?.element);
  await first?.trigger("keydown", { key: "Enter" });
  await settle();
  await panelInput().setValue("Alpha 2");
  await panelInput().trigger("keydown", { key: "Tab" });
  await settle();
  expect(update).toHaveBeenCalledWith(
    "1",
    { name: "Alpha 2" },
    expect.anything()
  );
  expect(document.activeElement).toBe(gridCell(wrapper, 0, "price")?.element);
});

it("previews a pasted column before saving it", async () => {
  const update = vi.fn(async () => ({ success: true }));
  const wrapper = mountTable({ update });
  await settle();
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { getData: () => "Alpha\nGamma\nDelta\n" },
  });
  gridCell(wrapper, 0, "name")?.element.dispatchEvent(event);
  await settle();
  expect(panel()?.textContent).toContain("1 value will change");
  expect(panel()?.textContent).toContain("1 ignored: no more rows below");
  expect(update).not.toHaveBeenCalled();
  await page()
    .findAll("[data-inline-panel] button")
    .find((button) => button.text() === "Apply")
    ?.trigger("click");
  await settle();
  expect(update).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledWith(
    "2",
    { name: "Gamma" },
    expect.anything()
  );
});

it("fills a value down from the keyboard after a preview", async () => {
  const update = vi.fn(async () => ({ success: true }));
  const wrapper = mountTable({ update });
  await settle();
  const first = gridCell(wrapper, 0, "name");
  (first?.element as HTMLElement).focus();
  await first?.trigger("keydown", { key: "ArrowDown", shiftKey: true });
  expect(
    gridCell(wrapper, 1, "name")?.attributes("data-inline-fill-target")
  ).toBe("");
  await first?.trigger("keydown", { key: "d", ctrlKey: true });
  await settle();
  expect(panel()?.textContent).toContain("1 value will change");
  await page()
    .findAll("[data-inline-panel] button")
    .find((button) => button.text() === "Cancel")
    ?.trigger("click");
  await settle();
  expect(panel()).toBeNull();
  expect(update).not.toHaveBeenCalled();
});
