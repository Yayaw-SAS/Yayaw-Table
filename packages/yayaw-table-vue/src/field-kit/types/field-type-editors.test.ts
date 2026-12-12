import {
  DOMWrapper,
  flushPromises,
  mount,
  type VueWrapper,
} from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, reactive, ref } from "vue";
import DynamicField from "../../components/forms/DynamicField.vue";
import CellRenderer from "../../components/table/CellRenderer.vue";
import { defineTableConfig } from "../../config";
import { type TableContextValue, tableContextKey } from "../../context";
import type {
  FieldKitEditorId,
  FieldTypeOptions,
} from "../../field-types/registry";
import { createTranslations } from "../../translations";
import type {
  ColumnDefinition,
  FormFieldDefinition,
  TableRecord,
} from "../../types";
import FieldTypeEditor from "./FieldTypeEditor.vue";
import FieldTypeValue from "./FieldTypeValue.vue";

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  document.body.replaceChildren();
});

/** An editor holding its value, reporting each change. */
const editor = (input: {
  editor: FieldKitEditorId;
  value: unknown;
  options?: FieldTypeOptions;
  choices?: unknown[];
  multiple?: boolean;
  values?: Record<string, unknown>;
  setFieldValue?: (name: string, value: unknown) => void;
  locale?: string;
}) => {
  const changes: unknown[] = [];
  const Harness = defineComponent({
    setup() {
      const value = ref(input.value);
      return () =>
        h(FieldTypeEditor, {
          ...input,
          label: "Field",
          value: value.value,
          onChange: (next: unknown) => {
            changes.push(next);
            value.value = next;
          },
        });
    },
  });
  const wrapper = mount(Harness, { attachTo: document.body });
  mounted.push(wrapper);
  return { wrapper, changes };
};

