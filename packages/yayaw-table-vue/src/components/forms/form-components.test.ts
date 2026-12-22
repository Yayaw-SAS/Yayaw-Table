import {
  DOMWrapper,
  flushPromises,
  mount,
  type VueWrapper,
} from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, reactive, ref } from "vue";
import { z } from "zod";
import { defineTableConfig } from "../../config";
import { type TableContextValue, tableContextKey } from "../../context";
import { createTranslations } from "../../translations";
import type {
  FormConfig,
  FormFieldContext,
  FormFieldDefinition,
  SelectOption,
  TableRecord,
} from "../../types";
import CatalogueForm from "./CatalogueForm.vue";
import CollectionField from "./CollectionField.vue";
import DynamicField from "./DynamicField.vue";
import FieldSelect from "./FieldSelect.vue";

// Popup geometry is browser-tested; jsdom cannot settle Floating UI's positioning loop.
const comboboxContentStub = { template: '<div role="listbox"><slot /></div>' };
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  document.body.replaceChildren();
  vi.useRealTimers();
});
const track = <T extends VueWrapper>(wrapper: T): T => {
  mounted.push(wrapper);
  return wrapper;
};
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const fieldContext = (values: TableRecord = {}): FormFieldContext => ({
  mode: "edit",
  tableType: "items",
  tableId: "instance",
  values,
});

const mountForm = (
  config: FormConfig,
  row: TableRecord = {},
  update = vi.fn(async (_id: string, _values: TableRecord) => ({
    success: true,
  }))
) => {
  const form = ref({
    open: true,
    mode: "edit" as const,
    row,
    formType: "item-form",
  });
  const context = {
    config: defineTableConfig({
      id: "instance",
      columns: { definitions: [], mandatory: [], order: [], visible: [] },
      translations: { keys: {}, namespace: "table" },
    }),
    tableType: "items",
    form,
    getFormConfig: vi.fn(() => config),
    actions: computed(() => ({ update })),
    getRowId: () => "1",
    refresh: vi.fn(async () => undefined),
    translations: computed(() => ({ create: "Create", edit: "Edit" })),
    locale: "fr",
    status: ref(),
  } as unknown as TableContextValue;
  const wrapper = track(
    mount(CatalogueForm, {
      global: {
        provide: { [tableContextKey as symbol]: context },
        stubs: {
          DialogPortal: { template: "<div><slot /></div>" },
          ComboboxContent: comboboxContentStub,
          ComboboxPortal: { template: "<div><slot /></div>" },
        },
      },
      attachTo: document.body,
    })
  );
  return { wrapper, form, update, context };
};

