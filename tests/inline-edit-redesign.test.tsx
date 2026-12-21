import "./setup-dom";
import { afterEach, expect, it, mock } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { createStore, Provider } from "jotai";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { InlineEditField } from "../src/components/ui/yayaw-table/components/cells/inline-edit-field";
import { InlineEditableCell } from "../src/components/ui/yayaw-table/components/cells/inline-editable-cell";
import { DataTable } from "../src/components/ui/yayaw-table/components/data-table";
import {
  defineTableConfig,
  type InlineCustomEditorProps,
} from "../src/components/ui/yayaw-table/config/helpers";
import { resolveInlineEditColumnConfig } from "../src/components/ui/yayaw-table/hooks/use-inline-edit-runtime";
import {
  defaultTranslations,
  TableProvider,
} from "../src/components/ui/yayaw-table/providers/table-provider";

const roots: Root[] = [];
const clients: QueryClient[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(() => root.unmount());
  }
  for (const client of clients.splice(0)) {
    client.clear();
  }
  document.body.replaceChildren();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
const flush = () => act(settle);

const mountRoot = () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  return { container, root };
};

interface CommitResult {
  success: boolean;
  errorMessage?: string;
}

const renderCell = async (
  column: Record<string, unknown>,
  value: unknown,
  options: {
    table?: Record<string, unknown>;
    onCommit?: (next: unknown) => Promise<CommitResult>;
  } = {}
) => {
  const { container, root } = mountRoot();
  const row = { id: "1", [String(column.id)]: value };
  const cell = {
    getValue: () => value,
    row: { original: row },
    column: { id: column.id, columnDef: { header: column.header ?? "Field" } },
  } as unknown as ComponentProps<typeof InlineEditableCell>["cell"];
  const config = resolveInlineEditColumnConfig(
    {
      header: "Field",
      ...column,
      inlineEdit: { enabled: true, ...(column.inlineEdit as object) },
    } as never,
    { enabled: true, debounceMs: 40, ...options.table }
  );
  const onCommit = mock(
    options.onCommit ?? (async (_next: unknown) => ({ success: true }))
  );
  await act(() =>
    root.render(
      <TableProvider
        queryClient={new QueryClient()}
        tableId="inline-redesign"
        translations={defaultTranslations}
      >
        <InlineEditableCell
          cell={cell}
          displayValue={String(value ?? "")}
          inlineConfig={config}
          onCommit={onCommit}
          rowData={row}
        />
      </TableProvider>
    )
  );
  const trigger = container.querySelector<HTMLButtonElement>(
    "[data-inline-trigger]"
  );
  if (!trigger) {
    throw new Error("The editable cell has no trigger");
  }
  return { container, trigger, onCommit };
};

const panel = () => document.querySelector<HTMLElement>("[data-inline-panel]");

const key = async (target: Element | null, init: KeyboardEventInit) => {
  await act(async () => {
    target?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })
    );
    await settle();
  });
};

const type = async (
  input: HTMLInputElement | HTMLTextAreaElement,
  text: string
) => {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(input),
      "value"
    )?.set;
    setter?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  });
};

it("opens the editor in an anchored panel and keeps the cell in the row", async () => {
  const { trigger } = await renderCell({ id: "name", type: "text" }, "Ada");
  await act(async () => {
    trigger.click();
    await settle();
  });
  const opened = panel();
  expect(opened?.getAttribute("role")).toBe("dialog");
  expect(opened?.getAttribute("aria-label")).toBe("Edit Field");
  // At least 280 px wide whatever the column width.
  expect(Number.parseFloat(opened?.style.width ?? "0")).toBeGreaterThanOrEqual(
    280
  );
  expect(opened?.textContent).toContain(
    "Enter to save · Tab next · Esc to cancel"
  );
  // The display stays in the row, so its height does not change.
  expect(trigger.isConnected).toBe(true);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(opened?.querySelector("input") ?? null);
});

