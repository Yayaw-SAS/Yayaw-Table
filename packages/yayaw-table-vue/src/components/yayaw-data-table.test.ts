import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import {
  type AssetRequest,
  assetColumns,
  assetTableOptions,
  assetVisibleColumns,
  createAssetActions,
} from "../../../../examples/assets";
import {
  chooseDisplayMode,
  inlineTestPortals,
  openViewMenu,
  openViewSave,
} from "../../tests/menu-helpers";
import { defineTableConfig } from "../config";
import type { TableActions, TableRecord } from "../types";
import FieldSelect from "./forms/FieldSelect.vue";
import YayawDataTable from "./YayawDataTable.vue";

inlineTestPortals();

const data: TableRecord[] = [
  { id: "1", name: "Alpha", status: "Open", amount: 10, active: true },
  { id: "2", name: "Beta", status: "Closed", amount: 20, active: false },
  { id: "3", name: "Gamma", status: "Open", amount: 30, active: true },
];
const config = defineTableConfig({
  id: "test",
  columns: {
    definitions: [
      { id: "name", header: "Name", type: "text", inlineEdit: true },
      {
        id: "status",
        header: "Status",
        type: "select",
        options: ["Open", "Closed"].map((value) => ({ label: value, value })),
      },
      {
        id: "amount",
        header: "Amount",
        type: "number",
        defaultCalculation: "sum",
      },
      { id: "active", header: "Active", type: "boolean" },
    ],
    mandatory: ["name"],
    order: ["select", "name", "status", "amount", "active", "actions"],
    visible: ["name", "status", "amount", "active"],
  },
  table: {
    displayModes: ["table", "kanban", "gallery"],
    kanban: { groupBy: "status", titleColumn: "name" },
    gallery: { titleColumn: "name" },
    enableCalculations: true,
    enableColumnDragDropByDefault: true,
    enableColumnResizing: true,
  },
  translations: { namespace: "test", keys: { title: "Test rows" } },
});