describe("catalogue form", () => {
  it("rejects invalid and incomplete location drafts before accepting corrected coordinates", async () => {
    const { wrapper, update } = mountForm(
      {
        id: "item-form",
        fields: [{ name: "site", label: "Site", type: "location" }],
      },
      { site: { lat: 48.8566, lng: 2.3522 } }
    );
    await flushPromises();
    const latitude = wrapper.get<HTMLInputElement>('input[id$="-lat"]');
    await latitude.setValue("91");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(update).not.toHaveBeenCalled();
    expect(latitude.element.value).toBe("91");
    await latitude.setValue("");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(update).not.toHaveBeenCalled();
    await latitude.setValue("49");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(update).toHaveBeenCalledWith(
      "1",
      { site: { lat: 49, lng: 2.3522 } },
      expect.anything()
    );
  });

  it.each([
    false,
    true,
  ])("clears optional locations and rejects required empty locations (%s)", async (required) => {
    const { wrapper, update } = mountForm(
      {
        id: "item-form",
        fields: [{ name: "site", label: "Site", type: "location", required }],
      },
      { site: { lat: 48.8566, lng: 2.3522 } }
    );
    await flushPromises();
    await wrapper.get('input[id$="-lat"]').setValue("91");
    const clear = wrapper
      .findAll("button")
      .find((item) => item.text() === "Effacer");
    expect(clear).toBeDefined();
    await clear?.trigger("click");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    if (required) {
      expect(update).not.toHaveBeenCalled();
    } else {
      expect(update).toHaveBeenCalledWith(
        "1",
        { site: null },
        expect.anything()
      );
    }
  });

  it("uses transformed values and blocks duplicate submissions during async validation", async () => {
    const gate = deferred<string>();
    const config: FormConfig = {
      id: "item-form",
      fields: [
        {
          name: "name",
          label: "Name",
          type: "text",
          schema: z.string().transform(() => gate.promise),
        },
      ],
    };
    const { wrapper, update } = mountForm(config, { name: "draft" });
    await flushPromises();
    await wrapper.get("form").trigger("submit");
    await wrapper.get("form").trigger("submit");
    expect(update).not.toHaveBeenCalled();
    gate.resolve("normalized");
    await flushPromises();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      "1",
      { name: "normalized" },
      { row: { name: "draft" } }
    );
  });

  it("preserves failed drafts and exposes server field errors", async () => {
    const config: FormConfig = {
      id: "item-form",
      fields: [{ name: "name", label: "Name", type: "text" }],
    };
    const update = vi.fn(async () => ({
      success: false,
      error: "Not saved",
      fieldErrors: { name: "Already exists" },
    }));
    const { wrapper, form } = mountForm(config, { name: "Alpha" }, update);
    await flushPromises();
    await wrapper.get('[data-field-name="name"] input').setValue("Beta");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Already exists");
    expect(wrapper.get("input").element.value).toBe("Beta");
    expect(form.value.open).toBe(true);
  });

  it("loads complete edit values and does not allow saving after load failure", async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce({ name: "Loaded", relations: [1] });
    const { wrapper, update } = mountForm({
      id: "item-form",
      fields: [{ name: "name", label: "Name", type: "text" }],
      loadInitialValues: loader,
    });
    await flushPromises();
    await wrapper.get("form").trigger("submit");
    expect(update).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Unavailable");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Retry")
      ?.trigger("click");
    await flushPromises();
    expect(wrapper.get("input").element.value).toBe("Loaded");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(update).toHaveBeenCalledWith(
      "1",
      {
        name: "Loaded",
        relations: [1],
      },
      { row: {} }
    );
  });

  it("resets drafts when switching rows and ignores stale initial data", async () => {
    const first = deferred<TableRecord>();
    const { wrapper, form } = mountForm(
      {
        id: "item-form",
        fields: [{ name: "name", label: "Name", type: "text" }],
        loadInitialValues: (row) =>
          row?.id === "1" ? first.promise : { name: "Second" },
      },
      { id: "1" }
    );
    form.value = { ...form.value, row: { id: "2" } };
    await flushPromises();
    first.resolve({ name: "Stale" });
    await flushPromises();
    expect(wrapper.get("input").element.value).toBe("Second");
  });

  it("keeps instance identity separate from the form and resource types", async () => {
    const { context } = mountForm({ id: "item-form", fields: [] });
    await flushPromises();
    expect(context.getFormConfig).toHaveBeenCalledWith(
      "item-form",
      expect.objectContaining({
        locale: "fr",
        tableId: "instance",
        tableType: "items",
        translations: { create: "Create", edit: "Edit" },
      })
    );
  });
});

