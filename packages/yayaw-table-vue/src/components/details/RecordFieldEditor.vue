<script setup lang="ts">
import { computed, inject, nextTick, onMounted, ref } from "vue";
import { toast } from "vue-sonner";
import { tableContextKey } from "../../context";
import { cloneFormValue, validateForm, withFormRules } from "../../form-runtime";
import { detailFieldName, type DetailField, type DetailLabels, type DetailRecord } from "../../record-details";
import { tableEditSource, type RecordEditSource } from "../../composables/record-field-form";
import type { FormConfig, FormFieldContext, TableRecord } from "../../types";
import DynamicField from "../forms/DynamicField.vue";

/**
 * One value of a record edited where it is shown: the field's own form
 * control, saved alone (a patch of that field), with a toast to undo.
 * Inside a table it reads the table's form; `source` replaces it elsewhere.
 */
const props = defineProps<{ field: DetailField; row: DetailRecord; labels: DetailLabels; source?: RecordEditSource }>();
const emit = defineEmits<{ done: [saved: boolean] }>();
const table = inject(tableContextKey, undefined);
const source = props.source ?? (table && tableEditSource(table));
if (!source) throw new Error("RecordFieldEditor needs a table or a `source`.");
const name = computed(() => detailFieldName(props.field));
const before = cloneFormValue((props.row as TableRecord)[name.value]);
const values = ref<TableRecord>(cloneFormValue({ ...(props.row as TableRecord) }));
const error = ref<string>();
const saving = ref(false);
const root = ref<HTMLElement>();
const formContext = computed<FormFieldContext & { formType: string }>(() => ({
  ...source.formContext(props.row as TableRecord, values.value),
  setFieldValue: (key, value) => { values.value = { ...values.value, [key]: value }; },
}));
const config = computed<FormConfig>(() => source.form(formContext.value));
const ruled = computed(() => withFormRules(config.value, formContext.value));
const formField = computed(() => config.value.fields.find(item => item.name === name.value));
const same = (left: unknown, right: unknown) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
const refusal = (answer: unknown): string | undefined =>
  answer && typeof answer === "object" && (answer as { success?: boolean }).success === false ? ((answer as { error?: string }).error ?? "") : undefined;
// The record as it was opened: an undo still targets it after the host replaced the row.
const record = props.row as TableRecord;
const patch = (value: unknown) => source.patch(record, { [name.value]: value });
const saved = (value: unknown) => source.saved(record, { [name.value]: value });

async function save(): Promise<void> {
  if (saving.value || !formField.value) return;
  const value = values.value[name.value];
  if (same(value, before)) { emit("done", false); return; }
  saving.value = true;
  error.value = undefined;
  try {
    const { errors } = await validateForm(config.value, cloneFormValue(values.value), ruled.value);
    const own = Object.entries(errors).find(([path]) => path.split(".")[0] === name.value);
    if (own) { error.value = own[1]; return; }
    const answer = await patch(value);
    const refused = refusal(answer);
    if (refused !== undefined) { error.value = refused || props.labels.fieldSaveError; return; }
    toast.success(props.labels.fieldSaved.replaceAll("{field}", props.field.label), {
      duration: 6000,
      action: {
        label: props.labels.cancel,
        onClick: async () => {
          if (refusal(await patch(before)) === undefined) await saved(before);
          else toast.error(props.labels.undoError);
        },
      },
    });
    emit("done", true);
    await saved(value);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : props.labels.fieldSaveError;
  } finally {
    saving.value = false;
  }
}
const cancel = (): void => { emit("done", false); };
function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    // A list open inside the control closes first; otherwise the edit ends, not the surface.
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
    return;
  }
  if (event.key !== "Enter" || event.shiftKey || event.altKey) return;
  const target = event.target as HTMLElement;
  const multiline = target.tagName === "TEXTAREA";
  const inList = target.getAttribute("role") === "combobox" && target.getAttribute("aria-expanded") === "true";
  if ((multiline || inList || target.tagName === "BUTTON") && !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  void save();
}
onMounted(async () => {
  if (!formField.value) { emit("done", false); return; }
  await nextTick();
  // After the surface's own focus handling (the clicked button just left the page).
  setTimeout(() => root.value?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, [role="combobox"], [role="radio"], button')?.focus(), 30);
});
</script>

<template>
  <!-- Enter and Escape of the controls inside save or cancel the edit. -->
  <div v-if="formField" ref="root" class="yayaw-detail-field-editor" :data-field-editor="name" @keydown="onKeydown">
    <fieldset class="yayaw-form-fields" :disabled="saving">
      <DynamicField :field="formField" :model-value="values[name]" :context="ruled" :error="error" :touched="Boolean(error)" @update:model-value="values = { ...values, [name]: $event }" />
    </fieldset>
    <p v-if="error" class="yayaw-detail-field-error" role="alert">{{ error }}</p>
    <div class="yayaw-detail-field-actions">
      <span class="yayaw-detail-field-hint">{{ labels.fieldEditHint }}</span>
      <span class="yayaw-detail-field-buttons">
        <button type="button" class="yayaw-button yayaw-button-ghost" :disabled="saving" @click="cancel">{{ labels.cancel }}</button>
        <button type="button" class="yayaw-button" :disabled="saving" @click="save">{{ labels.save }}</button>
      </span>
    </div>
  </div>
</template>
