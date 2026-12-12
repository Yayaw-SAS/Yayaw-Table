import {
  DOMWrapper,
  flushPromises,
  mount,
  type VueWrapper,
} from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import { h } from "vue";
import { toast } from "vue-sonner";
import {
  inlineTestPortals,
  openViewSave,
  openViewScreen,
} from "../../tests/menu-helpers";
import { defineTableConfig } from "../config";
import type { TableActions, TableView } from "../types";
import YayawDataTable from "./YayawDataTable.vue";

inlineTestPortals();

const wrappers: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of wrappers.splice(0)) {
    wrapper.unmount();
  }
  vi.useRealTimers();
  document.body.replaceChildren();
  window.history.replaceState({}, "", "/");
});
const data = [
  { id: "one", name: "Alpha", status: "Open", amount: 10 },
  { id: "two", name: "Beta", status: "Closed", amount: 20 },
  { id: "three", name: "Gamma", status: "Open", amount: 30 },
];
const config = defineTableConfig({
  id: "parity",
  translations: { namespace: "parity", keys: {} },
  columns: {
    definitions: [
      { id: "name", header: "Name", type: "text", inlineEdit: true },
      { id: "status", header: "Status", type: "text" },
      {
        id: "amount",
        header: "Amount",
        type: "number",
        defaultCalculation: "sum",
        cellRenderer: (value) => h("em", `Custom ${value}`),
      },
    ],
    mandatory: [],
    visible: ["name", "status", "amount"],
    order: ["name", "status", "amount"],
  },
  table: {
    displayModes: ["table", "kanban", "gallery"],
    defaultPageSize: 2,
    pageSizeOptions: [2, 10],
    gallery: { titleColumn: "name" },
    kanban: { groupBy: "status", titleColumn: "name", allowDragUpdate: true },
    enableCalculations: true,
    allowInlineEdit: true,
    inlineEdit: { enabled: true, debounceMs: 50 },
    showClearFilters: true,
  },
});
function create(
  input: {
    mode?: "table" | "gallery" | "kanban";
    actions?: TableActions;
    views?: TableView[];
    active?: string;
    config?: typeof config;
    data?: typeof data;
  } = {}
) {
  const resolvedConfig = input.config ?? config;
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
        ...resolvedConfig,
        table: {
          ...resolvedConfig.table,
          defaultDisplayMode: input.mode ?? "table",
        },
      }),
      tableType: "parity",
      data: (input.data ?? data).map((row) => ({ ...row })),
      getTableActions: () => input.actions,
      initialViews: input.views,
      initialActiveViewId: input.active,
      syncUrl: false,
    },
  });
  wrappers.push(wrapper);
  return wrapper;
}

const selectOption = async (
  wrapper: VueWrapper,
  label: string,
  option: string
) => {
  await wrapper
    .get(`[role="combobox"][aria-label="${label}"]`)
    .trigger("keydown", { key: "Enter" });
  await flushPromises();
  const item = new DOMWrapper(document.body)
    .findAll('[role="option"]')
    .find((element) => element.text() === option);
  if (!item) {
    throw new Error(`Missing option: ${option}`);
  }
  await item.trigger("keydown", { key: "Enter" });
  await flushPromises();
};

it.each([
  "gallery",
  "kanban",
] as const)("paginates local %s cards and uses custom property renderers", async (mode) => {
  const wrapper = create({ mode });
  await flushPromises();
  expect(wrapper.findAll("article")).toHaveLength(2);
  expect(wrapper.text()).not.toContain("Gamma");
  expect(wrapper.find("article em").text()).toContain("Custom");
  await wrapper.findAll(".yayaw-pagination button").at(-1)?.trigger("click");
  expect(wrapper.findAll("article")).toHaveLength(1);
  expect(wrapper.find("article").text()).toContain("Gamma");
});

it.each([
  "table",
  "gallery",
] as const)("hides %s pagination when all rows fit on one page", async (mode) => {
  const wrapper = create({ mode });
  await flushPromises();
  if (mode === "table") {
    await wrapper.get(".yayaw-pagination select").setValue("10");
  } else {
    await selectOption(wrapper, "Rows per page", "10");
  }
  expect(wrapper.find(".yayaw-pagination").exists()).toBe(false);
});