describe("field type editors", () => {
  it("types an amount and picks its currency", async () => {
    const { wrapper, changes } = editor({
      editor: "money",
      value: null,
      options: { currencies: ["EUR", "USD"] },
    });
    await wrapper.get('input[aria-label="Field – Amount"]').setValue("12.5");
    expect(changes.at(-1)).toEqual({ amount: 12.5, currency: "EUR" });
    await wrapper.get("select[data-field-type-currency]").setValue("USD");
    expect(changes.at(-1)).toEqual({ amount: 12.5, currency: "USD" });
  });

  it("keeps both bounds of a range", async () => {
    const { wrapper, changes } = editor({ editor: "range", value: null });
    await wrapper.get('[data-range-bound="min"] input').setValue("10");
    await wrapper.get('[data-range-bound="max"] input').setValue("20");
    expect(changes.at(-1)).toEqual({ min: 10, max: 20 });
  });

  it("switches between an amount and a percentage", async () => {
    const { wrapper, changes } = editor({
      editor: "priceOrPercent",
      value: { kind: "amount", value: 15 },
    });
    const percent = wrapper.get('button[data-kind="percent"]');
    expect(percent.attributes("aria-pressed")).toBe("false");
    await percent.trigger("click");
    expect(changes.at(-1)).toEqual({ kind: "percent", value: 15 });
    expect(percent.attributes("aria-pressed")).toBe("true");
  });

  it("picks a theme color or a hex color", async () => {
    const { wrapper, changes } = editor({
      editor: "color",
      value: null,
      locale: "fr",
    });
    const swatch = wrapper.get('[data-color-swatch="chart-2"]');
    expect(swatch.attributes("aria-label")).toBe("Couleur 2");
    await swatch.trigger("click");
    expect(changes.at(-1)).toBe("chart-2");
    await wrapper.get("input.yayaw-field-type-hex").setValue("#336699");
    expect(changes.at(-1)).toBe("#336699");
  });

  it("counts a pasted list and removes duplicates", async () => {
    const { wrapper, changes } = editor({
      editor: "pastedList",
      value: null,
      options: { itemPattern: "email" },
    });
    await wrapper
      .get("textarea")
      .setValue("a@x.test\nb@x.test\na@x.test\nnope");
    expect(changes.at(-1)).toEqual(["a@x.test", "b@x.test", "nope"]);
    const status = wrapper.get("[data-pasted-count]");
    expect(status.attributes("data-pasted-count")).toBe("3");
    expect(status.text()).toContain("1 duplicate");
    expect(status.text()).toContain("nope");
  });

  it("inserts a template variable at the caret and previews it", async () => {
    const { wrapper, changes } = editor({
      editor: "templateText",
      value: "Hello ",
      options: { variables: [{ key: "name", label: "Name", sample: "Ada" }] },
    });
    await wrapper.get('[data-template-variable="name"]').trigger("click");
    expect(changes.at(-1)).toBe("Hello {{name}}");
    expect(wrapper.get("[data-template-preview]").text()).toContain(
      "Hello Ada"
    );
  });

  it("orders choices with the keyboard and marks the primary one", async () => {
    const { wrapper, changes } = editor({
      editor: "choices",
      value: ["fr", "de"],
      multiple: true,
      options: { ordered: true, primary: true },
      choices: [
        { value: "fr", label: "France", flag: "FR" },
        { value: "de", label: "Germany", flag: "DE" },
        { value: "it", label: "Italy", flag: "IT" },
      ],
    });
    expect(
      wrapper
        .get("[data-primary-badge]")
        .element.closest("li")
        ?.getAttribute("data-selected-choice")
    ).toBe("fr");
    await wrapper
      .findAll("[data-drag-handle]")[0]
      ?.trigger("keydown", { key: "ArrowDown", altKey: true });
    expect(changes.at(-1)).toEqual(["de", "fr"]);
    await wrapper.get('[data-add-choice="it"]').trigger("click");
    expect(changes.at(-1)).toEqual(["de", "fr", "it"]);
    await wrapper.findAll("[data-make-primary]")[2]?.trigger("click");
    expect(changes.at(-1)).toEqual(["it", "de", "fr"]);
  });

  it("adds free keys with typed values and flags duplicates", async () => {
    const { wrapper } = editor({ editor: "keyValue", value: { size: 12 } });
    await wrapper.get("[data-key-value-add]").trigger("click");
    await wrapper.findAll('input[aria-label="Key"]')[1]?.setValue("size");
    expect(wrapper.get('[role="alert"]').text()).toContain("size");
  });

  it("rejects a file of the wrong type and uploads an accepted one", async () => {
    const uploaded: string[] = [];
    const { wrapper, changes } = editor({
      editor: "file",
      value: null,
      options: {
        accept: ".pdf",
        upload: (file) => {
          uploaded.push(file.name);
          return Promise.resolve(`https://files.test/${file.name}`);
        },
      },
    });
    const input = wrapper.get<HTMLInputElement>('input[type="file"]');
    const pick = async (file: File) => {
      Object.defineProperty(input.element, "files", {
        configurable: true,
        value: [file],
      });
      await input.trigger("change");
      await flushPromises();
    };
    await pick(
      new File(["x"], "virus.exe", { type: "application/x-msdownload" })
    );
    expect(wrapper.get('[role="alert"]').text()).toContain("virus.exe");
    expect(uploaded).toEqual([]);
    await pick(new File(["x"], "brief.pdf", { type: "application/pdf" }));
    expect(uploaded).toEqual(["brief.pdf"]);
    expect(changes.at(-1)).toMatchObject({
      url: "https://files.test/brief.pdf",
      name: "brief.pdf",
    });
    expect(wrapper.find('[data-file-item="brief.pdf"]').exists()).toBe(true);
  });

  it("fills empty fields from a link and undoes it", async () => {
    const set: [string, unknown][] = [];
    const { wrapper } = editor({
      editor: "inferUrl",
      value: "https://news.test/article",
      options: {
        infer: () => Promise.resolve({ title: "Article", outlet: "News" }),
      },
      values: { title: "", outlet: "Kept" },
      setFieldValue: (name, value) => set.push([name, value]),
    });
    await wrapper.get('input[type="url"]').trigger("blur");
    await flushPromises();
    expect(set).toEqual([["title", "Article"]]);
    await wrapper.get('[data-infer-status="done"] button').trigger("click");
    expect(set.at(-1)).toEqual(["title", ""]);
  });

  it("says when a time is skipped by a clock change", async () => {
    const { wrapper, changes } = editor({
      editor: "zonedDateTime",
      value: null,
      options: { timeZone: "Europe/Paris" },
    });
    await wrapper
      .get('input[aria-label="Field – Date"]')
      .setValue("03/29/2026");
    await wrapper.get('input[aria-label="Field – Time"]').setValue("02:30");
    expect(wrapper.get('[data-zoned-status="gap"]').text()).toContain("03:30");
    expect(changes.at(-1)).toEqual({
      at: "2026-03-29T01:30:00.000Z",
      timeZone: "Europe/Paris",
    });
  });

  it("shows field type values in cells", () => {
    const money = mount(FieldTypeValue, {
      props: { editor: "money", value: 12, options: { currency: "EUR" } },
    });
    const color = mount(FieldTypeValue, {
      props: { editor: "color", value: "chart-1" },
    });
    const rich = mount(FieldTypeValue, {
      props: { editor: "richText", value: "<p>Hi <b>there</b></p>" },
    });
    mounted.push(money, color, rich);
    expect(money.text()).toContain("12");
    expect(color.text()).toBe("Color 1");
    expect(rich.text()).toBe("Hi there");
  });
});

