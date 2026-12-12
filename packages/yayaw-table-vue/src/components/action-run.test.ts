import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineTableConfig } from "../config";
import type {
  BulkAction,
  BulkActionContext,
  RowActionItem,
  TableRecord,
  YayawTableProps,
} from "../types";
import YayawDataTable from "./YayawDataTable.vue";

const rows: TableRecord[] = [
  { id: "1", name: "Alpha", email: "a@example.test" },
  { id: "2", name: "Beta" },
  { id: "3", name: "Gamma", email: "g@example.test" },
];
const config = defineTableConfig({
  id: "action-run",
  columns: {
    definitions: [{ id: "name", header: "Name", type: "text" }],
    mandatory: [],
    order: ["select", "name"],
    visible: ["name"],
  },
  translations: { namespace: "run", keys: {} },
});
const mountTable = (
  props: Partial<YayawTableProps> & { rowActions?: RowActionItem[] } = {}
) =>
  mount(YayawDataTable, {
    props: {
      tableType: "run",
      config,
      data: rows,
      syncUrl: false,
      details: false,
      ...props,
    },
    attachTo: document.body,
    global: {
      stubs: {
        PopperArrow: true,
        PopperContent: { template: "<div><slot /></div>" },
      },
    },
  });
type Wrapper = ReturnType<typeof mountTable>;
const body = () => new DOMWrapper(document.body);
const dialog = () => body().find("[data-action-dialog]");
const selectRows = async (wrapper: Wrapper, count: number) => {
  await flushPromises();
  for (const checkbox of wrapper
    .findAll('tbody input[type="checkbox"]')
    .slice(0, count)) {
    await checkbox.setValue(true);
  }
};

enableAutoUnmount((unmount) =>
  afterEach(() => {
    unmount();
    document.body.replaceChildren();
  })
);
beforeEach(() => window.history.replaceState({}, "", "/"));

it("shows each bulk action's label and selects the rows matching the filter", async () => {
  const table = {
    ...config,
    table: { ...config.table, enableMultiRowSelection: true },
  };
  const plain = mountTable({ config: table, data: rows });
  await selectRows(plain, 1);
  const selectAll = plain.get('.yayaw-bulk-bar [aria-label="Select all 3"]');
  expect(selectAll.get("[data-bulk-action-label]").text()).toBe("Select all 3");
  plain.unmount();
  document.body.replaceChildren();
  // A search narrows the rows: the action names the filter.
  window.history.replaceState({}, "", "/?action-run-q=a");
  const filtered = mountTable({ config: table, syncUrl: true });
  await selectRows(filtered, 1);
  expect(
    filtered
      .get('.yayaw-bulk-bar [aria-label="Select the 3 matching the filter"]')
      .get("[data-bulk-action-label]")
      .text()
  ).toBe("Select the 3 matching the filter");
});

it("runs a bulk action with parameters on the ready rows, names refused rows and retries them", async () => {
  const calls: BulkActionContext[] = [];
  const handler = vi.fn(async (context: BulkActionContext) => {
    await Promise.resolve();
    calls.push(context);
    return calls.length === 1
      ? { success: false, failedIds: ["3"], message: "Mailbox full" }
      : { success: true, message: "Sent" };
  });
  const action: BulkAction = {
    id: "send",
    label: "Send a reminder",
    check: (row) => (row.email ? undefined : "No email address"),
    params: {
      fields: [
        {
          name: "subject",
          label: "Subject",
          type: "text",
          required: true,
          schema: z.string().min(2),
        },
      ],
      defaultValues: { subject: "" },
    },
    handler,
  };
  const wrapper = mountTable({ customBulkActions: [action] });
  await selectRows(wrapper, 3);
  await wrapper
    .get('.yayaw-bulk-bar [aria-label="Send a reminder"]')
    .trigger("click");
  await flushPromises();
  expect(dialog().text()).toContain("Send a reminder: 3 rows");
  expect(body().get("[data-action-precheck-ready]").text()).toContain(
    "Ready: 2"
  );
  expect(body().get('[data-action-blocked-row="2"]').text()).toBe(
    "Beta — No email address"
  );
  const run = () => body().get("[data-action-run]");
  expect(run().text()).toBe("Run on 2 rows");
  await body().get("form.yayaw-action-run").trigger("submit");
  await flushPromises();
  expect(handler).not.toHaveBeenCalled();
  await body().get("[data-action-params] input").setValue("Renewal");
  await body().get("form.yayaw-action-run").trigger("submit");
  await flushPromises();
  expect(calls[0]?.params).toEqual({ subject: "Renewal" });
  expect(calls[0]?.readyIds).toEqual(["1", "3"]);
  expect(calls[0]?.readyRows?.map((row) => row.name)).toEqual([
    "Alpha",
    "Gamma",
  ]);
  const failed = body().get('[data-bulk-failed="3"]');
  expect(failed.text()).toContain("Gamma");
  expect(failed.text()).toContain("Mailbox full");
  const retry = body()
    .findAll("button")
    .find((button) => button.text() === "Retry the refused rows");
  await retry?.trigger("click");
  await flushPromises();
  expect(calls[1]?.readyIds).toEqual(["3"]);
  expect(calls[1]?.params).toEqual({ subject: "Renewal" });
  expect(dialog().exists()).toBe(false);
});