it("loads the next server card page using both list parameter contracts", async () => {
  const list = vi.fn(
    async (params: Parameters<NonNullable<TableActions["list"]>>[0]) => ({
      data: data.slice(
        (params.page - 1) * params.pageSize,
        params.page * params.pageSize
      ),
      meta: { totalCount: 3, pageCount: 2 },
    })
  );
  const wrapper = create({ mode: "gallery", actions: { list } });
  await flushPromises();
  await wrapper.findAll(".yayaw-pagination button").at(-1)?.trigger("click");
  await flushPromises();
  expect(list).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 2, limit: 2, pageSize: 2 })
  );
  expect(wrapper.findAll("article")).toHaveLength(1);
  expect(wrapper.find("article").text()).toContain("Gamma");
});

it("rolls a failed Kanban move back and shares the toolbar grouping", async () => {
  const wrapper = create({
    mode: "kanban",
    actions: {
      update: () => Promise.reject(new Error("Move rejected")),
    },
  });
  await flushPromises();
  await wrapper.get("article .yayaw-kanban-drag-handle").trigger("pointerdown");
  await wrapper.get("article").trigger("dragstart");
  const closed = wrapper
    .findAll(".yayaw-kanban-lane")
    .find((lane) => lane.text().includes("Closed"));
  await closed?.trigger("drop");
  await flushPromises();
  expect(toast.getHistory().at(-1)).toMatchObject({
    type: "error",
    title: "Move rejected",
  });
  expect(
    wrapper
      .findAll(".yayaw-kanban-lane")
      .find((lane) => lane.text().includes("Open"))
      ?.text()
  ).toContain("Alpha");
  await openViewScreen(wrapper, "Group");
  if (!wrapper.find('[role="combobox"][aria-label="Group 1"]').exists()) {
    await wrapper
      .findAll(".yayaw-options-content button")
      .find((button) => button.text() === "Group")
      ?.trigger("click");
  }
  await wrapper
    .get('[role="combobox"][aria-label="Group 1"]')
    .trigger("keydown", { key: "Enter" });
  await flushPromises();
  const nameOption = new DOMWrapper(document.body)
    .findAll('[role="option"]')
    .find((option) => option.text() === "Name");
  expect(nameOption).toBeDefined();
  await nameOption?.trigger("keydown", { key: "Enter" });
  await flushPromises();
  expect(
    wrapper
      .findAll(".yayaw-kanban-lane")
      .map((lane) => lane.find("header strong").text())
  ).toEqual(["Alpha", "Beta"]);
});

it("drags a Kanban card only from its handle by default", async () => {
  const update = vi.fn(async () => ({ success: true }));
  const wrapper = create({ mode: "kanban", actions: { update } });
  await flushPromises();
  const card = wrapper.get("article");
  const closed = wrapper
    .findAll(".yayaw-kanban-lane")
    .find((lane) => lane.text().includes("Closed"));
  expect(card.classes()).not.toContain("drag-from-card");
  await card.get("strong").trigger("pointerdown");
  expect(card.attributes("draggable")).toBe("false");
  // A drag from inside the card, e.g. of a link, does not move the record.
  await card.trigger("dragstart");
  await closed?.trigger("drop");
  expect(update).not.toHaveBeenCalled();
  await card.get(".yayaw-kanban-drag-handle").trigger("pointerdown");
  expect(card.attributes("draggable")).toBe("true");
  await card.trigger("dragstart");
  await closed?.trigger("drop");
  await flushPromises();
  expect(update).toHaveBeenCalledWith(
    "one",
    { status: "Closed" },
    expect.anything()
  );
});

it("drags a Kanban card from anywhere with dragFromCard", async () => {
  const wrapper = create({
    mode: "kanban",
    actions: { update: async () => ({ success: true }) },
    config: defineTableConfig({
      ...config,
      table: {
        ...config.table,
        kanban: { ...config.table.kanban, dragFromCard: true },
      },
    }),
  });
  await flushPromises();
  const card = wrapper.get("article");
  expect(card.attributes("draggable")).toBe("true");
  expect(card.classes()).toContain("drag-from-card");
  expect(card.find(".yayaw-kanban-drag-handle").exists()).toBe(false);
  await card.get("strong").trigger("pointerdown");
  expect(card.attributes("draggable")).toBe("true");
});