it("opens long text in a wide panel with the multi-line reminder", async () => {
  const { trigger } = await renderCell(
    { id: "notes", type: "text", inlineEdit: { editor: "textarea" } },
    "Long"
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  expect(Number.parseFloat(panel()?.style.width ?? "0")).toBeGreaterThanOrEqual(
    420
  );
  expect(panel()?.textContent).toContain("Ctrl/⌘+Enter to save");
});

it("saves with Enter, cancels with Escape and returns focus to the cell", async () => {
  const { trigger, onCommit } = await renderCell(
    { id: "name", type: "text" },
    "Ada"
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor");
  }
  await type(input, "Grace");
  await key(input, { key: "Escape" });
  expect(panel()).toBeNull();
  expect(onCommit).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(trigger);
  await key(trigger, { key: "F2" });
  const reopened = panel()?.querySelector("input");
  if (!reopened) {
    throw new Error("F2 did not open the editor");
  }
  await type(reopened, "Grace");
  await key(reopened, { key: "Enter" });
  await flush();
  expect(onCommit).toHaveBeenCalledWith("Grace");
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it("starts the editor from a typed key and clears it with Backspace", async () => {
  const { trigger } = await renderCell({ id: "name", type: "text" }, "Ada");
  await key(trigger, { key: "Backspace" });
  expect(panel()?.querySelector("input")?.value).toBe("");
});

it("shows a precise error in the panel, keeps the input and blocks Enter", async () => {
  const validate = (value: unknown) =>
    String(value).length < 3 ? "At least 3 letters" : undefined;
  const { trigger, onCommit } = await renderCell(
    { id: "name", type: "text", inlineEdit: { validate } },
    "Ada"
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor");
  }
  await type(input, "Al");
  await key(input, { key: "Enter" });
  const error = panel()?.querySelector<HTMLElement>("[data-inline-error]");
  expect(error?.textContent).toBe("At least 3 letters");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toBe(error?.id ?? "missing");
  expect(input.value).toBe("Al");
  expect(onCommit).not.toHaveBeenCalled();
});

it("shows a server refusal in the panel where the value was typed", async () => {
  const { trigger } = await renderCell({ id: "code", type: "text" }, "A1", {
    onCommit: async () => ({
      success: false,
      errorMessage: "This code is already used",
    }),
  });
  await act(async () => {
    trigger.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor");
  }
  await type(input, "B2");
  await key(input, { key: "Enter" });
  await flush();
  expect(panel()?.querySelector("[data-inline-error]")?.textContent).toBe(
    "This code is already used"
  );
  expect(input.value).toBe("B2");
});

it("reads a JSON draft and refuses broken JSON with a translated message", async () => {
  const { trigger, onCommit } = await renderCell(
    { id: "meta", type: "json" },
    null
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const area = panel()?.querySelector("textarea");
  if (!area) {
    throw new Error("No JSON editor");
  }
  await type(area, "{a:1}");
  await key(area, { key: "Enter", ctrlKey: true });
  expect(panel()?.querySelector("[data-inline-error]")?.textContent).toContain(
    "Invalid JSON"
  );
  expect(onCommit).not.toHaveBeenCalled();
});

it("flips a boolean in one click without opening a panel", async () => {
  const { trigger, onCommit } = await renderCell(
    { id: "active", type: "boolean" },
    false
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  expect(panel()).toBeNull();
  expect(onCommit).toHaveBeenCalledWith(true);
});

it("lights the saved cell up after a save", async () => {
  const { container, trigger } = await renderCell(
    { id: "name", type: "text" },
    "Ada"
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor");
  }
  await type(input, "Grace");
  await key(input, { key: "Enter" });
  await flush();
  expect(
    container
      .querySelector("[data-inline-cell]")
      ?.hasAttribute("data-inline-saved")
  ).toBe(true);
});

it("waits for Enter when the column saves on confirmation", async () => {
  const { trigger, onCommit } = await renderCell(
    { id: "name", type: "text", inlineEdit: { saveMode: "confirm" } },
    "Ada"
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor");
  }
  await type(input, "Grace");
  await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
  expect(onCommit).not.toHaveBeenCalled();
  await key(input, { key: "Enter" });
  await flush();
  expect(onCommit).toHaveBeenCalledWith("Grace");
});

it("shows the outline at rest when the hint is always", async () => {
  const { trigger } = await renderCell(
    { id: "name", type: "text", inlineEdit: { hint: "always" } },
    "Ada"
  );
  expect(trigger.dataset.inlineHint).toBe("always");
  expect(trigger.className).toContain("shadow-[inset_0_0_0_1px_var(--border)]");
});

function RatingEditor({ value, onChange, onCommit }: InlineCustomEditorProps) {
  return (
    <div data-rating-editor="">
      {[1, 2, 3].map((rating) => (
        <button
          aria-pressed={value === rating}
          key={rating}
          onClick={() => {
            onChange(rating);
            onCommit(rating);
          }}
          type="button"
        >
          {`${rating} stars`}
        </button>
      ))}
    </div>
  );
}

it("edits a custom type with the column's own editor in the panel", async () => {
  const { trigger, onCommit } = await renderCell(
    { id: "rating", type: "text", inlineEdit: { component: RatingEditor } },
    1
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const editor = panel()?.querySelector("[data-rating-editor]");
  expect(editor).not.toBeNull();
  await act(async () => {
    (editor?.querySelectorAll("button")[2] as HTMLButtonElement).click();
    await settle();
  });
  await flush();
  expect(onCommit).toHaveBeenCalledWith(3);
});

it("creates an option from the cell through onCreateOption", async () => {
  const onCreateOption = mock((label: string) =>
    Promise.resolve({ value: label.toLowerCase(), label })
  );
  const { trigger } = await renderCell(
    {
      id: "status",
      type: "select",
      options: [{ value: "draft", label: "Draft" }],
      inlineEdit: { onCreateOption },
    },
    "draft"
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const input = document.querySelector<HTMLInputElement>(
    '[data-inline-panel] input[role="combobox"]'
  );
  if (!input) {
    throw new Error("No searchable select");
  }
  await type(input, "Review");
  await flush();
  const create = Array.from(
    document.querySelectorAll<HTMLElement>('[role="option"]')
  ).find((option) => option.textContent?.includes("Review"));
  expect(create).toBeDefined();
  await act(async () => {
    create?.click();
    await settle();
  });
  await flush();
  expect(onCreateOption).toHaveBeenCalled();
  expect(onCreateOption.mock.calls[0]?.[0]).toBe("Review");
});

it("makes a list item the main one with its star", async () => {
  const { trigger, onCommit } = await renderCell(
    {
      id: "tags",
      type: "multiSelect",
      options: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
      ],
      inlineEdit: { primary: true },
    },
    ["a", "b"]
  );
  await act(async () => {
    trigger.click();
    await settle();
  });
  const star = document.querySelector<HTMLButtonElement>(
    '[aria-label="Make Beta the main one"]'
  );
  expect(star).not.toBeNull();
  await act(async () => {
    star?.click();
    await settle();
  });
  await key(
    document.querySelector('[data-inline-panel] input[role="combobox"]'),
    { key: "Enter" }
  );
  await flush();
  expect(onCommit).toHaveBeenCalledWith(["b", "a"]);
});

it("edits the same field outside a table", async () => {
  const onSave = mock(async () => ({ success: true }));
  const { container, root } = mountRoot();
  await act(async () => {
    root.render(
      <InlineEditField
        column={{ id: "name", header: "Name", type: "text" }}
        onSave={onSave}
        row={{ id: "7", name: "Ada" }}
      />
    );
    await settle();
  });
  const trigger = container.querySelector<HTMLButtonElement>(
    "[data-inline-trigger]"
  );
  await act(async () => {
    trigger?.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor outside the table");
  }
  await type(input, "Grace");
  await key(input, { key: "Enter" });
  await flush();
  expect(onSave).toHaveBeenCalled();
});

// In a table ---------------------------------------------------------------------

const tableRows = [
  { id: "1", name: "Alpha", price: 10, owner: "Ann", locked: false },
  { id: "2", name: "Beta", price: 20, owner: "Bob", locked: true },
];

async function mountTable(
  update: (
    id: string,
    values: Record<string, unknown>
  ) => Promise<{ success: boolean; fieldErrors?: Record<string, string> }>
) {
  const config = defineTableConfig({
    id: "inline-grid",
    columns: {
      mandatory: ["name"],
      definitions: [
        { id: "name", header: "Name", type: "text", inlineEdit: true },
        {
          id: "price",
          header: "Price",
          type: "number",
          inlineEdit: {
            enabled: true,
            canEdit: (row: Record<string, unknown>) => row.locked !== true,
          },
        },
        { id: "owner", header: "Owner", type: "text" },
      ],
      visible: ["name", "price", "owner"],
      order: ["name", "price", "owner"],
    },
    table: {
      enablePagination: false,
      enableRowSelection: false,
      inlineEdit: { debounceMs: 40 },
    },
    translations: { namespace: "grid", keys: {} },
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  const { container, root } = mountRoot();
  const actions = {
    list: async () => ({
      data: tableRows,
      meta: { pageCount: 1, totalCount: tableRows.length },
    }),
    update,
  };
  await act(async () => {
    root.render(
      <Provider store={createStore()}>
        <NuqsTestingAdapter hasMemory>
          <DataTable
            getTableActions={() => actions as never}
            getTableConfig={() => config}
            initialData={tableRows}
            initialPageCount={1}
            initialRowCount={tableRows.length}
            queryClient={client}
            tableType="grid"
          />
        </NuqsTestingAdapter>
      </Provider>
    );
    await settle();
  });
  await flush();
  return container;
}

const cellTrigger = (container: HTMLElement, row: number, column: string) =>
  container
    .querySelectorAll("tbody tr")
    [row]?.querySelector<HTMLButtonElement>(
      `[data-inline-cell="${column}"] [data-inline-trigger]`
    ) ?? null;

it("shows no header lock by default and honors canEdit per row", async () => {
  const container = await mountTable(async () => ({ success: true }));
  const headers = Array.from(container.querySelectorAll("thead th"));
  const owner = headers.find((th) => th.textContent?.includes("Owner"));
  // The hover outline of editable cells tells them apart; a lock is opt-in (`inlineEdit.readOnlyLock`).
  expect(owner?.querySelector("[data-inline-locked]")).toBeNull();
  // A double click on a read-only cell says where it is edited.
  expect(
    container.querySelector("tbody tr [data-inline-read-only]")
  ).not.toBeNull();
  expect(cellTrigger(container, 0, "price")).not.toBeNull();
  // The second row is locked by `canEdit`.
  expect(cellTrigger(container, 1, "price")).toBeNull();
});

it("moves between cells with the arrows and saves then moves with Tab", async () => {
  const update = mock(
    async (_id: string, _values: Record<string, unknown>) => ({ success: true })
  );
  const container = await mountTable(update);
  const first = cellTrigger(container, 0, "name");
  await act(async () => {
    first?.focus();
    await settle();
  });
  await key(first, { key: "ArrowDown" });
  expect(document.activeElement).toBe(cellTrigger(container, 1, "name"));
  await key(document.activeElement, { key: "ArrowUp" });
  await key(document.activeElement, { key: "ArrowRight" });
  expect(document.activeElement).toBe(cellTrigger(container, 0, "price"));
  await key(document.activeElement, { key: "ArrowLeft" });
  await key(document.activeElement, { key: "Enter" });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("Enter did not open the editor");
  }
  await type(input, "Alpha 2");
  await key(input, { key: "Tab" });
  await flush();
  expect(update).toHaveBeenCalled();
  expect(update.mock.calls[0]?.[1]).toEqual({ name: "Alpha 2" });
  expect(document.activeElement).toBe(cellTrigger(container, 0, "price"));
});

it("shows the server's field error in the panel", async () => {
  const container = await mountTable(async () => ({
    success: false,
    fieldErrors: { name: "Name already taken" },
  }));
  await act(async () => {
    cellTrigger(container, 0, "name")?.click();
    await settle();
  });
  const input = panel()?.querySelector("input");
  if (!input) {
    throw new Error("No editor");
  }
  await type(input, "Beta");
  await key(input, { key: "Enter" });
  await flush();
  expect(panel()?.querySelector("[data-inline-error]")?.textContent).toBe(
    "Name already taken"
  );
});

const pasteText = async (target: Element | null, text: string) => {
  await act(async () => {
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { getData: () => text },
    });
    target?.dispatchEvent(event);
    await settle();
  });
};

const previewButton = (label: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-inline-panel] button")
  ).find((button) => button.textContent === label);

it("previews a pasted column before saving it, then saves the changed cells", async () => {
  const update = mock(
    async (_id: string, _values: Record<string, unknown>) => ({ success: true })
  );
  const container = await mountTable(update);
  await pasteText(cellTrigger(container, 0, "name"), "Alpha\nGamma\nDelta\n");
  const preview = panel();
  // Alpha is unchanged, Gamma replaces Beta, Delta has no row left.
  expect(preview?.textContent).toContain("1 value will change");
  expect(preview?.textContent).toContain("1 ignored: no more rows below");
  expect(update).not.toHaveBeenCalled();
  await act(async () => {
    previewButton("Apply")?.click();
    await settle();
  });
  await flush();
  expect(update).toHaveBeenCalledTimes(1);
  expect(update.mock.calls[0]?.[1]).toEqual({ name: "Gamma" });
});

it("fills a value down from the keyboard after a preview", async () => {
  const update = mock(
    async (_id: string, _values: Record<string, unknown>) => ({ success: true })
  );
  const container = await mountTable(update);
  const first = cellTrigger(container, 0, "name");
  await act(async () => {
    first?.focus();
    await settle();
  });
  await key(first, { key: "ArrowDown", shiftKey: true });
  expect(
    container
      .querySelectorAll("tbody tr")[1]
      ?.querySelector('[data-inline-cell="name"]')
      ?.hasAttribute("data-inline-fill-target")
  ).toBe(true);
  await key(first, { key: "d", ctrlKey: true });
  expect(panel()?.textContent).toContain("1 value will change");
  await act(async () => {
    previewButton("Cancel")?.click();
    await settle();
  });
  expect(panel()).toBeNull();
  expect(update).not.toHaveBeenCalled();
});