describe("field controls", () => {
  it("has unique IDs and a real custom blur/sibling binding", async () => {
    const touchField = vi.fn();
    const setFieldValue = vi.fn();
    const context = {
      ...fieldContext({ other: "old" }),
      touchField,
      setFieldValue,
    };
    const field: FormFieldDefinition = {
      name: "name",
      label: "Name",
      type: "custom",
      renderField: ({ field, form }) =>
        h(
          "button",
          {
            onClick: () => {
              field.handleBlur();
              form.setFieldValue("other", "new");
            },
          },
          "Change"
        ),
    };
    const host = track(
      mount(
        defineComponent({
          setup: () => () =>
            h("div", [
              h(DynamicField, { field, context, modelValue: "" }),
              h(DynamicField, {
                field: { ...field, type: "text" },
                context,
                modelValue: "",
              }),
            ]),
        })
      )
    );
    const [first, second] = host.findAllComponents(DynamicField);
    if (!(first && second)) {
      throw new Error("Missing field instances");
    }
    expect(first.get("label").attributes("for")).not.toBe(
      second.get("label").attributes("for")
    );
    await first.get("button").trigger("click");
    expect(touchField).toHaveBeenCalledWith("name");
    expect(setFieldValue).toHaveBeenCalledWith("other", "new");
    expect(context.values.other).toBe("old");
  });

  it("reloads options only for declared dependencies and preserves numeric IDs", async () => {
    const loader = vi.fn(async () => [
      { label: "One", value: 1 },
      { label: "Two", value: 2 },
    ]);
    const field: FormFieldDefinition = {
      name: "relation",
      label: "Relation",
      type: "select",
      options: loader,
      optionDependencies: ["parent"],
    };
    const wrapper = track(
      mount(DynamicField, {
        props: {
          field,
          context: fieldContext({ parent: 1, name: "before" }),
          modelValue: 1,
        },
      })
    );
    await flushPromises();
    await wrapper.setProps({
      context: fieldContext({ parent: 1, name: "after" }),
    });
    await flushPromises();
    expect(loader).toHaveBeenCalledTimes(1);
    // The table's dropdown keeps typed option values (not strings).
    wrapper.getComponent(FieldSelect).vm.$emit("update:modelValue", 2);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([2]);
    expect(
      wrapper.get('[data-slot="select-trigger"]').attributes("aria-labelledby")
    ).toBe(wrapper.get("label").attributes("id"));
    await wrapper.setProps({ context: fieldContext({ parent: 2 }) });
    await flushPromises();
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("debounces searched options, preserves selected labels and ignores stale results", async () => {
    vi.useFakeTimers();
    const first = deferred<SelectOption[]>();
    const searchOptions = vi.fn((query: string) =>
      query === "first"
        ? first.promise
        : Promise.resolve([{ value: 2, label: "Second" }])
    );
    const wrapper = track(
      mount(DynamicField, {
        attachTo: document.body,
        global: {
          stubs: {
            ComboboxContent: comboboxContentStub,
            ComboboxPortal: { template: "<div><slot /></div>" },
          },
        },
        props: {
          field: {
            name: "relation",
            label: "Relation",
            type: "select",
            searchOptions,
            resolveOptions: async () => [{ value: 42, label: "Selected" }],
            searchDebounceMs: 10,
          },
          context: fieldContext(),
          modelValue: 42,
        },
      })
    );
    await flushPromises();
    expect(searchOptions).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Selected");
    await wrapper.get("[data-searchable-field]").trigger("click");
    await flushPromises();
    const list = new DOMWrapper(document.body);
    await list.get(".yayaw-field-combobox-search").setValue("first");
    await vi.advanceTimersByTimeAsync(10);
    await list.get(".yayaw-field-combobox-search").setValue("second");
    await vi.advanceTimersByTimeAsync(10);
    first.resolve([{ value: 1, label: "Stale" }]);
    await flushPromises();
    expect(list.text()).toContain("Second");
    expect(list.text()).not.toContain("Stale");
    expect(wrapper.text()).toContain("Selected");
  });

  it("retains a selected search result after clearing the query", async () => {
    vi.useFakeTimers();
    const wrapper = track(
      mount(DynamicField, {
        attachTo: document.body,
        global: {
          stubs: {
            ComboboxContent: comboboxContentStub,
            ComboboxPortal: { template: "<div><slot /></div>" },
          },
        },
        props: {
          field: {
            name: "relation",
            label: "Relation",
            type: "select",
            searchDebounceMs: 10,
            searchOptions: async () => [{ value: 7, label: "Selected result" }],
          },
          context: fieldContext(),
          modelValue: "",
        },
      })
    );
    await flushPromises();
    await wrapper.get("[data-searchable-field]").trigger("click");
    await flushPromises();
    const list = new DOMWrapper(document.body);
    await list.get(".yayaw-field-combobox-search").setValue("selected");
    await vi.advanceTimersByTimeAsync(10);
    await wrapper.setProps({ modelValue: 7 });
    await list.get(".yayaw-field-combobox-search").setValue("");
    expect(wrapper.get("[data-searchable-field]").text()).toContain(
      "Selected result"
    );
    expect(wrapper.text()).toContain("Selected result");
    await wrapper.setProps({
      field: { ...wrapper.props("field"), disabled: true },
    });
    expect(wrapper.get("[data-searchable-field]").text()).toContain(
      "Selected result"
    );
  });

  it("does not fetch hidden options and reports loader errors", async () => {
    const loader = vi.fn().mockRejectedValue(new Error("Options unavailable"));
    const field: FormFieldDefinition = {
      name: "relation",
      label: "Relation",
      type: "select",
      hidden: true,
      options: loader,
    };
    const wrapper = track(
      mount(DynamicField, {
        props: { field, context: fieldContext(), modelValue: "" },
      })
    );
    await flushPromises();
    expect(loader).not.toHaveBeenCalled();
    await wrapper.setProps({ field: { ...field, hidden: false } });
    await flushPromises();
    expect(wrapper.text()).toContain("Options unavailable");
  });

  it("does not create a fake relation ID when persistence fails", async () => {
    const createOption = vi
      .fn()
      .mockRejectedValueOnce(new Error("Create failed"))
      .mockResolvedValueOnce({ value: 7, label: "New" });
    const wrapper = track(
      mount(DynamicField, {
        props: {
          field: {
            name: "relation",
            label: "Relation",
            type: "select-with-add-new",
            createOption,
          },
          context: fieldContext(),
          modelValue: "",
        },
      })
    );
    await wrapper
      .findAll("button")
      .find((button) => button.text().includes("Add"))
      ?.trigger("click");
    await wrapper.get("input").setValue("New");
    await wrapper.get('[aria-label="Create option"]').trigger("click");
    await flushPromises();
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    expect(wrapper.text()).toContain("Create failed");
    await wrapper.get('[aria-label="Create option"]').trigger("click");
    await flushPromises();
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([7]);
  });

  it("renders a declarative table picker and preserves typed selections", async () => {
    const pickerConfig = defineTableConfig({
      id: "media-picker",
      columns: {
        definitions: [{ id: "name", header: "Name", type: "text" }],
        mandatory: ["name"],
        order: ["select", "name"],
        visible: ["name"],
      },
      table: {
        enableViews: false,
        showToolbarHeader: false,
      },
      translations: { keys: { title: "Media" }, namespace: "media" },
    });
    const wrapper = track(
      mount(DynamicField, {
        props: {
          field: {
            name: "mediaIds",
            label: "Media",
            type: "tablePicker",
            tablePicker: {
              // Linked records are the default; this test drives the table itself.
              display: "table",
              tableType: "media-picker",
              config: pickerConfig,
              data: [
                { id: 1, name: "Alpha" },
                { id: 2, name: "Beta" },
              ],
              parseValue: Number,
            },
          },
          context: {
            ...fieldContext(),
            locale: "fr",
            translations: createTranslations("fr"),
          },
          modelValue: [1],
        },
      })
    );
    await vi.dynamicImportSettled();
    await flushPromises();

    expect(wrapper.find(".yayaw-table-picker").exists()).toBe(true);
    expect(wrapper.get('input[type="search"]').attributes("placeholder")).toBe(
      "Rechercher…"
    );
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    expect(
      (checkboxes[0]?.element as HTMLInputElement | undefined)?.checked
    ).toBe(true);
    await checkboxes[1]?.setValue(true);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([[1, 2]]);

    await wrapper.setProps({ modelValue: [1, 2] });
    await wrapper.get('input[type="search"]').setValue("Beta");
    await wrapper.get('input[type="search"]').setValue("");
    expect(
      (
        wrapper.findAll('tbody input[type="checkbox"]')[0]?.element as
          | HTMLInputElement
          | undefined
      )?.checked
    ).toBe(true);
  });

  it("disables selection in a disabled table picker", async () => {
    const wrapper = track(
      mount(DynamicField, {
        props: {
          field: {
            name: "itemIds",
            label: "Items",
            type: "tablePicker",
            disabled: true,
            tablePicker: {
              display: "table",
              tableType: "item-picker",
              config: defineTableConfig({
                id: "item-picker",
                columns: {
                  definitions: [{ id: "name", header: "Name" }],
                  mandatory: ["name"],
                  order: ["select", "name"],
                  visible: ["name"],
                },
                translations: { keys: {}, namespace: "items" },
              }),
              data: [{ id: "1", name: "Alpha" }],
            },
          },
          context: fieldContext(),
          modelValue: [],
        },
      })
    );
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(
      wrapper.get('tbody input[type="checkbox"]').attributes("disabled")
    ).toBeDefined();
  });
});

describe("collection editor", () => {
  const field: FormFieldDefinition = {
    name: "entries",
    label: "Entries",
    type: "collection",
    columns: [{ id: "name", header: "Name" }],
    itemFields: [
      {
        name: "name",
        label: "Name",
        type: "text",
        schema: z.string().trim().min(1),
      },
    ],
  };
  it("renders summary columns and isolates a cancelable item draft", async () => {
    const items = reactive([{ name: "Alpha" }]);
    const wrapper = track(
      mount(CollectionField, {
        props: {
          field,
          modelValue: items,
          context: fieldContext(),
          path: "entries",
        },
        global: {
          stubs: { DialogPortal: { template: "<div><slot /></div>" } },
        },
        attachTo: document.body,
      })
    );
    expect(wrapper.get("th").text()).toBe("Name");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Edit")
      ?.trigger("click");
    await flushPromises();
    await wrapper.get("input").setValue("Changed");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Cancel")
      ?.trigger("click");
    expect(items[0]?.name).toBe("Alpha");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  it("validates and normalizes the item before replacing it", async () => {
    const wrapper = track(
      mount(CollectionField, {
        props: {
          field,
          modelValue: [{ name: "Alpha" }],
          context: fieldContext(),
          path: "entries",
        },
        global: {
          stubs: { DialogPortal: { template: "<div><slot /></div>" } },
        },
        attachTo: document.body,
      })
    );
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Edit")
      ?.trigger("click");
    await flushPromises();
    await wrapper.get("input").setValue("");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Save item")
      ?.trigger("click");
    await flushPromises();
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    await wrapper.get("input").setValue(" Beta ");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Save item")
      ?.trigger("click");
    await flushPromises();
    expect(
      wrapper.emitted("update:modelValue")?.at(-1),
      wrapper.html()
    ).toEqual([[{ name: "Beta" }]]);
  });

  it("disables every structural action in a disabled collection", () => {
    const wrapper = track(
      mount(CollectionField, {
        props: {
          field,
          modelValue: [{ name: "Alpha" }],
          context: fieldContext(),
          path: "entries",
          disabled: true,
        },
      })
    );
    expect(
      wrapper
        .findAll("button")
        .every((button) => button.attributes("disabled") !== undefined)
    ).toBe(true);
  });
});

it("inherits translated collection controls from the enclosing table", async () => {
  const wrapper = track(
    mount(CollectionField, {
      props: {
        field: {
          name: "items",
          label: "Éléments",
          type: "collection",
          collectionMode: "dialog",
          itemFields: [{ name: "name", label: "Nom", type: "text" }],
        },
        modelValue: [{ name: "Alpha" }],
        context: fieldContext(),
        path: "items",
      },
      global: {
        provide: {
          [tableContextKey as symbol]: {
            translations: computed(() => createTranslations("fr")),
          },
        },
        stubs: { DialogPortal: { template: "<div><slot /></div>" } },
      },
      attachTo: document.body,
    })
  );
  expect(wrapper.find('[aria-label="Supprimer l’élément"]').exists()).toBe(
    true
  );
  const addButton = wrapper
    .findAll("button")
    .find((button) => button.text().includes("Ajouter un élément"));
  expect(addButton).toBeDefined();
  await addButton?.trigger("click");
  await flushPromises();
  expect(wrapper.get('[role="dialog"]').text()).toContain("Ajouter Éléments");
  expect(wrapper.find('[aria-label="Fermer"]').exists()).toBe(true);
  expect(wrapper.text()).toContain("Enregistrer l’élément");
  await wrapper
    .findAll("button")
    .find((button) => button.text() === "Annuler")
    ?.trigger("click");
  await flushPromises();
  expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
  expect(wrapper.emitted("update:modelValue")).toBeUndefined();
});

it("keeps an incomplete JSON form draft visible and blocks submission until corrected", async () => {
  const { wrapper, update } = mountForm(
    {
      id: "json",
      fields: [{ name: "payload", label: "Payload", type: "json" }],
    },
    { payload: { enabled: false } }
  );
  await flushPromises();
  expect(
    (wrapper.get("textarea").element as HTMLTextAreaElement).value
  ).toContain('"enabled": false');
  await wrapper.get("textarea").setValue("{ incomplete");
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(update).not.toHaveBeenCalled();
  expect(wrapper.text()).toContain("expected valid JSON");
  expect((wrapper.get("textarea").element as HTMLTextAreaElement).value).toBe(
    "{ incomplete"
  );
  await wrapper.get("textarea").setValue('{"enabled":true}');
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(update).toHaveBeenCalledWith(
    "1",
    { payload: { enabled: true } },
    { row: { payload: { enabled: false } } }
  );
});

it("composes translated blocks and async actions while preserving field validation and submission", async () => {
  const gate = deferred<void>();
  let calls = 0;
  const { wrapper, update } = mountForm(
    {
      id: "layout",
      translations: {
        namespace: "layout",
        keys: { note: "Reviewed information" },
      },
      fields: [
        { name: "name", label: "Name", type: "text", required: true },
        { name: "amount", label: "Amount", type: "number" },
      ],
      blocks: [
        {
          type: "section",
          id: "details",
          columns: 2,
          blocks: [
            { type: "field", name: "name" },
            { type: "field", name: "name" },
            { type: "field", name: "unknown" },
            {
              type: "content",
              id: "note",
              text: "Fallback",
              textKey: "note",
              span: "full",
            },
            {
              type: "custom",
              id: "preview",
              render: ({ values }) =>
                h("output", String(values?.name || "Empty")),
            },
          ],
        },
        {
          type: "actions",
          id: "tools",
          actions: [
            {
              id: "enrich",
              label: "Enrich",
              validate: true,
              onClick: async (ctx) => {
                calls++;
                if (calls === 1) {
                  throw new Error("Try again");
                }
                await gate.promise;
                ctx.setFieldValue("name", "Enriched");
              },
            },
          ],
        },
      ],
    },
    { name: "", amount: 7 }
  );
  await flushPromises();
  expect(wrapper.findAll('[data-field-name="name"] input')).toHaveLength(1);
  expect(wrapper.text()).toContain("Reviewed information");
  expect(wrapper.find('[data-form-columns="2"]').exists()).toBe(true);
  expect(wrapper.find('[data-form-block="field-amount"]').exists()).toBe(true);
  const button = wrapper.get('[data-form-block="tools"] button');
  await button.trigger("click");
  await flushPromises();
  expect(calls).toBe(0);
  // The table is in French and its translations have no `form.required`:
  // the field kit's French message replaces the English fallback.
  expect(wrapper.text()).toContain("Name est obligatoire");
  await wrapper.get('[data-field-name="name"] input').setValue("Draft");
  await flushPromises();
  expect(wrapper.get("output").text()).toBe("Draft");
  await button.trigger("click");
  await flushPromises();
  expect(wrapper.text()).toContain("Try again");
  await button.trigger("click");
  await button.trigger("click");
  await flushPromises();
  expect(calls).toBe(2);
  expect(button.attributes("disabled")).toBeDefined();
  expect(update).not.toHaveBeenCalled();
  gate.resolve();
  await flushPromises();
  expect(button.attributes("disabled")).toBeUndefined();
  expect(wrapper.get("output").text()).toBe("Enriched");
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(update).toHaveBeenCalledWith(
    "1",
    { name: "Enriched", amount: 7 },
    { row: { name: "", amount: 7 } }
  );
});

it("aborts a custom action on unmount and ignores late writes", async () => {
  const gate = deferred<void>();
  let signal: AbortSignal | undefined;
  let liveValues: TableRecord | undefined;
  const { wrapper } = mountForm(
    {
      id: "abort",
      fields: [{ name: "name", label: "Name", type: "text" }],
      blocks: [
        {
          type: "custom",
          id: "preview",
          render: ({ values }) => {
            liveValues = values;
            return null;
          },
        },
        {
          type: "actions",
          id: "tools",
          actions: [
            {
              id: "load",
              label: "Load",
              onClick: async (ctx, currentSignal) => {
                signal = currentSignal;
                await gate.promise;
                ctx.setFieldValue("name", "Late");
              },
            },
          ],
        },
      ],
    },
    { name: "Draft" }
  );
  await flushPromises();
  await wrapper.get('[data-form-block="tools"] button').trigger("click");
  wrapper.unmount();
  expect(signal?.aborted).toBe(true);
  gate.resolve();
  await flushPromises();
  expect(liveValues?.name).toBe("Draft");
});

describe("searchable option fields", () => {
  const options: SelectOption[] = [
    { label: "France", value: 1 },
    { label: "Belgique", value: 2 },
    { label: "Allemagne", value: 3 },
  ];
  const mountSearchable = (
    type: "select" | "multiSelect",
    modelValue: unknown
  ) =>
    track(
      mount(DynamicField, {
        props: {
          field: {
            name: "country",
            label: "Country",
            type,
            options,
            searchable: true,
          },
          context: fieldContext(),
          modelValue,
        },
      })
    );

  // Opening, typing and picking run in a real browser: e2e/searchable-fields.spec.ts.
  it("renders a combobox, not a checkbox list", () => {
    const wrapper = mountSearchable("multiSelect", []);
    expect(wrapper.find('[role="checkbox"]').exists()).toBe(false);
    expect(wrapper.get("[data-searchable-field]").attributes("role")).toBe(
      "combobox"
    );
  });

  it("shows several picks as removable chips", async () => {
    const wrapper = mountSearchable("multiSelect", [1, 3]);
    expect(wrapper.get("[data-searchable-field]").text()).toBe("");
    expect(wrapper.findAll(".yayaw-fx-picks .yayaw-fx-pick")).toHaveLength(2);
    await wrapper.get('button[aria-label="Remove France"]').trigger("click");
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([[3]]);
  });

  it("clears a single pick", async () => {
    const wrapper = mountSearchable("select", 2);
    expect(wrapper.get("[data-searchable-field]").text()).toContain("Belgique");
    await wrapper.get('button[aria-label="Remove Belgique"]').trigger("click");
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([null]);
  });
});

it.each([
  "select",
  "multiSelect",
] as const)("searches and saves a remote %s option through the form", async (type) => {
  vi.useFakeTimers();
  const response = deferred<SelectOption[]>();
  const searchOptions = vi.fn(() => response.promise);
  const resolveOptions = vi.fn(async () => [
    { value: 42, label: "Existing selection" },
  ]);
  const initialValue = type === "multiSelect" ? [42] : 42;
  const { wrapper, update } = mountForm(
    {
      id: "remote-options",
      fields: [
        {
          name: "relation",
          label: "Relation",
          type,
          searchOptions,
          resolveOptions,
          searchMinLength: 3,
          searchDebounceMs: 25,
        },
      ],
    },
    { relation: initialValue }
  );
  await flushPromises();
  expect(wrapper.text()).toContain("Existing selection");
  expect(wrapper.find('input[type="search"]').exists()).toBe(false);
  expect(wrapper.find('[role="checkbox"]').exists()).toBe(false);
  await wrapper.get("[data-searchable-field]").trigger("click");
  const list = new DOMWrapper(document.body);
  const search = list.get(".yayaw-field-combobox-search");
  await search.setValue("ab");
  await vi.advanceTimersByTimeAsync(30);
  expect(searchOptions).not.toHaveBeenCalled();
  await search.setValue("lookup-key");
  await vi.advanceTimersByTimeAsync(24);
  expect(searchOptions).not.toHaveBeenCalled();
  expect(list.text()).toContain("Chargement…");
  await vi.advanceTimersByTimeAsync(1);
  expect(searchOptions).toHaveBeenCalledWith(
    "lookup-key",
    expect.objectContaining({ values: { relation: initialValue } }),
    expect.any(AbortSignal)
  );
  response.resolve([{ value: 7, label: "Server result" }]);
  await flushPromises();
  const option = list
    .findAll('[role="option"]')
    .find((option) => option.text().includes("Server result"));
  expect(option).toBeDefined();
  if (option) {
    option.element.scrollIntoView = vi.fn();
  }
  await option?.trigger("click");
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(update).toHaveBeenCalledWith(
    "1",
    { relation: type === "multiSelect" ? [42, 7] : 7 },
    { row: { relation: initialValue } }
  );
});

it("shows search and creation failures inside the remote list and retries without storing fake IDs", async () => {
  vi.useFakeTimers();
  const searchOptions = vi
    .fn()
    .mockRejectedValueOnce(new Error("Search unavailable"))
    .mockResolvedValue([]);
  const createOption = vi
    .fn()
    .mockRejectedValueOnce(new Error("Creation unavailable"))
    .mockResolvedValueOnce({ value: 9, label: "New tag" });
  const wrapper = track(
    mount(DynamicField, {
      attachTo: document.body,
      global: {
        stubs: {
          ComboboxContent: comboboxContentStub,
          ComboboxPortal: { template: "<div><slot /></div>" },
        },
      },
      props: {
        field: {
          name: "tag",
          label: "Tag",
          type: "select",
          searchOptions,
          createOption,
          searchDebounceMs: 10,
        },
        context: fieldContext(),
        modelValue: null,
      },
    })
  );
  await flushPromises();
  await wrapper.get("[data-searchable-field]").trigger("click");
  const list = new DOMWrapper(document.body);
  await list.get(".yayaw-field-combobox-search").setValue("New tag");
  await vi.advanceTimersByTimeAsync(10);
  expect(list.get('[role="alert"]').text()).toContain("Search unavailable");
  expect(list.findAll('[role="option"]')).toHaveLength(0);
  await list.get('[role="alert"] button').trigger("click");
  await vi.advanceTimersByTimeAsync(10);
  const create = () =>
    list
      .findAll('[role="option"]')
      .find((option) => option.text().includes('Create "New tag"'));
  await create()?.trigger("click");
  await flushPromises();
  expect(list.get('[role="alert"]').text()).toContain("Creation unavailable");
  expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  await create()?.trigger("click");
  await flushPromises();
  expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([9]);
});