it("blocks a bulk action when no selected row passes its precheck", async () => {
  const handler = vi.fn();
  const wrapper = mountTable({
    customBulkActions: [
      { id: "send", label: "Send", check: () => false, handler },
    ],
  });
  await selectRows(wrapper, 1);
  await wrapper.get('.yayaw-bulk-bar [aria-label="Send"]').trigger("click");
  await flushPromises();
  expect(dialog().text()).toContain("No selected row can run this action.");
  expect(body().get("[data-action-run]").attributes("disabled")).toBeDefined();
});

it("confirms a row action, or asks its parameters, before running it", async () => {
  const archive = vi.fn();
  const move = vi.fn();
  const rowActions: RowActionItem[] = [
    {
      label: "Archive",
      onClick: archive,
      confirm: { description: "The record leaves the active list." },
    },
    {
      label: "Move",
      onClick: move,
      params: {
        title: "Move to a folder",
        submitLabel: "Move",
        fields: [
          { name: "folder", label: "Folder", type: "text", required: true },
        ],
        defaultValues: (row) => ({ folder: `${row.name} archive` }),
      },
    },
  ];
  const wrapper = mountTable({ rowActions, data: rows.slice(0, 1) });
  const open = async () => {
    const trigger = wrapper.get('[aria-label="Open actions menu"]');
    (trigger.element as HTMLElement).focus();
    await trigger.trigger("keydown", { key: "Enter" });
    await flushPromises();
  };
  const item = (label: string) =>
    body()
      .findAll('[role="menuitem"]')
      .find((entry) => entry.text().includes(label));
  await open();
  await item("Archive")?.trigger("keydown", { key: "Enter" });
  await flushPromises();
  expect(archive).not.toHaveBeenCalled();
  expect(dialog().text()).toContain("Archive?");
  expect(dialog().text()).toContain("The record leaves the active list.");
  await body().get("form.yayaw-action-run").trigger("submit");
  await flushPromises();
  expect(archive).toHaveBeenCalledTimes(1);
  expect(dialog().exists()).toBe(false);

  await open();
  await item("Move")?.trigger("keydown", { key: "Enter" });
  await flushPromises();
  expect(dialog().text()).toContain("Move to a folder");
  expect(
    body().get<HTMLInputElement>("[data-action-params] input").element.value
  ).toBe("Alpha archive");
  await body().get("form.yayaw-action-run").trigger("submit");
  await flushPromises();
  expect(move).toHaveBeenCalledWith(rows[0], { folder: "Alpha archive" });
});

it("traps the row action dialog, closes it on Escape and returns the focus to the menu", async () => {
  const archive = vi.fn();
  const wrapper = mountTable({
    rowActions: [
      {
        label: "Archive",
        onClick: archive,
        confirm: { description: "The record leaves the active list." },
      },
    ],
    data: rows.slice(0, 1),
  });
  const trigger = wrapper.get('[aria-label="Open actions menu"]');
  (trigger.element as HTMLElement).focus();
  await trigger.trigger("keydown", { key: "Enter" });
  await flushPromises();
  await body()
    .findAll('[role="menuitem"]')
    .find((entry) => entry.text().includes("Archive"))
    ?.trigger("keydown", { key: "Enter" });
  await flushPromises();
  const surface = new DOMWrapper(
    dialog().element.closest<HTMLElement>('[role="dialog"]') as HTMLElement
  );
  expect(surface.attributes("aria-labelledby")).toBeTruthy();
  expect(surface.element.contains(document.activeElement)).toBe(true);
  expect(document.activeElement?.hasAttribute("data-action-run")).toBe(true);
  await surface.trigger("keydown", { key: "Escape" });
  await flushPromises();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(dialog().exists()).toBe(false);
  expect(archive).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(trigger.element);
});
