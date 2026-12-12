import { afterEach, expect, it } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  InlineEditableCell,
  type InlineOptionSearch,
} from "../src/components/ui/yayaw-table/components/cells/inline-editable-cell";
import { canEditInlineFormField } from "../src/components/ui/yayaw-table/components/forms/inline-form";
import type { FormConfig } from "../src/components/ui/yayaw-table/components/forms/types";
import { resolveInlineEditColumnConfig } from "../src/components/ui/yayaw-table/hooks/use-inline-edit-runtime";
import {
  defaultTranslations,
  TableProvider,
} from "../src/components/ui/yayaw-table/providers/table-provider";

function required<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error("Expected the rendered editor control to exist");
  }
  return value;
}
let root: Root;
let container: HTMLElement;
let client: QueryClient;
afterEach(async () => {
  await act(() => root?.unmount());
  container?.remove();
  client?.clear();
});
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 30));
};
const WAIT_LIMIT_MS = 2000;
/** CI runners can take longer than one settle to mount the editor or answer a search. */
async function waitFor(check: () => boolean) {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  while (!check() && Date.now() < deadline) {
    await act(settle);
  }
}
const known = [{ value: 1, label: "Gaming Mag" }];
async function setup(
  type: "select" | "multiSelect",
  optionSearch: InlineOptionSearch | undefined,
  onCommit: ComponentProps<typeof InlineEditableCell>["onCommit"],
  options: { value: number; label: string }[] = known,
  initial?: unknown
) {
  client = new QueryClient();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const preset = type === "select" ? 1 : [1];
  const row = { id: "1", media: initial === undefined ? preset : initial };
  const cell = {
    getValue: () => row.media,
    row: { original: row },
    column: { id: "media", columnDef: { header: "Media" } },
  } as unknown as ComponentProps<typeof InlineEditableCell>["cell"];
  const config = resolveInlineEditColumnConfig(
    { id: "media", type, inlineEdit: { enabled: true, options } },
    { enabled: true, debounceMs: 10_000 }
  );
  await act(() =>
    root.render(
      <TableProvider
        queryClient={client}
        tableId="inline-option-search-test"
        translations={defaultTranslations}
      >
        <InlineEditableCell
          cell={cell}
          displayValue="Gaming Mag"
          inlineConfig={config}
          onCommit={onCommit}
          optionSearch={optionSearch}
          rowData={row}
        />
        <button data-outside="" type="button">
          Outside
        </button>
      </TableProvider>
    )
  );
  await act(async () => {
    required(container.querySelector("button")).dispatchEvent(
      new MouseEvent("click", { bubbles: true })
    );
    await settle();
  });
  await waitFor(() => document.querySelector('[role="combobox"]') !== null);
}
const choices = () => [
  ...document.querySelectorAll<HTMLElement>('[role="option"]'),
];
const search = () =>
  required(document.querySelector<HTMLInputElement>('[role="combobox"]'));
async function fill(value: string) {
  await act(async () => {
    required(
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    ).call(search(), value);
    search().dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  });
}
async function pressKey(key: string) {
  await act(async () => {
    search().dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
    );
    await settle();
  });
}
async function confirmHighlightedOption(label: string) {
  await waitFor(() => choices().some((option) => option.textContent === label));
  await pressKey("ArrowDown");
  const highlighted = required(
    document.getElementById(
      search().getAttribute("aria-activedescendant") ?? ""
    )
  );
  const text = highlighted.textContent;
  await pressKey("Enter");
  return text;
}

async function clickOption(label: string) {
  await waitFor(() => choices().some((option) => option.textContent === label));
  await act(async () => {
    required(choices().find((option) => option.textContent === label)).click();
    await settle();
  });
}
const searchFor =
  (calls: string[], found: { value: number; label: string }[]) =>
  (query: string) => {
    calls.push(query);
    return Promise.resolve(found);
  };

