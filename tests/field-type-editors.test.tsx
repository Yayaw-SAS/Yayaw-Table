import { afterEach, expect, it } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { act, type ReactNode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { FieldTypeEditor } from "../src/components/ui/yayaw-table/components/field-kit/types/field-type-editor";
import { FieldTypeInlineCell } from "../src/components/ui/yayaw-table/components/field-kit/types/field-type-inline-cell";
import { FieldTypeValue } from "../src/components/ui/yayaw-table/components/field-kit/types/field-type-value";
import {
  defaultTranslations,
  TableProvider,
} from "../src/components/ui/yayaw-table/providers/table-provider";
import type {
  FieldKitEditorId,
  FieldTypeOptions,
} from "../src/components/ui/yayaw-table/utils/field-types/registry";

const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(() => root.unmount());
  }
  document.body.replaceChildren();
});

async function render(node: ReactNode): Promise<HTMLElement> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(() =>
    root.render(
      <TableProvider
        queryClient={new QueryClient()}
        tableId="types"
        translations={defaultTranslations}
      >
        {node}
      </TableProvider>
    )
  );
  return container;
}

/** An editor holding its value, reporting each change. */
function Harness({
  editor,
  initial,
  options = {},
  changes,
  choices,
  multiple,
  values,
  setFieldValue,
}: {
  editor: FieldKitEditorId;
  initial: unknown;
  options?: FieldTypeOptions;
  changes: unknown[];
  choices?: { value: string; label: string; flag?: string }[];
  multiple?: boolean;
  values?: Record<string, unknown>;
  setFieldValue?: (name: string, value: unknown) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <FieldTypeEditor
      choices={choices}
      editor={editor}
      label="Field"
      multiple={multiple}
      onValueChange={(next) => {
        changes.push(next);
        setValue(next);
      }}
      options={options}
      setFieldValue={setFieldValue}
      surface="form"
      value={value}
      values={values}
    />
  );
}

async function type(element: Element | null, text: string) {
  const input = element as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(input),
    "value"
  )?.set;
  await act(() => {
    setter?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function click(element: Element | null) {
  await act(() => {
    (element as HTMLElement).click();
  });
}

async function key(element: Element | null, init: KeyboardEventInit) {
  await act(() => {
    element?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, ...init })
    );
  });
}

it("types an amount and picks its currency", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="money"
      initial={null}
      options={{ currencies: ["EUR", "USD"] }}
    />
  );
  await type(view.querySelector('input[aria-label="Field – Amount"]'), "12.5");
  expect(changes.at(-1)).toEqual({ amount: 12.5, currency: "EUR" });
  const select = view.querySelector(
    "select[data-field-type-currency]"
  ) as HTMLSelectElement;
  await act(() => {
    select.value = "USD";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(changes.at(-1)).toEqual({ amount: 12.5, currency: "USD" });
});

it("keeps both bounds of a range", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness changes={changes} editor="range" initial={null} />
  );
  await type(
    view.querySelector(
      '[data-range-bound="min"] input, input[data-range-bound="min"]'
    ),
    "10"
  );
  await type(
    view.querySelector(
      '[data-range-bound="max"] input, input[data-range-bound="max"]'
    ),
    "20"
  );
  expect(changes.at(-1)).toEqual({ min: 10, max: 20 });
});

it("switches between an amount and a percentage", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="priceOrPercent"
      initial={{ kind: "amount", value: 15 }}
    />
  );
  const percent = view.querySelector('button[data-kind="percent"]');
  expect(percent?.getAttribute("aria-pressed")).toBe("false");
  await click(percent);
  expect(changes.at(-1)).toEqual({ kind: "percent", value: 15 });
  expect(percent?.getAttribute("aria-pressed")).toBe("true");
});

it("picks a theme color or a hex color", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness changes={changes} editor="color" initial={null} />
  );
  await click(view.querySelector('[data-color-swatch="chart-2"]'));
  expect(changes.at(-1)).toBe("chart-2");
  await type(
    view.querySelector('input[aria-label="Field – Hex code"]'),
    "#336699"
  );
  expect(changes.at(-1)).toBe("#336699");
});

