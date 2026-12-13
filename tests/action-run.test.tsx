import "./setup-dom";
import { afterEach, expect, it, mock } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { z } from "zod";
import {
  type BulkAction,
  type BulkActionContext,
  BulkActionsMenu,
} from "../src/components/ui/yayaw-table/components/bulk-actions/bulk-actions-menu";
import { ActionsCell } from "../src/components/ui/yayaw-table/components/cells/actions-cell";
import type { ActionItem } from "../src/components/ui/yayaw-table/components/columns/actions-column";
import {
  defaultTranslations,
  TableProvider,
} from "../src/components/ui/yayaw-table/providers/table-provider";
import type { Row } from "../src/components/ui/yayaw-table/tanstack";

interface Item extends Record<string, unknown> {
  id: string;
  name: string;
  email?: string;
}

const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(() => root.unmount());
  }
  document.body.replaceChildren();
});
const pause = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
const items: Item[] = [
  { id: "1", name: "Alpha", email: "a@example.test" },
  { id: "2", name: "Beta" },
  { id: "3", name: "Gamma", email: "g@example.test" },
];
const rowsOf = (list: Item[]) =>
  list.map((original) => ({ id: original.id, original })) as Row<Item>[];

async function render(node: ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(
      <TableProvider
        queryClient={new QueryClient()}
        tableId="action-run"
        translations={defaultTranslations}
      >
        {node}
      </TableProvider>
    );
    await pause();
  });
}
async function click(target: Element | null | undefined) {
  if (!(target instanceof HTMLElement)) {
    throw new Error("Missing click target");
  }
  await act(async () => {
    target.click();
    await pause();
  });
}
async function type(input: HTMLInputElement | null, value: string) {
  if (!input) {
    throw new Error("Missing input");
  }
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await pause();
  });
}
const button = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    (entry) => entry.textContent?.trim() === text
  );
const dialog = () => document.querySelector("[data-action-dialog]");

it("labels Select all with the filter when a search or filter narrows the rows", async () => {
  await render(
    <BulkActionsMenu<Item>
      canSelectAll
      onSelectAll={() => undefined}
      selectAllCount={42}
      selectAllFiltered
      selectedRows={rowsOf(items.slice(0, 1))}
    />
  );
  expect(
    document.querySelector('[aria-label="Select the 42 matching the filter"]')
  ).not.toBeNull();
  expect(document.querySelector("[data-bulk-action-label]")?.textContent).toBe(
    "Select the 42 matching the filter"
  );
});

it("runs a bulk action with parameters on the ready rows only, names refused rows and retries them", async () => {
  const calls: BulkActionContext<Item>[] = [];
  const onClick = mock(async (context: BulkActionContext<Item>) => {
    await Promise.resolve();
    calls.push(context);
    return calls.length === 1
      ? { success: false, failedIds: ["3"], message: "Mailbox full" }
      : { success: true, message: "Sent" };
  });
  const action: BulkAction<Item> = {
    id: "send",
    label: "Send a reminder",
    icon: Send,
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
    onClick,
  };
  await render(
    <BulkActionsMenu<Item>
      customBulkActions={[action]}
      selectedRows={rowsOf(items)}
    />
  );
  await click(document.querySelector('[aria-label="Send a reminder"]'));
  expect(dialog()?.textContent).toContain("Send a reminder: 3 rows");
  expect(
    document.querySelector("[data-action-precheck-ready]")?.textContent
  ).toContain("Ready: 2");
  expect(
    document.querySelector('[data-action-blocked-row="2"]')?.textContent
  ).toBe("Beta — No email address");
  const run = document.querySelector<HTMLButtonElement>("[data-action-run]");
  expect(run?.textContent).toBe("Run on 2 rows");
  // Parameters go through the form engine: an invalid subject does not run.
  await click(run);
  expect(onClick).not.toHaveBeenCalled();
  await type(
    document.querySelector<HTMLInputElement>("[data-action-params] input"),
    "Renewal"
  );
  await click(run);
  expect(calls[0]?.params).toEqual({ subject: "Renewal" });
  expect(calls[0]?.readyIds).toEqual(["1", "3"]);
  expect(calls[0]?.readyRows?.map((row) => row.name)).toEqual([
    "Alpha",
    "Gamma",
  ]);
  const failed = document.querySelector("[data-bulk-failed]");
  expect(failed?.textContent).toContain("Gamma");
  expect(failed?.textContent).toContain("Mailbox full");
  await click(button("Retry the refused rows"));
  expect(calls[1]?.readyIds).toEqual(["3"]);
  expect(calls[1]?.params).toEqual({ subject: "Renewal" });
  expect(dialog()).toBeNull();
});

it("blocks a bulk action when no selected row passes its precheck", async () => {
  const onClick = mock(() => undefined);
  await render(
    <BulkActionsMenu<Item>
      customBulkActions={[
        {
          id: "send",
          label: "Send",
          icon: Send,
          check: () => false,
          onClick,
        },
      ]}
      selectedRows={rowsOf(items.slice(1, 2))}
    />
  );
  await click(document.querySelector('[aria-label="Send"]'));
  expect(dialog()?.textContent).toContain(
    "No selected row can run this action."
  );
  expect(
    document.querySelector<HTMLButtonElement>("[data-action-run]")?.disabled
  ).toBe(true);
});

it("confirms a row action, or asks its parameters, before running it", async () => {
  const archive = mock(() => Promise.resolve(true));
  const move = mock(async (_row: Item, _params?: Record<string, unknown>) => {
    await Promise.resolve();
    return true;
  });
  const actions: ActionItem<Item>[] = [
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
          {
            name: "folder",
            label: "Folder",
            type: "text",
            required: true,
          },
        ],
        defaultValues: (row) => ({ folder: `${row.name} archive` }),
      },
    },
  ];
  await render(
    <ActionsCell<Item>
      actions={actions}
      row={rowsOf(items.slice(0, 1))[0] as Row<Item>}
    />
  );
  const open = async () => {
    await act(async () => {
      document
        .querySelector<HTMLElement>('[aria-label="Actions"], button')
        ?.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true, button: 0 })
        );
      document.querySelector<HTMLElement>("button")?.click();
      await pause();
    });
  };
  await open();
  const item = (label: string) =>
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (entry) => entry.textContent?.includes(label)
    );
  await click(item("Archive"));
  expect(archive).not.toHaveBeenCalled();
  expect(dialog()?.textContent).toContain("Archive?");
  expect(dialog()?.textContent).toContain("The record leaves the active list.");
  await click(document.querySelector("[data-action-run]"));
  expect(archive).toHaveBeenCalledTimes(1);
  expect(dialog()).toBeNull();

  await open();
  await click(item("Move"));
  expect(dialog()?.textContent).toContain("Move to a folder");
  expect(
    document.querySelector<HTMLInputElement>("[data-action-params] input")
      ?.value
  ).toBe("Alpha archive");
  await click(document.querySelector("[data-action-run]"));
  expect(move).toHaveBeenCalledWith(items[0], { folder: "Alpha archive" });
});