it("moves Kanban cards without a pointer", async () => {
  const update = vi.fn(async () => ({ success: true }));
  const wrapper = create({
    mode: "kanban",
    actions: { update },
  });
  await flushPromises();
  await wrapper
    .get('article[data-row-id="one"]')
    .trigger("keydown", { key: "ArrowRight", altKey: true, shiftKey: true });
  await flushPromises();
  expect(update).toHaveBeenCalledWith(
    "one",
    { status: "Closed" },
    { row: { id: "one", name: "Alpha", amount: 10, status: "Open" } }
  );
});

it.each([
  "kanban",
  "gallery",
] as const)("renders the configured empty state in %s mode", async (mode) => {
  const wrapper = create({
    mode,
    data: [],
    config: defineTableConfig({
      ...config,
      table: {
        ...config.table,
        emptyState: {
          description: "Create the first row",
          title: "Nothing here",
        },
      },
    }),
  });
  await flushPromises();
  expect(wrapper.get(".yayaw-card-empty").text()).toContain("Nothing here");
  expect(wrapper.get(".yayaw-card-empty").text()).toContain(
    "Create the first row"
  );
});

it("renders structured server aggregate labels", async () => {
  const wrapper = create({
    actions: {
      list: async () => ({ data, meta: { totalCount: 3, pageCount: 1 } }),
      aggregate: async () => ({
        results: { amount: { raw: 60, label: "60 euros" } },
      }),
    },
  });
  await flushPromises();
  expect(wrapper.text()).toContain("60 euros");
  expect(wrapper.text()).not.toContain("[object Object]");
});

it("honors default and system views, and reports failed saves without closing the form", async () => {
  const wrapper = create({
    views: [
      {
        id: "system",
        tableId: "parity",
        name: "Only Beta",
        isDefault: true,
        isSystem: true,
        config: { globalSearch: "Beta" },
      },
    ],
    actions: {
      views: {
        list: async () => [],
        create: () => Promise.reject(new Error("View rejected")),
      },
    },
  });
  await flushPromises();
  expect(wrapper.get('input[type="search"]').element).toHaveProperty(
    "value",
    "Beta"
  );
  expect(wrapper.find('button[title="Delete view"]').exists()).toBe(false);
  await openViewSave(wrapper);
  await flushPromises();
  const dialog = new DOMWrapper(document.body);
  await dialog.get('input[placeholder="Enter a view name"]').setValue("Mine");
  await dialog.get(".yayaw-view-form").trigger("submit");
  await flushPromises();
  expect(dialog.get('.yayaw-view-form [role="alert"]').text()).toContain(
    "View rejected"
  );
  expect(dialog.find(".yayaw-view-form").exists()).toBe(true);
  expect(
    dialog.get('.yayaw-view-form button[type="submit"]').attributes("disabled")
  ).toBeUndefined();
});

it("autosaves inline drafts after the configured delay and cancels on Escape", async () => {
  vi.useFakeTimers();
  const update = vi.fn(async () => ({ success: true }));
  const wrapper = create({ actions: { update } });
  await flushPromises();
  const cell = wrapper
    .findAll("tbody .yayaw-cell")
    .find((item) => item.text() === "Alpha");
  if (!cell) {
    throw new Error("Missing editable cell");
  }
  await cell.trigger("click");
  // The editor opens in a panel teleported to the page.
  const input = () =>
    new DOMWrapper(document.body).get("[data-inline-panel] input");
  await input().setValue("Changed");
  await vi.advanceTimersByTimeAsync(49);
  expect(update).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  await flushPromises();
  expect(update).toHaveBeenCalledWith(
    "one",
    { name: "Changed" },
    { row: { id: "one", name: "Alpha", amount: 10, status: "Open" } }
  );
  await input().setValue("Discarded");
  await input().trigger("keydown", { key: "Escape" });
  await vi.advanceTimersByTimeAsync(100);
  expect(update).toHaveBeenCalledTimes(1);
});
