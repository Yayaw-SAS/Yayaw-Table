<script setup lang="ts">
// The record form outside a table: the same settings as the React example.
import { ref } from "vue";
import RecordForm from "../src/components/forms/RecordForm.vue";
import type { FormConfig, TableRecord } from "../src/types";
import {
  companyOptions,
  createCompany,
  recordFormDemoFields,
  recordFormDemoParams,
  recordFormDemoRecord,
  recordFormDemoSteps,
  similarCompanies,
} from "../../../examples/record-form-demo";

/** `?example=record-form` (`&steps=1` a wizard, `&mode=edit` auto-save, `&create=denied`, `&lang=fr`). */
const params = recordFormDemoParams(window.location.search);
document.documentElement.lang = params.locale;
const SAVE_DELAY_MS = 300;
const wait = () => new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS));
const config: FormConfig = {
  id: "projects",
  createAnother: !params.edit,
  saveMode: params.edit ? "auto" : "explicit",
  steps: params.steps ? recordFormDemoSteps : undefined,
  fields: [
    ...recordFormDemoFields.slice(0, 5),
    {
      name: "company",
      label: "Company",
      type: "select",
      section: "Client",
      options: companyOptions(),
      create: {
        canCreate: !params.denied,
        itemLabel: "company",
        findSimilar: (label: string) => similarCompanies(label),
        onCreate: async ({ label }: { label: string }) => {
          await wait();
          return createCompany(label);
        },
      },
    },
    ...recordFormDemoFields.slice(5),
  ],
};
const saved = ref<TableRecord>();
const submit = async (values: TableRecord) => {
  await wait();
  saved.value = values;
  return { success: true };
};
const savePatch = async (patch: TableRecord) => {
  await wait();
  saved.value = { ...saved.value, ...patch };
  return { success: true };
};
</script>

<template>
  <main class="record-form-example">
    <header>
      <h1>Record form</h1>
      <p class="record-form-example-note"><code>RecordForm</code> outside a table, with the form experience.</p>
    </header>
    <RecordForm
      :config="config"
      :initial-values="params.edit ? recordFormDemoRecord : undefined"
      :locale="params.locale"
      :mode="params.edit ? 'edit' : 'create'"
      :submit="submit"
      :save-patch="savePatch"
      :title="params.edit ? 'Edit project' : 'New project'"
    />
    <section v-if="saved" class="record-form-example-result" aria-labelledby="record-demo-result" data-demo-result>
      <h2 id="record-demo-result">Saved values</h2>
      <pre>{{ JSON.stringify(saved, null, 2) }}</pre>
    </section>
  </main>
</template>

<style>
/* Same page as the React preview, so the two editions compare on equal terms. */
body:has(.record-form-example) {
  margin: 0;
  background: var(--background, #fff);
  color: var(--foreground, oklch(0.145 0 0));
  font-family: system-ui, sans-serif;
}
</style>
<style scoped>
.record-form-example { box-sizing: border-box; max-width: 48rem; margin: auto; padding: 2rem 1rem; display: grid; gap: 1.5rem; }
.record-form-example h1 { font-size: 1.5rem; line-height: 2rem; font-weight: 600; margin: 0 0 0.25rem; }
.record-form-example-note { margin: 0; color: var(--muted-foreground, oklch(0.556 0 0)); font-size: 14px; }
.record-form-example-result { display: grid; gap: 0.5rem; border: 1px solid var(--border, oklch(0.922 0 0)); border-radius: 0.5rem; padding: 1rem; }
.record-form-example-result h2 { margin: 0; font-size: 14px; font-weight: 500; }
.record-form-example-result pre { max-height: 24rem; overflow: auto; margin: 0; font-size: 12px; white-space: pre-wrap; word-break: break-all; }
</style>