it("counts a pasted list and removes duplicates", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="pastedList"
      initial={null}
      options={{ itemPattern: "email" }}
    />
  );
  await type(
    view.querySelector("textarea"),
    "a@x.test\nb@x.test\na@x.test\nnope"
  );
  expect(changes.at(-1)).toEqual(["a@x.test", "b@x.test", "nope"]);
  const status = view.querySelector("[data-pasted-count]");
  expect(status?.getAttribute("data-pasted-count")).toBe("3");
  expect(status?.textContent).toContain("1 duplicate");
  expect(status?.textContent).toContain("nope");
});

it("inserts a template variable at the caret and previews it", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="templateText"
      initial="Hello "
      options={{ variables: [{ key: "name", label: "Name", sample: "Ada" }] }}
    />
  );
  await click(view.querySelector('[data-template-variable="name"]'));
  expect(changes.at(-1)).toBe("Hello {{name}}");
  expect(view.querySelector("[data-template-preview]")?.textContent).toContain(
    "Hello Ada"
  );
});

it("orders choices with the keyboard and marks the primary one", async () => {
  const changes: unknown[] = [];
  const choices = [
    { value: "fr", label: "France", flag: "FR" },
    { value: "de", label: "Germany", flag: "DE" },
    { value: "it", label: "Italy", flag: "IT" },
  ];
  const view = await render(
    <Harness
      changes={changes}
      choices={choices}
      editor="choices"
      initial={["fr", "de"]}
      multiple
      options={{ ordered: true, primary: true }}
    />
  );
  expect(
    view
      .querySelector("[data-primary-badge]")
      ?.closest("li")
      ?.getAttribute("data-selected-choice")
  ).toBe("fr");
  await key(view.querySelectorAll("[data-drag-handle]")[0] ?? null, {
    key: "ArrowDown",
    altKey: true,
  });
  expect(changes.at(-1)).toEqual(["de", "fr"]);
  await click(view.querySelector('[data-add-choice="it"]'));
  expect(changes.at(-1)).toEqual(["de", "fr", "it"]);
  await click(view.querySelectorAll("[data-make-primary]")[2] ?? null);
  expect(changes.at(-1)).toEqual(["it", "de", "fr"]);
});

it("adds free keys with typed values and flags duplicates", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness changes={changes} editor="keyValue" initial={{ size: 12 }} />
  );
  await click(view.querySelector("[data-key-value-add]"));
  const keys = view.querySelectorAll('input[aria-label="Key"]');
  await type(keys[1] ?? null, "size");
  expect(view.querySelector('[role="alert"]')?.textContent).toContain("size");
});

it("rejects a file of the wrong type and uploads an accepted one", async () => {
  const changes: unknown[] = [];
  const uploaded: string[] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="file"
      initial={null}
      options={{
        accept: ".pdf",
        upload: (file) => {
          uploaded.push(file.name);
          return Promise.resolve(`https://files.test/${file.name}`);
        },
      }}
    />
  );
  const input = view.querySelector('input[type="file"]') as HTMLInputElement;
  const pick = async (file: File) => {
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    await act(() => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  await pick(
    new File(["x"], "virus.exe", { type: "application/x-msdownload" })
  );
  expect(view.querySelector('[role="alert"]')?.textContent).toContain(
    "virus.exe"
  );
  expect(uploaded).toEqual([]);
  await pick(new File(["x"], "brief.pdf", { type: "application/pdf" }));
  expect(uploaded).toEqual(["brief.pdf"]);
  expect(changes.at(-1)).toMatchObject({
    url: "https://files.test/brief.pdf",
    name: "brief.pdf",
  });
  expect(view.querySelector('[data-file-item="brief.pdf"]')).not.toBeNull();
});

it("fills empty fields from a link and undoes it", async () => {
  const changes: unknown[] = [];
  const set: [string, unknown][] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="inferUrl"
      initial="https://news.test/article"
      options={{
        infer: () => Promise.resolve({ title: "Article", outlet: "News" }),
      }}
      setFieldValue={(name, value) => set.push([name, value])}
      values={{ title: "", outlet: "Kept" }}
    />
  );
  const input = view.querySelector('input[type="url"]') as HTMLInputElement;
  await act(() => {
    input.dispatchEvent(new Event("focusout", { bubbles: true }));
  });
  await act(() => Promise.resolve());
  expect(set).toEqual([["title", "Article"]]);
  expect(view.querySelector('[data-infer-status="done"]')).not.toBeNull();
  await click(view.querySelector('[data-infer-status="done"] button'));
  expect(set.at(-1)).toEqual(["title", ""]);
});

