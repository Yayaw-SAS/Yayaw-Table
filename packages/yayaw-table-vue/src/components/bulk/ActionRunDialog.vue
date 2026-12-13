<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { CircleAlert, CircleCheck } from "lucide-vue-next";
import { type BulkPrecheck, type BulkRowResult, fillBulkWords } from "../../bulk-operations";
import { type BulkWords, revealBulkRow } from "../../bulk-words";
import { cloneFormValue, initialFormValues, validateForm } from "../../form-runtime";
import type { FormConfig, FormFieldContext, FormFieldDefinition, TableRecord } from "../../types";
import DynamicField from "../forms/DynamicField.vue";
import FormDialog from "../forms/FormDialog.vue";
import RecordSurfaceHeader from "../forms/RecordSurfaceHeader.vue";
import BulkResultList from "./BulkResultList.vue";

/** What a run answers: per-row results to list, an error to show, or nothing (done). */
export interface ActionRunOutcome {
  results?: BulkRowResult[];
  error?: string;
}

/**
 * The confirmation of a row or bulk action: optional parameters (the form
 * engine), the precheck of selected rows, then the per-row result with a
 * retry of refused rows.
 */
const props = defineProps<{
  title: string;
  description?: string;
  params?: { fields: FormFieldDefinition[]; defaultValues?: TableRecord; submitLabel?: string; description?: string };
  precheck?: BulkPrecheck;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  locale?: string;
  words: BulkWords;
  run: (params: TableRecord | undefined, only?: string[]) => Promise<ActionRunOutcome | undefined>;
  onShowRow?: (id: string) => void;
  /** Where the focus returns on close (the trigger that opened the dialog). */
  returnFocus?: HTMLElement;
}>();
const emit = defineEmits<{ close: [] }>();

const config = computed<FormConfig>(() => ({ id: "action-params", fields: props.params?.fields ?? [] }));
const values = ref<TableRecord>(cloneFormValue({ ...initialFormValues(config.value), ...props.params?.defaultValues }));
const errors = ref<Record<string, string>>({});
const touched = ref<Record<string, boolean>>({});
const fieldContext = computed<FormFieldContext>(() => ({ mode: "create", locale: props.locale, values: values.value }));
const busy = ref(false);
const error = ref<string>();
const results = ref<BulkRowResult[]>();
const lastParams = ref<TableRecord>();
const blockedAll = computed(() => props.precheck !== undefined && props.precheck.ready.length === 0);
const labels = computed(() => Object.fromEntries([...(props.precheck?.ready ?? []), ...(props.precheck?.blocked ?? [])].map(row => [row.id, row.label])));
const runLabel = computed(() => {
  if (props.confirmLabel ?? props.params?.submitLabel) return props.confirmLabel ?? props.params?.submitLabel;
  const count = props.precheck?.ready.length;
  if (count === undefined) return props.words.confirm;
  return fillBulkWords(count === 1 ? props.words.runOnOne : props.words.runOn, { count });
});
const failedIds = computed(() => (results.value ?? []).filter(result => !result.success).map(result => result.id));

const setValue = (name: string, value: unknown): void => {
  values.value = { ...values.value, [name]: value };
  touched.value = { ...touched.value, [name]: true };
};
const execute = async (params: TableRecord | undefined, only?: string[]): Promise<void> => {
  if (busy.value) return;
  busy.value = true;
  error.value = undefined;
  lastParams.value = params;
  try {
    const outcome = await props.run(params, only);
    if (outcome?.error) {
      error.value = outcome.error;
      return;
    }
    if (outcome?.results?.some(result => !result.success)) {
      // A retry replaces the retried rows' results and keeps the others.
      results.value = only ? [...(results.value ?? []).filter(result => !only.includes(result.id)), ...outcome.results] : outcome.results;
      return;
    }
    emit("close");
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : props.words.actionFailed;
  } finally {
    busy.value = false;
  }
};
const submit = async (): Promise<void> => {
  if (busy.value || blockedAll.value) return;
  if (!props.params) {
    await execute(undefined);
    return;
  }
  const result = await validateForm(config.value, values.value, fieldContext.value);
  errors.value = result.errors;
  touched.value = Object.fromEntries(config.value.fields.map(field => [field.name, true]));
  if (Object.keys(result.errors).length) return;
  await execute(result.values);
};
const close = (): void => {
  if (!busy.value) emit("close");
};
const surface = ref<HTMLElement>();
// Focus moves into the dialog: the first parameter, else the run button.
const focusFirst = async (event: Event): Promise<void> => {
  event.preventDefault();
  await nextTick();
  surface.value?.querySelector<HTMLElement>("[data-action-params] input, [data-action-params] textarea, [data-action-params] button, [data-action-run]")?.focus();
};
</script>

<template>
  <!-- The shared dialog foundation: focus trap, layer stack, Escape and focus return. -->
  <FormDialog :open="true" :title="title" presentation="modal" width="min(520px, 94vw)" headerless :busy="busy" :return-focus="returnFocus" :close-label="words.close" @close="close" @open-auto-focus="focusFirst">
    <div ref="surface" class="yayaw-action-run-dialog" data-action-dialog="">
      <RecordSurfaceHeader :title="title" :description="description ?? params?.description" :busy="busy" :close-label="words.close" @close="close" />
      <form class="yayaw-action-run" novalidate @submit.prevent="submit">
        <BulkResultList v-if="results" :results="results" :labels="labels" :words="words" :busy="busy" retry :on-show-row="onShowRow ?? revealBulkRow" @retry="execute(lastParams, failedIds)" />
        <template v-else>
          <div v-if="precheck" class="yayaw-precheck" data-action-precheck="">
            <p :data-action-precheck-ready="precheck.ready.length"><CircleCheck :size="16" aria-hidden="true" />{{ fillBulkWords(words.precheckReady, { count: precheck.ready.length }) }}</p>
            <template v-if="precheck.blocked.length">
              <p class="yayaw-bulk-danger" :data-action-precheck-blocked="precheck.blocked.length"><CircleAlert :size="16" aria-hidden="true" />{{ fillBulkWords(words.precheckBlocked, { count: precheck.blocked.length }) }}</p>
              <ul class="yayaw-precheck-blocked">
                <li v-for="row in precheck.blocked" :key="row.id" :data-action-blocked-row="row.id"><strong>{{ row.label }}</strong><template v-if="row.reason"> — {{ row.reason }}</template></li>
              </ul>
            </template>
            <p v-if="!precheck.ready.length" class="yayaw-bulk-danger" role="alert">{{ words.precheckNone }}</p>
          </div>
          <fieldset v-if="params && !blockedAll" class="yayaw-form-fields" data-action-params="" :disabled="busy">
            <DynamicField v-for="field in config.fields" :key="field.name" :field="field" :model-value="values[field.name]" :context="fieldContext" :error="errors[field.name]" :errors="errors" :touched="touched[field.name]" @update:model-value="setValue(field.name, $event)" />
          </fieldset>
        </template>
        <p v-if="error" class="yayaw-bulk-danger" role="alert">{{ error }}</p>
        <footer class="yayaw-confirm-body">
          <button type="button" class="yayaw-button yayaw-button-outline" :disabled="busy" @click="close">{{ results ? words.done : cancelLabel ?? words.cancel }}</button>
          <button v-if="!results" type="submit" class="yayaw-button" :class="{ 'yayaw-button-danger': destructive }" data-action-run="" :disabled="busy || blockedAll">{{ busy ? words.saving : runLabel }}</button>
        </footer>
      </form>
    </div>
  </FormDialog>
</template>
