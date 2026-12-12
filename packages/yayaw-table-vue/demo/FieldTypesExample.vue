<script setup lang="ts">
import { ref } from "vue";
import { Toaster } from "vue-sonner";
import { DataTable, defineTableConfig, type FormConfig, type TableActions, type TableRecord } from "../src";
import {
  createFieldTypeActions,
  fieldTypeColumns,
  fieldTypeLabels,
  fieldTypeRows,
  fieldTypesForm,
  fieldTypesLocale,
  fieldTypeTableOptions,
} from "../../../examples/field-types";

// Every field type in one table: cells, inline editing, the record form and
// bulk editing share one declaration. `&locale=fr` shows it in French.
const locale = fieldTypesLocale(window.location.search);
const labels = fieldTypeLabels(locale);
const rows = ref<TableRecord[]>(fieldTypeRows() as TableRecord[]);
const data: TableRecord[] = fieldTypeRows() as TableRecord[];
const columns = fieldTypeColumns(locale);
const actions = createFieldTypeActions((next) => {
  rows.value = next as TableRecord[];
}) as unknown as TableActions;
const form = fieldTypesForm(locale) as unknown as FormConfig;
const config = defineTableConfig({
  id: "field-types",
  columns: {
    definitions: columns,
    order: columns.map((column) => column.id),
    visible: columns.map((column) => column.id),
    mandatory: ["name"],
  },
  table: fieldTypeTableOptions,
  translations: { namespace: "field-types", keys: { title: labels.title } },
});
</script>
<template>
  <main class="field-types-example">
    <h1>{{ labels.title }}</h1>
    <DataTable :table-type="config.id" :config="config" :data="data" :locale="locale" :get-table-actions="() => actions" :get-form-config="() => form" />
    <pre data-field-types-rows="">{{ JSON.stringify(rows, null, 2) }}</pre>
    <Toaster position="bottom-right" />
  </main>
</template>
<style>
/* Same page as the React preview, so the two editions compare on equal terms. */
body:has(.field-types-example) {
  background: var(--yayaw-background);
  color: var(--yayaw-foreground);
  font-family: system-ui, sans-serif;
}
</style>
<style scoped>
.field-types-example { box-sizing: border-box; max-width: 80rem; margin: auto; padding: 1.5rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; }
.field-types-example h1 { font-size: 1.5rem; line-height: 2rem; font-weight: 600; margin: 0; }
.field-types-example pre { max-height: 16rem; overflow: auto; padding: 0.75rem; border-radius: var(--yayaw-radius); background: var(--yayaw-muted); font-size: 0.75rem; }
</style>