describe("field types in forms and cells", () => {
  it("renders the kit editor of a typed form field and reports its value", async () => {
    const field: FormFieldDefinition = {
      name: "budget",
      label: "Budget",
      type: "range",
    };
    const wrapper = mount(DynamicField, {
      props: {
        field,
        modelValue: null,
        context: { mode: "create", values: {} } as never,
      },
      attachTo: document.body,
    });
    mounted.push(wrapper);
    expect(wrapper.find('[data-field-type="range"]').exists()).toBe(true);
    await wrapper.get('[data-range-bound="min"] input').setValue("3");
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([
      { min: 3, max: null },
    ]);
  });

  it("edits a money cell in its panel, keeps errors there and saves with Done", async () => {
    const row = reactive<TableRecord>({ id: "1", fee: 10 });
    const column: ColumnDefinition = {
      id: "fee",
      header: "Fee",
      type: "money",
      typeOptions: { currency: "EUR", min: 0 },
    };
    const update = vi.fn(async () => ({ success: true }));
    const context = {
      config: defineTableConfig({
        id: "instance",
        columns: {
          definitions: [column],
          mandatory: [],
          visible: [],
          order: [],
        },
        translations: { namespace: "items", keys: {} },
        table: {
          allowInlineEdit: true,
          inlineEdit: { enabled: true, debounceMs: 0 },
        },
      }),
      tableType: "items",
      locale: "en",
      actions: computed(() => ({ update })),
      translations: computed(() => createTranslations("en")),
      getFormConfig: vi.fn(() => undefined),
      getRowId: () => "1",
      refresh: vi.fn(async () => undefined),
    } as unknown as TableContextValue;
    const wrapper = mount(CellRenderer, {
      props: { row, column, value: row.fee },
      attachTo: document.body,
      global: {
        provide: { [tableContextKey as symbol]: context },
        // Floating positioning is not measured in this DOM (as in inline-edit tests).
        stubs: {
          PopperArrow: true,
          PopperContent: { template: "<div><slot /></div>" },
        },
      },
    });
    mounted.push(wrapper);
    expect(wrapper.get('[data-field-type-value="money"]').text()).toContain(
      "10"
    );
    await wrapper.trigger("click");
    await flushPromises();
    const panel = document.querySelector<HTMLElement>(
      "[data-field-type-panel]"
    );
    expect(panel).not.toBeNull();
    if (!panel) {
      throw new Error("The panel did not open");
    }
    const view = new DOMWrapper(panel);
    const amount = view.get('input[aria-label="Fee – Amount"]');
    await amount.setValue("-5");
    await view.get("[data-field-type-save]").trigger("click");
    await flushPromises();
    expect(update).not.toHaveBeenCalled();
    // The typed text stays in the panel with its message.
    expect(view.get('[data-slot="field-type-part-error"]').text()).toContain(
      "0"
    );
    expect(document.querySelector("[data-field-type-panel]")).not.toBeNull();
    await amount.setValue("25");
    await view.get("[data-field-type-save]").trigger("click");
    await flushPromises();
    expect(update).toHaveBeenCalledWith("1", { fee: 25 }, expect.anything());
  });
  it.each([
    "F2",
    "7",
  ])("opens a money cell's panel with %s, keeping the value", async (pressed) => {
    const row = reactive<TableRecord>({ id: "1", fee: 10 });
    const column: ColumnDefinition = {
      id: "fee",
      header: "Fee",
      type: "money",
      typeOptions: { currency: "EUR" },
    };
    const context = {
      config: defineTableConfig({
        id: "instance",
        columns: {
          definitions: [column],
          mandatory: [],
          visible: [],
          order: [],
        },
        translations: { namespace: "items", keys: {} },
        table: { allowInlineEdit: true, inlineEdit: { enabled: true } },
      }),
      tableType: "items",
      locale: "en",
      actions: computed(() => ({
        update: vi.fn(async () => ({ success: true })),
      })),
      translations: computed(() => createTranslations("en")),
      getFormConfig: vi.fn(() => undefined),
      getRowId: () => "1",
      refresh: vi.fn(async () => undefined),
    } as unknown as TableContextValue;
    const wrapper = mount(CellRenderer, {
      props: { row, column, value: row.fee },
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
    await wrapper.trigger("keydown", { key: pressed });
    await flushPromises();
    const amount = document.querySelector<HTMLInputElement>(
      '[data-field-type-panel] input[aria-label="Fee – Amount"]'
    );
    expect(amount).not.toBeNull();
    expect(amount?.value).toContain("10");
  });
});