it("searches the server from an inline select and saves the typed choice", async () => {
  const calls: string[] = [];
  const writes: unknown[] = [];
  await setup(
    "select",
    {
      search: searchFor(calls, [{ value: 42, label: "Strategies Newsletter" }]),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  expect(document.activeElement).toBe(search());
  expect(container.textContent).toContain("Gaming Mag");
  await fill("n");
  expect(calls).toEqual([]);
  await fill("news");
  expect(calls).toEqual(["news"]);
  // The server's match shows even though its label lacks the typed text.
  await clickOption("Strategies Newsletter");
  expect(writes).toEqual([42]);
});

it("saves a server-searched choice into an empty inline select", async () => {
  const writes: unknown[] = [];
  await setup(
    "select",
    {
      search: searchFor([], [{ value: 42, label: "Strategies Newsletter" }]),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    },
    known,
    null
  );
  await fill("news");
  // Nothing chosen yet: the first pick is reported, as in the Vue edition.
  await clickOption("Strategies Newsletter");
  expect(writes).toEqual([42]);
});

it("adds server results to an inline multi-select and keeps their labels", async () => {
  const writes: unknown[] = [];
  await setup(
    "multiSelect",
    {
      search: searchFor([], [{ value: 42, label: "Strategies Newsletter" }]),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("strat");
  await clickOption("Strategies Newsletter");
  expect(document.body.textContent).toContain("Strategies Newsletter");
  expect(writes).toEqual([]);
  await act(async () => {
    const outside = required(
      container.querySelector<HTMLButtonElement>("[data-outside]")
    );
    outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    outside.focus();
    outside.click();
    await settle();
  });
  expect(writes).toEqual([[1, 42]]);
});

it("adds the highlighted result with Enter and saves the inline multi-select", async () => {
  const writes: unknown[] = [];
  await setup(
    "multiSelect",
    {
      search: searchFor([], [{ value: 42, label: "Strategies Newsletter" }]),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("strat");
  expect(await confirmHighlightedOption("Strategies Newsletter")).toBe(
    "Strategies Newsletter"
  );
  expect(writes).toEqual([[1, 42]]);
  expect(document.querySelector('[role="combobox"]')).toBeNull();
});

it("shows a failed server search in the list and keeps the editor open", async () => {
  const writes: unknown[] = [];
  await setup(
    "select",
    {
      search: () => Promise.reject(new Error("Search unavailable")),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("news");
  await waitFor(() => document.querySelector('[role="alert"]') !== null);
  expect(required(document.querySelector('[role="alert"]')).textContent).toBe(
    "Search unavailable"
  );
  expect(document.querySelector('[role="combobox"]')).not.toBeNull();
  expect(writes).toEqual([]);
});

it("edits searched select fields inline and keeps other searched fields in the form", () => {
  const searchOptions = () => [];
  const config: FormConfig = {
    id: "hits",
    fields: [
      { name: "media", label: "Media", type: "select", searchOptions },
      { name: "topics", label: "Topics", type: "multiSelect", searchOptions },
      { name: "title", label: "Title", type: "text", searchOptions },
    ],
  };
  const context = {
    formType: "hits",
    mode: "edit" as const,
    tableId: "hits",
    tableType: "hits",
    values: {},
  };
  const [media, topics, title] = config.fields;
  expect(canEditInlineFormField(config, media, context)).toBe(true);
  expect(canEditInlineFormField(config, topics, context)).toBe(true);
  expect(canEditInlineFormField(config, title, context)).toBe(false);
});

async function leaveEditor() {
  await act(async () => {
    const outside = required(
      container.querySelector<HTMLButtonElement>("[data-outside]")
    );
    outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    outside.focus();
    outside.click();
    await settle();
  });
}

it("creates an option from an inline multi-select search and adds it to the selection", async () => {
  const created: string[] = [];
  const writes: unknown[] = [];
  await setup(
    "multiSelect",
    {
      search: () => Promise.resolve([]),
      create: (label) => {
        created.push(label);
        return Promise.resolve({ value: 77, label: `${label} Weekly` });
      },
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("Rumble");
  await clickOption('Create "Rumble"');
  expect(created).toEqual(["Rumble"]);
  await waitFor(
    () => document.body.textContent?.includes("Rumble Weekly") === true
  );
  expect(document.body.textContent).toContain("Rumble Weekly");
  await leaveEditor();
  expect(writes).toEqual([[1, 77]]);
});

it("waits for a highlighted creation before saving the inline multi-select", async () => {
  let finish: (option: { value: number; label: string }) => void = () =>
    undefined;
  const promise = new Promise<{ value: number; label: string }>((resolve) => {
    finish = resolve;
  });
  const writes: unknown[] = [];
  await setup(
    "multiSelect",
    {
      search: () => Promise.resolve([]),
      create: () => promise,
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("Rumble");
  expect(await confirmHighlightedOption('Create "Rumble"')).toBe(
    'Create "Rumble"'
  );
  await leaveEditor();
  expect(writes).toEqual([]);
  await act(async () => {
    finish({ value: 77, label: "Rumble Weekly" });
    await settle();
  });
  expect(writes).toEqual([[1, 77]]);
  expect(document.querySelector('[role="combobox"]')).toBeNull();
});

it("keeps the multi-select editor while an option is created outside it", async () => {
  let finish: (option: { value: number; label: string }) => void = () =>
    undefined;
  const writes: unknown[] = [];
  await setup(
    "multiSelect",
    {
      search: () => Promise.resolve([]),
      create: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("Rumble");
  await clickOption('Create "Rumble"');
  // The app's own form takes the focus while the option is created.
  await leaveEditor();
  expect(writes).toEqual([]);
  await act(async () => {
    finish({ value: 77, label: "Rumble Weekly" });
    await settle();
  });
  await waitFor(
    () => document.body.textContent?.includes("Rumble Weekly") === true
  );
  await leaveEditor();
  expect(writes).toEqual([[1, 77]]);
});

it("saves an option created from an inline select as the whole edit", async () => {
  const writes: unknown[] = [];
  await setup(
    "select",
    {
      search: () => Promise.resolve([]),
      create: (label) => Promise.resolve({ value: 77, label }),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("Rumble");
  await clickOption('Create "Rumble"');
  await waitFor(() => writes.length > 0);
  expect(writes).toEqual([77]);
});

it("offers no creation for an existing label and shows a failed creation", async () => {
  const writes: unknown[] = [];
  await setup(
    "multiSelect",
    {
      search: () => Promise.resolve([]),
      create: () => Promise.reject(new Error("Creation refused")),
      minLength: 2,
      debounceMs: 0,
    },
    (value) => {
      writes.push(value);
      return Promise.resolve({ success: true });
    }
  );
  await fill("gaming mag");
  expect(
    choices().some((option) => option.textContent?.startsWith("Create"))
  ).toBe(false);
  await fill("Rumble");
  await clickOption('Create "Rumble"');
  await waitFor(() => document.querySelector('[role="alert"]') !== null);
  expect(required(document.querySelector('[role="alert"]')).textContent).toBe(
    "Creation refused"
  );
  expect(document.querySelector('[role="combobox"]')).not.toBeNull();
  expect(writes).toEqual([]);
});

it("opens a long inline select as a searchable list that draws its first 300 matches", async () => {
  const suppliers = Array.from({ length: 450 }, (_, index) => ({
    value: index + 1,
    label: `Supplier ${String(index + 1).padStart(3, "0")}`,
  }));
  const commits: unknown[] = [];
  await setup(
    "select",
    undefined,
    (value) => {
      commits.push(value);
      return Promise.resolve({ success: true });
    },
    suppliers
  );
  // More than 100 options: a searchable list rather than a select drawing all of them.
  await waitFor(() => choices().length > 0);
  expect(choices()).toHaveLength(300);
  expect(document.body.textContent).toContain(
    "150 more: type to narrow the list"
  );
  await fill("240");
  await waitFor(() => choices().length === 1);
  expect(choices().map((option) => option.textContent)).toEqual([
    "Supplier 240",
  ]);
  await clickOption("Supplier 240");
  await waitFor(() => commits.length > 0);
  expect(commits).toEqual([240]);
});
