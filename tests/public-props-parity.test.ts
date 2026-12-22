import { expect, it } from "bun:test";
import { readFile } from "node:fs/promises";
import { reactProps, vueProps } from "./public-props";

/**
 * React and Vue are one product: a prop added to a public component in one
 * edition fails here until the other has it. A framework-native difference is
 * listed with its equivalent; there is no list of accepted gaps.
 */
const REACT = "src/components/ui/yayaw-table/components";
const VUE = "packages/yayaw-table-vue/src/components";
/** React's app client is a prop; Vue finds the app's own. */
const APP_CLIENT = "the app's Vue Query client, or a private one";

interface Pair {
  name: string;
  react: [path: string, name: string];
  vue: string;
  /** React prop → what Vue offers: a prop, `slot:<name in the template>`, or a sentence. */
  equivalents: Record<string, string>;
  /** Vue-only props → what React offers instead. */
  vueOnly: Record<string, string>;
}

const pairs: Pair[] = [
  {
    name: "RecordForm",
    react: ["forms/record-form.tsx", "RecordFormProps"],
    vue: "forms/RecordForm.vue",
    equivalents: {
      onSubmit: "submit",
      onSavePatch: "savePatch",
      header: "backLabel",
      queryClient: APP_CLIENT,
    },
    vueOnly: {
      onBack: "the way back is a button in `header`",
      onBusy: "`onSubmit` is the host's: it knows when it runs",
    },
  },
  {
    name: "RecordDetails",
    react: ["details/record-details.tsx", "RecordDetailsProps"],
    vue: "details/RecordDetails.vue",
    equivalents: {
      canEditField: "fieldEditable",
      editor: "slot:editor",
      fieldEditor: "form",
      onSavePatch: "savePatch",
      queryClient: APP_CLIENT,
      renderField: "slot:fieldSlot(field.id)",
      renderSection: "slot:customSlot(item.section.id) ?? 'record-section'",
    },
    vueOnly: {
      canEdit: "leave out `onEdit` or `onSavePatch`",
      canDelete: "leave out `onDelete`",
      editing: "pass `editor`",
    },
  },
  {
    name: "DataTable",
    react: ["data-table.tsx", "DataTable"],
    vue: "YayawDataTable.vue",
    equivalents: {
      TitleComponent: "slot:table-title",
      DescriptionComponent: "slot:table-description",
      children: "slots",
      columnsConfig: "config",
      emptyState: "`table.emptyState` of the configuration, as in React",
      onRowSelectionStateChange: "onRowSelectionChange",
      tableConfig: "config",
    },
    vueOnly: {
      config: "`getTableConfig`",
      data: "`initialData`, or a local `actions.list`",
      serverPrefetch: "a server component prefetches the first page",
      syncUrl: "`table.syncUrl` of the configuration",
      urlSearch: "the nuqs adapter reads the request",
    },
  },
];

for (const pair of pairs) {
  it(`${pair.name}: every React prop has its Vue counterpart, and the reverse`, () => {
    const react = reactProps(`${REACT}/${pair.react[0]}`, pair.react[1]);
    const vue = vueProps(`${VUE}/${pair.vue}`);
    expect(
      react.filter(
        (prop) => !(vue.props.includes(prop) || pair.equivalents[prop])
      ),
      "React only: add them to Vue"
    ).toEqual([]);
    expect(
      vue.props.filter(
        (prop) =>
          !(
            react.includes(prop) ||
            pair.vueOnly[prop] ||
            Object.values(pair.equivalents).includes(prop)
          )
      ),
      "Vue only: add them to React"
    ).toEqual([]);
    // The list itself stays true: no equivalent for a prop that is gone, or to a slot that is.
    for (const [prop, target] of Object.entries(pair.equivalents)) {
      expect(react).toContain(prop);
      if (target.startsWith("slot:")) {
        expect(vue.slots).toContain(target.slice("slot:".length));
      } else if (WORD.test(target) && target !== "slots") {
        expect(vue.props).toContain(target);
      }
    }
    for (const prop of Object.keys(pair.vueOnly)) {
      expect(vue.props).toContain(prop);
    }
  });
}

const WORD = /^\w+$/;
const FORM_TYPES = {
  react: "src/components/ui/yayaw-table/components/forms/types.ts",
  vue: "packages/yayaw-table-vue/src/types.ts",
};
it.each([
  "FormConfig",
  "FormSectionDefinition",
])("%s: both editions declare the same form options", (name) => {
  expect(reactProps(FORM_TYPES.vue, name)).toEqual(
    reactProps(FORM_TYPES.react, name)
  );
});

/** The form components that draw fields: only the shared body may, so an option never works in one form alone. */
it("draws the sections of every Vue form in one component", async () => {
  for (const form of ["CatalogueForm", "RecordForm"]) {
    const source = await readFile(`${VUE}/forms/${form}.vue`, "utf8");
    expect(source).toContain("<FormSections");
    expect(source).not.toContain("<FormFieldFrame");
  }
});
