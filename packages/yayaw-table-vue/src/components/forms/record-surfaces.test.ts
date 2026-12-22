import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, test } from "vitest";
import { computed, defineComponent, h, ref } from "vue";
import { recordSurfacesSuite } from "../../../../../tests/record-surfaces-suite";
import type { RecordDetailsForm } from "../../composables/record-field-form";
import { defineTableConfig } from "../../config";
import { type TableContextValue, tableContextKey } from "../../context";
import type { RecordDetailsConfig } from "../../record-details";
import type { FormFieldContext, TableRecord } from "../../types";
import RecordDetails from "../details/RecordDetails.vue";
import CatalogueForm from "./CatalogueForm.vue";
import RecordForm from "./RecordForm.vue";

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  document.body.replaceChildren();
});
const settle = async () => {
  await flushPromises();
  await new Promise((resolve) => setTimeout(resolve, 60));
  await flushPromises();
};

recordSurfacesSuite(test, {
  act: async (run) => {
    await run();
    await settle();
  },
  openForm: async (surface, { config, record, save }) => {
    const form = config as unknown as RecordDetailsForm;
    if (surface === "standalone") {
      mounted.push(
        mount(RecordForm, {
          props: {
            config: form,
            initialValues: record,
            locale: "en",
            mode: "edit",
            submit: save,
          },
          attachTo: document.body,
        }) as VueWrapper
      );
      await settle();
      return;
    }
    const context = {
      config: defineTableConfig({
        id: "people",
        presentation: "inline",
        columns: { definitions: [], mandatory: [], order: [], visible: [] },
        translations: { keys: {}, namespace: "people" },
      }),
      tableType: "people",
      form: ref({ open: true, mode: "edit", row: record, formType: "people" }),
      getFormConfig: (_type: string, context: FormFieldContext) =>
        typeof form === "function" ? form(context) : form,
      actions: computed(() => ({
        update: async (_id: string, patch: TableRecord) => await save(patch),
      })),
      getRowId: () => "one",
      refresh: async () => undefined,
      translations: computed(() => ({})),
      locale: "en",
      status: ref(),
    } as unknown as TableContextValue;
    mounted.push(
      mount(CatalogueForm, {
        global: { provide: { [tableContextKey as symbol]: context } },
        attachTo: document.body,
      }) as VueWrapper
    );
    await settle();
  },
  openDetails: async ({ actionsTarget, details, form, record, save }) => {
    const Host = defineComponent(() => {
      const row = ref<TableRecord>(record);
      return () =>
        h(
          RecordDetails,
          {
            actionsTarget,
            canEdit: true,
            config: details as unknown as RecordDetailsConfig,
            form: form as unknown as RecordDetailsForm,
            locale: "en",
            row: row.value,
            savePatch: (patch: TableRecord) => save(patch),
            onSaved: (patch: TableRecord) => {
              row.value = { ...row.value, ...patch };
            },
          },
          {
            "detail-owner": ({ value }: { value: unknown }) =>
              h("a", { href: "/owner" }, String(value)),
          }
        );
    });
    mounted.push(mount(Host, { attachTo: document.body }) as VueWrapper);
    await settle();
  },
});