it("says when a time is skipped by a clock change", async () => {
  const changes: unknown[] = [];
  const view = await render(
    <Harness
      changes={changes}
      editor="zonedDateTime"
      initial={null}
      options={{ timeZone: "Europe/Paris" }}
    />
  );
  await type(
    view.querySelector('input[aria-label="Field – Date"]'),
    "03/29/2026"
  );
  await type(view.querySelector('input[aria-label="Field – Time"]'), "02:30");
  expect(
    view.querySelector('[data-zoned-status="gap"]')?.textContent
  ).toContain("03:30");
  expect(changes.at(-1)).toEqual({
    at: "2026-03-29T01:30:00.000Z",
    timeZone: "Europe/Paris",
  });
});

it("shows field type values in cells", async () => {
  const view = await render(
    <div>
      <FieldTypeValue editor="money" options={{ currency: "EUR" }} value={12} />
      <FieldTypeValue editor="color" value="chart-1" />
      <FieldTypeValue editor="richText" value="<p>Hi <b>there</b></p>" />
    </div>
  );
  expect(
    view.querySelector('[data-field-type-value="money"]')?.textContent
  ).toContain("12");
  expect(
    view.querySelector('[data-field-type-value="color"]')?.textContent
  ).toBe("Color 1");
  expect(
    view.querySelector('[data-field-type-value="richText"]')?.textContent
  ).toBe("Hi there");
});

it("edits a field type in a cell panel and keeps errors there", async () => {
  const commits: unknown[] = [];
  const view = await render(
    <FieldTypeInlineCell
      displayValue={<span>10 – 20</span>}
      editor="range"
      label="Budget"
      onCommit={(value) => {
        commits.push(value);
        return Promise.resolve({ success: true });
      }}
      value={{ min: 10, max: 20 }}
    />
  );
  const trigger = view.querySelector("[data-inline-trigger]");
  expect(trigger?.textContent).toContain("10 – 20");
  expect(trigger?.getAttribute("aria-haspopup")).toBe("dialog");
  await click(trigger);
  const panel = document.querySelector("[data-field-type-panel]");
  expect(panel).not.toBeNull();
  const max = document.querySelector(
    'input[data-range-bound="max"], [data-range-bound="max"] input'
  );
  await type(max, "5");
  await click(document.querySelector("[data-field-type-save]"));
  expect(
    document.querySelector('[data-field-type-panel] [role="alert"]')
      ?.textContent
  ).toContain("minimum");
  expect(commits).toEqual([]);
  await type(max, "30");
  await click(document.querySelector("[data-field-type-save]"));
  expect(commits).toEqual([{ min: 10, max: 30 }]);
});

it.each([
  "F2",
  "7",
])("opens a field type's cell panel with %s, keeping the value", async (pressed) => {
  const view = await render(
    <FieldTypeInlineCell
      columnId="budget"
      displayValue={<span>10 – 20</span>}
      editor="range"
      label="Budget"
      onCommit={() => Promise.resolve({ success: true })}
      value={{ min: 10, max: 20 }}
    />
  );
  expect(
    view.querySelector('[data-inline-cell="budget"] [data-inline-trigger]')
  ).not.toBeNull();
  await key(view.querySelector("[data-inline-trigger]"), { key: pressed });
  expect(document.querySelector("[data-field-type-panel]")).not.toBeNull();
  const max = document.querySelector<HTMLInputElement>(
    'input[data-range-bound="max"], [data-range-bound="max"] input'
  );
  expect(max?.value).toBe("20");
});