enableAutoUnmount((unmount) =>
  afterEach(() => {
    unmount();
    document.body.replaceChildren();
  })
);
/** Lets requests, renders and the table's URL write finish. */
const settle = async (frames = 6) => {
  for (let frame = 0; frame < frames; frame += 1) {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

describe("YayawDataTable", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    window.localStorage.clear();
  });

  it("renders columns, values and calculations", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    expect(wrapper.text()).toContain("Test rows");
    expect(wrapper.text()).toContain("Alpha");
    expect(wrapper.text()).toContain("Sum");
    expect(wrapper.text()).toContain("60");
  });

  it("end-aligns number columns in the header, cells and footer", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    const headers = wrapper.findAll("thead th");
    const amountHeader = headers.find((th) => th.text().includes("Amount"));
    const nameHeader = headers.find((th) => th.text().includes("Name"));
    expect(amountHeader?.attributes("data-align")).toBe("end");
    expect(nameHeader?.attributes("data-align")).toBeUndefined();
    expect(
      wrapper.find('tbody td[data-column-id="amount"]').attributes("data-align")
    ).toBe("end");
    expect(
      wrapper.find('tbody td[data-column-id="name"]').attributes("data-align")
    ).toBeUndefined();
    expect(wrapper.findAll('tfoot td[data-align="end"]')).toHaveLength(1);
  });

  it("resizes columns from the keyboard", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    const handle = wrapper.get('[data-column-resize-handle="name"]');
    const initialSize = Number(handle.attributes("aria-valuenow"));
    await handle.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(Number(handle.attributes("aria-valuenow"))).toBe(initialSize + 10);
  });

  it("keeps automatic widths until a column is resized", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    const header = () =>
      wrapper.get('[data-column-resize-handle="status"]').element.closest("th");
    expect(header()?.style.minWidth).toBe("");
    expect(wrapper.get("table.yayaw-data-grid").attributes("style")).toBe(
      undefined
    );
    await wrapper
      .get('[data-column-resize-handle="status"]')
      .trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(header()?.style.minWidth).toBe("160px");
    expect(
      wrapper.get('[data-column-resize-handle="name"]').element.closest("th")
        ?.style.minWidth
    ).toBe("");
  });

  it("does not sort a column when a resize is released on its header", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    const handle = wrapper.get('[data-column-resize-handle="status"]');
    const header = handle.element.closest("th");
    await handle.trigger("mousedown", { clientX: 100 });
    document.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 80 })
    );
    header?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    expect(header?.getAttribute("aria-sort")).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 0));
    header?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    expect(header?.getAttribute("aria-sort")).toBe("ascending");
  });

  it("does not start a column drag while a resize handle is pulled", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    const handle = wrapper.get('[data-column-resize-handle="status"]');
    const header = handle.element.closest("th");
    const dragFromHeader = () => {
      const event = new Event("dragstart", { bubbles: true, cancelable: true });
      header?.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(dragFromHeader()).toBe(false);
    await handle.trigger("mousedown", { clientX: 100 });
    expect(dragFromHeader()).toBe(true);
    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 100 }));
    await nextTick();
    expect(dragFromHeader()).toBe(false);
  });

  it("offers Reset width in the column menu only after a resize", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
      // jsdom has no layout; exercise real menu semantics without Floating UI measurement.
      global: {
        stubs: {
          PopperArrow: true,
          PopperContent: { template: "<div><slot /></div>" },
        },
      },
    });
    await flushPromises();
    const menuItem = (label: string) =>
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
        (element) => element.textContent?.trim() === label
      );
    const openNameMenu = async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await wrapper
        .get('[aria-label="Column options: Name"]')
        .trigger("keydown", { key: "Enter" });
      await flushPromises();
    };
    const handle = wrapper.get('[data-column-resize-handle="name"]');
    const initialSize = Number(handle.attributes("aria-valuenow"));

    await openNameMenu();
    expect(menuItem("Hide column")).toBeUndefined();
    expect(menuItem("Ascending")).toBeDefined();
    expect(menuItem("Reset width")).toBeUndefined();
    menuItem("Ascending")?.click();
    await flushPromises();

    await handle.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(Number(handle.attributes("aria-valuenow"))).toBe(initialSize + 10);

    await openNameMenu();
    const reset = menuItem("Reset width");
    expect(reset).toBeDefined();
    reset?.click();
    await flushPromises();
    expect(Number(handle.attributes("aria-valuenow"))).toBe(initialSize);
  });

  it("filters static rows using global search", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
    });
    await wrapper.get('input[type="search"]').setValue("Beta");
    await nextTick();
    expect(wrapper.text()).toContain("Beta");
    expect(wrapper.text()).not.toContain("Alpha");
  });

  it("switches between table, kanban and gallery", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      global: {
        stubs: {
          PopperArrow: true,
          PopperContent: { template: "<div><slot /></div>" },
        },
      },
    });
    // The view settings offer display modes as layout tiles.
    await chooseDisplayMode(wrapper, "Kanban");
    expect(wrapper.find(".yayaw-kanban").exists()).toBe(true);
    await chooseDisplayMode(wrapper, "Gallery");
    expect(wrapper.find(".yayaw-gallery").exists()).toBe(true);
  });

  it("selects rows and exposes bulk actions", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
    });
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    await checkboxes[0]?.setValue(true);
    expect(wrapper.find(".yayaw-bulk-bar").exists()).toBe(true);
    expect(wrapper.find(".yayaw-bulk-bar").text()).toContain("1 selected");
  });

  it("supports controlled selection that can survive query changes", async () => {
    const persistentConfig = defineTableConfig({
      ...config,
      table: { ...config.table, preserveSelectionOnQuery: true },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: persistentConfig,
        data,
        rowSelection: { "1": true },
        syncUrl: false,
      },
    });
    expect(
      (
        wrapper.findAll('tbody input[type="checkbox"]')[0]?.element as
          | HTMLInputElement
          | undefined
      )?.checked
    ).toBe(true);

    await wrapper.get('input[type="search"]').setValue("Beta");
    await wrapper.get('input[type="search"]').setValue("");
    expect(
      (
        wrapper.findAll('tbody input[type="checkbox"]')[0]?.element as
          | HTMLInputElement
          | undefined
      )?.checked
    ).toBe(true);

    await wrapper.setProps({ rowSelection: { "2": true } });
    await nextTick();
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    expect(
      (checkboxes[0]?.element as HTMLInputElement | undefined)?.checked
    ).toBe(false);
    expect(
      (checkboxes[1]?.element as HTMLInputElement | undefined)?.checked
    ).toBe(true);
  });

  it("provides the full Options system", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await openViewMenu(wrapper);
    const menu = wrapper.get(".yayaw-toolbar-menu");
    expect(menu.text()).toContain("Properties");
    expect(menu.text()).toContain("Filter");
    expect(menu.text()).toContain("Sort");
    expect(menu.text()).toContain("Group");
    expect(menu.text()).toContain("Edit calculations");

    await menu
      .findAll(".yayaw-options-item")
      .find((button) => button.text().includes("Properties"))
      ?.trigger("click");
    const propertyInputs = wrapper.findAll(
      '.yayaw-options-content input[type="checkbox"]'
    );
    expect(propertyInputs).toHaveLength(5);
    expect(propertyInputs[0]?.attributes("disabled")).toBeDefined();
  });

  it("lets users persistently disable column drag and drop", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();

    expect(wrapper.findAll("th")[1]?.attributes("draggable")).toBe("true");
    await openViewMenu(wrapper);
    await wrapper
      .findAll(".yayaw-options-item")
      .find((button) => button.text().includes("Properties"))
      ?.trigger("click");
    const dragPreference = wrapper
      .findAll(".yayaw-options-check")
      .find((label) => label.text().includes("Drag to reorder"));
    expect(dragPreference).toBeDefined();
    await dragPreference?.get('input[type="checkbox"]').setValue(false);

    expect(wrapper.findAll("th")[1]?.attributes("draggable")).toBe("false");
    expect(localStorage.getItem("test-column-drag-enabled")).toBe("false");

    wrapper.unmount();
    const remounted = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    expect(remounted.findAll("th")[1]?.attributes("draggable")).toBe("false");
  });

  it("reorders enabled columns with the keyboard drag handle", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();
    const nameHandle = wrapper.get(
      'button[aria-label="Drag to reorder: Name"]'
    );
    await nameHandle.trigger("keydown", { key: " " });
    expect(nameHandle.attributes("aria-pressed")).toBe("true");
    await nameHandle.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    const headers = wrapper
      .findAll("thead th")
      .map((header) => header.text())
      .filter(Boolean);
    expect(headers.indexOf("Status")).toBeLessThan(headers.indexOf("Name"));
    await nameHandle.trigger("keydown", { key: "Escape" });
    expect(nameHandle.attributes("aria-pressed")).toBe("false");
  });

  it("removes column drag controls and behavior behind the feature gate", async () => {
    localStorage.setItem("test-column-drag-enabled", "true");
    const gatedConfig = defineTableConfig({
      ...config,
      table: { ...config.table, enableColumnDnd: false },
    });
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config: gatedConfig, data, syncUrl: false },
      attachTo: document.body,
    });
    await flushPromises();

    expect(
      wrapper
        .findAll("th")
        .every((header) => header.attributes("draggable") === "false")
    ).toBe(true);
    await openViewMenu(wrapper);
    await wrapper
      .findAll(".yayaw-options-item")
      .find((button) => button.text().includes("Properties"))
      ?.trigger("click");
    expect(wrapper.get(".yayaw-options-content").text()).not.toContain(
      "Drag to reorder"
    );
    expect(localStorage.getItem("test-column-drag-enabled")).toBe("false");
  });

  it("uses icon actions and resolves function-based toolbar permissions", () => {
    const iconConfig = defineTableConfig({
      ...config,
      table: { ...config.table, actionsAsIcons: true },
    });
    const handler = vi.fn();
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: iconConfig,
        data,
        getTableActions: () => ({
          create: async () => ({ success: true }),
        }),
        syncUrl: false,
        toolbarActions: [
          { id: "refresh", label: "Refresh", variant: "ghost", handler },
          {
            id: "locked",
            label: "Locked",
            disabled: () => true,
            handler,
          },
          {
            id: "hidden",
            label: "Hidden in icon mode",
            showInIconMode: false,
            handler,
          },
        ],
      },
    });
    expect(wrapper.get('[role="tab"][aria-selected="true"]').text()).toContain(
      "Default view"
    );
    expect(wrapper.get('[aria-label="Add item"]').text()).toBe("");
    expect(wrapper.get('[aria-label="Refresh"]').text()).toBe("R");
    expect(wrapper.get('[aria-label="Refresh"]').classes()).toContain(
      "yayaw-button-ghost"
    );
    expect(
      wrapper.get('[aria-label="Locked"]').attributes("disabled")
    ).toBeDefined();
    expect(wrapper.find('[aria-label="Hidden in icon mode"]').exists()).toBe(
      false
    );
  });

  it("matches React toolbar callbacks, context, placement, and calculation gates", async () => {
    const toolbarContext = vi.fn();
    const onClick = vi.fn();
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: defineTableConfig({
          ...config,
          table: { ...config.table, enableCalculations: false },
        }),
        data,
        getTableActions: () => ({
          create: async () => ({ success: true }),
          list: async () => ({ data, meta: { totalCount: data.length } }),
        }),
        syncUrl: false,
        toolbarActions: (context) => {
          toolbarContext(context);
          return [
            { id: "run", label: "Run", onClick },
            {
              id: "calculation",
              label: "Calculation",
              onClick,
              requiresFooterCalculations: true,
            },
          ];
        },
        toolbarActionsPlacement: "after-export",
      },
    });

    expect(
      wrapper
        .findAll("button")
        .some((button) => button.text() === "Calculation")
    ).toBe(false);
    const labels = wrapper
      .findAll(".yayaw-toolbar button")
      .map((button) => button.attributes("aria-label") ?? button.text());
    expect(labels.indexOf("Run")).toBeLessThan(labels.indexOf("Add item"));
    expect(labels.at(-1)).toBe("Add item");
    expect(labels.indexOf("Export")).toBeLessThan(labels.indexOf("Run"));
    const runButton = wrapper
      .findAll("button")
      .find((button) => button.text() === "Run");
    expect(runButton).toBeDefined();
    await runButton?.trigger("click");
    expect(onClick).toHaveBeenCalledOnce();
    expect(toolbarContext).toHaveBeenCalledWith(
      expect.objectContaining({
        actionsAsIcons: false,
        hasListAction: true,
        isCreateEnabled: true,
        isExportEnabled: true,
        isFooterCalculationsEnabled: false,
        selectedCount: 0,
        selectedOriginalRows: [],
        selectedRowIds: [],
        tableId: "test",
        tableType: "test",
      })
    );
  });

  it("renders one row menu and applies row-level permissions", async () => {
    const rowConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        canDeleteRow: (row) => row.id !== "1",
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: rowConfig,
        data,
        getTableActions: () => ({
          update: async () => ({ success: true }),
          duplicate: async () => ({ success: true }),
          delete: async () => ({ success: true }),
        }),
        syncUrl: false,
      },
      attachTo: document.body,
      global: {
        stubs: {
          PopperArrow: true,
          PopperContent: { template: "<div><slot /></div>" },
        },
      },
    });
    const triggers = wrapper.findAll('[aria-label="Open actions menu"]');
    expect(triggers).toHaveLength(3);
    await triggers[0]?.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(
      document.body.querySelector(".yayaw-row-actions-menu")?.textContent
    ).toContain("Edit");
    expect(
      document.body.querySelector(".yayaw-row-actions-menu")?.textContent
    ).toContain("Duplicate");
    const deleteAction = document.body.querySelector<HTMLButtonElement>(
      ".yayaw-row-action-danger"
    );
    expect(deleteAction?.textContent).toContain("Delete");
    expect(deleteAction?.disabled).toBe(true);
  });

  it("enforces global action permissions and avoids an empty action column", async () => {
    const restrictedConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        actionsAsIcons: true,
        allowCreate: false,
        allowEdit: false,
        allowDuplicate: false,
        allowDelete: false,
        allowBulkEdit: false,
        allowBulkDelete: false,
        export: false,
        bulkExport: false,
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: restrictedConfig,
        data,
        // The built-in record view is unrelated to these permission gates and
        // would otherwise keep an "Infos" entry (and the trigger) in the menu.
        details: false,
        getTableActions: () => ({
          create: async () => ({ success: true }),
          update: async () => ({ success: true }),
          duplicate: async () => ({ success: true }),
          delete: async () => ({ success: true }),
          bulkDelete: async () => ({ success: true }),
          bulkUpdate: async () => ({ success: true }),
        }),
        syncUrl: false,
      },
    });
    expect(wrapper.find('[aria-label="Add item"]').exists()).toBe(false);
    expect(wrapper.find('[aria-label="Export"]').exists()).toBe(false);
    expect(wrapper.find('[aria-label="Open actions menu"]').exists()).toBe(
      false
    );
    expect(wrapper.find('th[aria-label="Actions"]').exists()).toBe(false);
    await wrapper.get('tbody input[type="checkbox"]').setValue(true);
    const bulkMenu = wrapper.get(".yayaw-bulk-menu-wrapper");
    expect(bulkMenu.find('[aria-label="Bulk edit"]').exists()).toBe(false);
    expect(bulkMenu.find('[aria-label="Delete"]').exists()).toBe(false);
    expect(bulkMenu.find('[aria-label="Export"]').exists()).toBe(false);
  });

  it("renders a floating bulk menu and resolves custom bulk permissions", async () => {
    const handler = vi.fn();
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config,
        data,
        syncUrl: false,
        customBulkActions: [
          {
            id: "archive",
            label: "Archive",
            disabled: ({ count }: { count: number }) => count < 2,
            handler,
          },
        ],
      },
    });
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    await checkboxes[0]?.setValue(true);
    expect(wrapper.find(".yayaw-bulk-menu-wrapper").exists()).toBe(true);
    expect(
      wrapper.get('[aria-label="Archive"]').attributes("disabled")
    ).toBeDefined();
    await checkboxes[1]?.setValue(true);
    expect(
      wrapper.get('[aria-label="Archive"]').attributes("disabled")
    ).toBeUndefined();
  });

  it("disables every structural table feature behind its flag", async () => {
    const rows = Array.from({ length: 12 }, (_, index) => ({
      id: String(index + 1),
      name: `Row ${index + 1}`,
      status: "Open",
      amount: index,
      active: true,
    }));
    const structuralConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        defaultPageSize: 2,
        density: "small",
        emptyState: { show: false },
        enableCalculations: false,
        enableColumnDragDropByDefault: false,
        enableColumnPinning: false,
        enableGrouping: false,
        enablePagination: false,
        enableRowSelection: false,
        enableSorting: false,
        showToolbar: false,
        showToolbarHeader: false,
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: structuralConfig,
        data: rows,
        syncUrl: false,
      },
    });
    await flushPromises();
    expect(wrapper.get(".yayaw-table").attributes("data-density")).toBe(
      "small"
    );
    expect(wrapper.find(".yayaw-header").exists()).toBe(false);
    expect(wrapper.find(".yayaw-toolbar").exists()).toBe(false);
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
    expect(wrapper.find(".yayaw-pagination").exists()).toBe(false);
    expect(wrapper.find("tfoot").exists()).toBe(false);
    expect(wrapper.find("th.sortable").exists()).toBe(false);
    expect(wrapper.find(".yayaw-pin").exists()).toBe(false);
    expect(wrapper.findAll("tbody tr")).toHaveLength(12);
  });

  it("removes disabled features from Options and honors emptyState.show", async () => {
    const featureConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        emptyState: { show: false },
        enableCalculations: false,
        enableColumnFilters: false,
        enableGrouping: false,
        enableSorting: false,
        enableViews: false,
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: featureConfig,
        data: [],
        syncUrl: false,
      },
    });
    expect(wrapper.find('[aria-label="Views"]').exists()).toBe(false);
    expect(wrapper.find(".yayaw-empty").exists()).toBe(false);
    await openViewMenu(wrapper);
    // Only the display mode row and Properties stay in the settings once these
    // features are off; Export and Share live in the separate Data menu.
    const menuItems = wrapper
      .findAll(".yayaw-options-list .yayaw-options-item")
      .map((item) => item.text());
    expect(menuItems).toHaveLength(2);
    expect(menuItems[0]).toContain("Display mode");
    expect(menuItems[1]).toContain("Properties");
    await wrapper.get(".yayaw-data-trigger").trigger("click");
    await flushPromises();
    const dataItems = wrapper
      .findAll('[data-menu-section="data"] .yayaw-options-item')
      .map((item) => item.text());
    expect(dataItems).toEqual(["Export", "Share"]);
  });

  it("enforces canEditRow for row clicks, inline edit, and Kanban drag", async () => {
    const editConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        allowEdit: true,
        allowInlineEdit: true,
        canEditRow: () => false,
        defaultDisplayMode: "table",
        enableRowClickEdit: true,
        inlineEdit: { enabled: true },
        kanban: { ...config.table.kanban, allowDragUpdate: true },
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: editConfig,
        data,
        getFormConfig: () => ({
          id: "test",
          fields: [{ name: "name", label: "Name", type: "text" }],
        }),
        getTableActions: () => ({
          update: async () => ({ success: true }),
        }),
        syncUrl: false,
      },
    });
    await wrapper.get("tbody .yayaw-cell").trigger("click");
    expect(wrapper.find(".yayaw-inline-editor").exists()).toBe(false);
    await wrapper.get("tbody tr").trigger("click");
    expect(wrapper.find(".yayaw-dialog-backdrop").exists()).toBe(false);
    // The view settings offer display modes as layout tiles.
    await chooseDisplayMode(wrapper, "Kanban");
    expect(wrapper.get(".yayaw-kanban-card").attributes("draggable")).toBe(
      "false"
    );
  });

  it("honors rowClickMode none and single-row selection", async () => {
    const interactionConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        enableMultiRowSelection: false,
        rowClickMode: "none",
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: interactionConfig,
        data,
        syncUrl: false,
      },
    });
    expect(wrapper.find('thead input[type="checkbox"]').exists()).toBe(false);
    await wrapper.get("tbody tr").trigger("click");
    expect(wrapper.emitted("rowActivate")).toBeUndefined();
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    await checkboxes[0]?.setValue(true);
    await checkboxes[1]?.setValue(true);
    expect(wrapper.get(".yayaw-bulk-count").text()).toContain("1 selected");
  });

  it("separates view save and sharing permissions", async () => {
    const privateViewsConfig = defineTableConfig({
      ...config,
      table: {
        ...config.table,
        allowViewSave: true,
        allowViewSharing: false,
        enableViews: true,
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: privateViewsConfig,
        data,
        syncUrl: false,
      },
    });
    await flushPromises();
    await openViewSave(wrapper);
    await flushPromises();
    const dialog = new DOMWrapper(document.body);
    expect(dialog.find(".yayaw-view-form").exists()).toBe(true);
    expect(dialog.get(".yayaw-view-form").text()).not.toContain(
      "Share with team"
    );
    wrapper.unmount();
  });

  it("loads data through the server action contract", async () => {
    const list = vi.fn(async () => ({
      data: data.slice(1, 2),
      meta: { totalCount: 100, pageCount: 10 },
    }));
    const actions: TableActions = { list };
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config,
        getTableActions: () => actions,
        syncUrl: false,
      },
    });
    await flushPromises();
    expect(list).toHaveBeenCalled();
    expect(wrapper.text()).toContain("Beta");
    expect(wrapper.text()).toContain("100 rows");
  });

  it("uses the aggregate action for calculations across server pages", async () => {
    const list = vi.fn(async () => ({
      data: data.slice(0, 1),
      meta: { totalCount: 300, pageCount: 30 },
    }));
    const aggregate = vi.fn(async () => ({ results: { amount: 12_345 } }));
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config,
        getTableActions: () => ({ list, aggregate }),
        syncUrl: false,
      },
    });
    await flushPromises();
    expect(aggregate).toHaveBeenCalledWith(
      expect.objectContaining({ calculations: { amount: "sum" } })
    );
    expect(wrapper.text()).toContain("12,345");
  });

  it("skips the calculation list fallback when too many rows match", async () => {
    const pages: unknown[] = [];
    const list = vi.fn((params: { page?: number }) => {
      pages.push(params.page);
      return Promise.resolve({
        data: data.slice(0, 1),
        meta: { totalCount: 600_000, pageCount: 60_000 },
      });
    });
    const aggregate = vi.fn(() => Promise.reject(new Error("Out of memory")));
    mount(YayawDataTable, {
      props: {
        tableType: "test",
        config,
        getTableActions: () => ({ list, aggregate }),
        syncUrl: false,
      },
    });
    await flushPromises();
    expect(aggregate).toHaveBeenCalled();
    expect(new Set(pages)).toEqual(new Set([1]));
  });

  it.each([
    false,
    true,
  ])("Ctrl+A selects only the displayed page without list requests (server: %s)", async (server) => {
    const list = vi.fn(async () => ({
      data: data.slice(1, 2),
      meta: { totalCount: 3, pageCount: 3 },
    }));
    const wrapper = mount(YayawDataTable, {
      attachTo: document.body,
      props: {
        tableType: "test",
        config: defineTableConfig({
          ...config,
          table: {
            ...config.table,
            defaultPageSize: 1,
            pageSizeOptions: [1, 3],
          },
        }),
        ...(server ? { getTableActions: () => ({ list }) } : { data }),
        syncUrl: false,
      },
    });
    await flushPromises();
    if (!server) {
      const next = wrapper
        .findAll("button")
        .find((button) => button.text() === "Next");
      if (!next) {
        throw new Error("Missing next-page button");
      }
      await next.trigger("click");
      await flushPromises();
    }
    Object.defineProperty(wrapper.element, "getClientRects", {
      value: () => [{}],
    });
    const before = list.mock.calls.length;
    wrapper.element.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "a",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      })
    );
    await flushPromises();
    expect(list.mock.calls.length).toBe(before);
    expect(wrapper.emitted("rowSelectionChange")?.at(-1)).toEqual([
      { "2": true },
    ]);
  });

  it("keeps positional row identities when selecting a later local page", async () => {
    const wrapper = mount(YayawDataTable, {
      attachTo: document.body,
      props: {
        tableType: "test",
        syncUrl: false,
        data: [{ name: "Alpha" }, { name: "Beta" }],
        config: defineTableConfig({
          ...config,
          table: {
            ...config.table,
            defaultPageSize: 1,
            pageSizeOptions: [1, 2],
          },
        }),
      },
    });
    await flushPromises();
    const next = wrapper
      .findAll("button")
      .find((button) => button.text() === "Next");
    if (!next) {
      throw new Error("Missing next-page button");
    }
    await next.trigger("click");
    await flushPromises();
    Object.defineProperty(wrapper.element, "getClientRects", {
      value: () => [{}],
    });
    wrapper.element.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "a",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      })
    );
    await flushPromises();
    expect(wrapper.emitted("rowSelectionChange")?.at(-1)).toEqual([
      { "1": true },
    ]);
  });

  it("selects every matching server row across pages", async () => {
    const serverConfig = defineTableConfig({
      ...config,
      table: { ...config.table, defaultPageSize: 1, pageSizeOptions: [1, 3] },
    });
    const list = vi.fn(
      async ({ page, pageSize }: { page: number; pageSize: number }) => ({
        data: pageSize === 1 ? data.slice(page - 1, page) : data,
        meta: { totalCount: 3, pageCount: pageSize === 1 ? 3 : 1 },
      })
    );
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "test",
        config: serverConfig,
        getTableActions: () => ({ list }),
        syncUrl: false,
      },
    });
    await flushPromises();
    await wrapper.get('tbody input[type="checkbox"]').setValue(true);
    await wrapper
      .get('.yayaw-bulk-bar button[aria-label^="Select all"]')
      .trigger("click");
    await flushPromises();
    expect(wrapper.find(".yayaw-bulk-bar").text()).toContain("3 selected");
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 3, pageSize: 1 })
    );
  });

  it("renders catalogue defaults and changes dynamic field input types", async () => {
    const getFormConfig = vi.fn(() => ({
      id: "test",
      defaultValues: { kind: "string", value: "hello" },
      fields: [
        {
          name: "kind",
          label: "Kind",
          type: "select" as const,
          options: ["string", "number"].map((value) => ({
            label: value,
            value,
          })),
        },
        {
          name: "value",
          label: "Value",
          type: "dynamic-value" as const,
          dependsOn: { field: "kind", transform: String },
        },
      ],
    }));
    const wrapper = mount(YayawDataTable, {
      global: { stubs: { DialogPortal: { template: "<div><slot /></div>" } } },
      attachTo: document.body,
      props: {
        tableType: "test",
        config,
        data,
        getFormConfig,
        getTableActions: () => ({ create: async () => ({ success: true }) }),
        syncUrl: false,
      },
    });
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Add item")
      ?.trigger("click");
    await flushPromises();
    expect(
      wrapper.get('[data-field-name="value"] input').attributes("type")
    ).toBe("text");
    expect(
      (
        wrapper.get('[data-field-name="value"] input')
          .element as HTMLInputElement
      ).value
    ).toBe("hello");
    const kind = wrapper
      .findAllComponents(FieldSelect)
      .find(
        (select) =>
          select.props("id") ===
          wrapper
            .get('[data-field-name="kind"] [data-slot="select-trigger"]')
            .attributes("id")
      );
    kind?.vm.$emit("update:modelValue", "number");
    await nextTick();
    // A number is typed in the table's format (field kit), not a native
    // number input.
    expect(
      wrapper
        .get('[data-field-name="value"] input')
        .attributes("data-field-kind")
    ).toBe("number");
    expect(getFormConfig).toHaveBeenCalledWith(
      "test",
      expect.objectContaining({ tableId: "test", tableType: "test" })
    );
    wrapper.unmount();
  });

  it("syncs meaningful state to compatible URL keys", async () => {
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "test", config, data, syncUrl: true },
    });
    await wrapper.get('input[type="search"]').setValue("Alpha");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(window.location.search).toContain("test-q=Alpha");
  });

  it("keeps its rows and File tree when back or forward keeps the query, as React does", async () => {
    const requests: AssetRequest[] = [];
    const actions = createAssetActions({
      log: (request) => requests.push(request),
    }) as unknown as TableActions;
    const assets = defineTableConfig({
      id: "assets",
      columns: {
        definitions: assetColumns,
        order: assetColumns.map((column) => column.id),
        visible: assetVisibleColumns,
        mandatory: ["name"],
      },
      table: assetTableOptions,
      translations: { namespace: "assets", keys: { title: "Assets" } },
    });
    const wrapper = mount(YayawDataTable, {
      props: {
        tableType: "assets",
        config: assets,
        getTableActions: () => actions,
      },
      attachTo: document.body,
    });
    await settle();
    expect(wrapper.find('[role="row"][aria-label="Photos"]').exists()).toBe(
      true
    );
    const url = new URL(window.location.href);
    const popTo = async (): Promise<void> => {
      window.history.replaceState({}, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
      await settle();
    };
    requests.length = 0;

    // Back or forward to the same state, then to another column order.
    await popTo();
    url.searchParams.set(
      "assets-order",
      JSON.stringify(["name", "tags", "kind"])
    );
    await popTo();
    expect(requests).toEqual([]);
    expect(
      JSON.parse(
        new URL(window.location.href).searchParams.get("assets-order") ?? "[]"
      ).slice(0, 4)
    ).toEqual(["name", "tags", "kind", "size"]);

    // A search is a new query: the File tree asks for its matches.
    url.searchParams.set("assets-q", "banner");
    await popTo();
    expect(requests).toContainEqual({
      scope: "tree-matches",
      parentId: undefined,
    });
  });
});
