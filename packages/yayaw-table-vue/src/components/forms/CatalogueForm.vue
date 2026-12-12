<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useTableContext } from "../../context";
import { resolveFormBlocks } from "../../form-layout";
import {
  bulkBlockedFields,
  bulkCompletion,
  bulkFieldEditable,
  bulkMixedFieldsOf,
  bulkRuleContext,
  bulkFormConfig,
  bulkFormValues,
  validateBulkDraft,
} from "../../bulk-form";
import {
  cloneFormValue,
  formSubmissionValues,
  initialFormValues,
  resolveFormSections,
  translateFormConfig,
  validateForm,
  withFormRules,
} from "../../form-runtime";
import type {
  FormConfig,
  FormBlockContext,
  FormFieldContext,
  FormFieldDefinition,
  TableRecord,
} from "../../types";
import { generateDataTypeFields } from "../../table-contracts";
import DynamicField from "./DynamicField.vue";
import FormDialog from "./FormDialog.vue";
import FormBlocks from "./FormBlocks.vue";
import BulkEditorFields from "./BulkEditorFields.vue";
import FormActivityTabs from "./FormActivityTabs.vue";
import { bulkEditorMessages } from "../../bulk-editor";
import { type FieldLabelKey, fieldLabel, translationLookup } from "../../field-kit";
import { detailActivity, detailLabels, type DetailField, type DetailType } from "../../record-details";

const props = defineProps<{ embedded?: boolean }>();
const emit = defineEmits<{ busy: [busy: boolean] }>();
const context = useTableContext();
const formElement = ref<HTMLFormElement>();
onMounted(async () => {
  if (!props.embedded) return;
  await nextTick();
  formElement.value?.querySelector<HTMLElement>('input, textarea, [role="combobox"], button[type="submit"]')?.focus();
});
const values = ref<TableRecord>({});
const initial = ref<TableRecord>({});
const errors = ref<Record<string, string>>({});
const touched = ref<Record<string, boolean>>({});
const applied = ref<string[]>([]);
const isBulk = computed(() => Boolean(context.form.value.bulk));
const label = (key: string, fallback: string): string =>
  String(context.translations.value[key] ?? fallback);
/** A field kit label in the table's language (host translations first). */
const kitLabel = (key: FieldLabelKey): string =>
  fieldLabel(key, context.locale, translationLookup(context.translations.value));
const messages = computed(() => {
  const defaults = bulkEditorMessages(context.locale);
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const translated = context.translations.value[`bulk.editor.${key}`];
    if (typeof translated === "string") defaults[key] = translated;
  }
  return defaults;
});
const bulkCount = computed(() => context.form.value.bulk?.ids.length ?? 0);
const submitting = ref(false);
watch(submitting, busy => emit("busy", busy));
onBeforeUnmount(() => emit("busy", false));
const loading = ref(false);
const validating = ref(false);
const loadError = ref<string>();
let validationVersion = 0;
let initializer: AbortController | undefined;
const formType = computed(
  () =>
    context.form.value.formType ??
    context.formType ??
    context.tableType ??
    context.config.id
);
const generatedFields = (): FormFieldDefinition[] =>
  generateDataTypeFields(context.config.columns.definitions, { ...context.form.value.row, ...values.value }, context.form.value.bulk?.rows) as FormFieldDefinition[];
const setFieldValue = (name: string, value: unknown): void => {
  if (submitting.value || loading.value) return;
  values.value = { ...values.value, [name]: value };
  validationVersion += 1;
  if (touched.value[name]) void touchField(name);
};
const formContext = computed<FormFieldContext>(() => ({
  bulkEdit: context.form.value.bulk
    ? {
        ids: context.form.value.bulk.ids,
        rows: context.form.value.bulk.rows,
        fields: applied.value,
      }
    : undefined,
  formType: formType.value,
  initialData: initial.value,
  locale: context.locale,
  mode: context.form.value.mode,
  row: context.form.value.row,
  tableId: context.config.id,
  tableType: context.tableType ?? context.config.id,
  values: values.value,
  setFieldValue,
  touchField: (name) => {
    void touchField(name);
  },
  translations: context.translations.value,
}));
const config = computed<FormConfig>(() => {
  const selected = context.getFormConfig?.(formType.value, formContext.value) ?? {
      id: formType.value,
      fields: generatedFields(),
      presentation: context.config.form?.presentation ?? context.config.form?.layout?.mode,
      width: context.config.form?.width ?? context.config.form?.layout?.width,
    };
  return translateFormConfig({ ...selected, blocks: selected.blocks ?? context.config.form?.blocks });
});
const title = computed(() =>
  isBulk.value
    ? (bulkCount.value === 1 ? messages.value.titleOne : messages.value.titleMany).replace("{count}", String(bulkCount.value))
    : typeof config.value.title === "function"
    ? config.value.title(context.form.value.mode, context.form.value.row)
    : config.value.title ??
      String(
        context.translations.value[
          context.form.value.mode === "create" ? "create" : "edit"
        ]
      )
);
// The rules of the form (declared ones only in bulk, where mixed values never match).
const ruledContext = computed<FormFieldContext>(() =>
  isBulk.value
    ? bulkRuleContext(config.value, formContext.value)
    : withFormRules(config.value, formContext.value)
);
const sections = computed(() => resolveFormSections(config.value));
// Bulk editing owns a flat list of explicitly added properties.
const blocks = computed(() => !isBulk.value && config.value.blocks
  ? resolveFormBlocks(config.value.blocks, config.value.fields.map(field => field.name))
  : undefined);
// An edited record shows its activity next to its fields when the host keeps one (record details' activity or history).
const activityConfig = computed(() => {
  const details = context.recordDetails?.value;
  return !isBulk.value && context.form.value.mode === "edit" && (details?.activity || details?.history) ? details : undefined;
});
const activity = computed(() => activityConfig.value && context.form.value.row ? detailActivity(activityConfig.value, context.form.value.row) : []);
const activityLabels = computed(() => detailLabels(context.locale, activityConfig.value?.labels));
const activityFields = computed<DetailField[]>(() => config.value.fields.map(field => ({
  id: field.name, label: field.label, type: field.type as DetailType, options: Array.isArray(field.options) ? field.options : undefined,
})));
const activityPending = ref(false);
// An undo changed the record: the fields reload from it.
const reverted = async (): Promise<void> => {
  const selected = context.form.value;
  try { await context.refresh(); }
  catch (cause) { context.status.value = { type: "error", message: cause instanceof Error ? cause.message : String(cause) }; }
  if (context.form.value !== selected) return;
  const id = context.getRowId(selected.row ?? {});
  const fresh = context.data.rows.value.find(row => context.getRowId(row) === id);
  context.form.value = { ...selected, row: { ...(fresh ?? selected.row) } };
};
const fieldFor = (name: string): FormFieldDefinition =>
  config.value.fields.find((field) => field.name === name)!;
const submissionConfig = (): FormConfig =>
  isBulk.value ? bulkFormConfig(config.value, ruledContext.value) : config.value;
const bulkConfig = computed(() => bulkFormConfig(config.value, ruledContext.value));
const availableBulkFields = computed(() => config.value.fields.filter(field => !applied.value.includes(field.name) && bulkFieldEditable(field, ruledContext.value)));
const blockedBulkFields = computed(() => bulkBlockedFields(config.value.fields.filter(field => !applied.value.includes(field.name)), ruledContext.value));
const bulkMixedOf = (field: FormFieldDefinition): string[] => bulkMixedFieldsOf(field, ruledContext.value);
const bulkDraft = ref<{ valid: boolean; clearValues: TableRecord }>({ valid: false, clearValues: {} });
watch([bulkConfig, ruledContext], async (_next, _previous, onCleanup) => {
  if (!isBulk.value) return;
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  bulkDraft.value = { ...bulkDraft.value, valid: false };
  try {
    const next = await validateBulkDraft(bulkConfig.value, ruledContext.value);
    if (!cancelled) bulkDraft.value = next;
  } catch {
    if (!cancelled) bulkDraft.value = { valid: false, clearValues: {} };
  }
}, { immediate: true });
const removeBulkField = (name: string): void => {
  applied.value = applied.value.filter(field => field !== name);
  for (const key of Object.keys(errors.value)) if (key === name || key.startsWith(`${name}.`)) delete errors.value[key];
  delete touched.value[name];
};
const submissionValues = (current: FormConfig): TableRecord =>
  isBulk.value
    ? bulkFormValues(current, values.value)
    : cloneFormValue(values.value);
const bulkCanSave = (fields: FormFieldDefinition[]): boolean => {
  const bulk = context.form.value.bulk;
  if (!bulk) return true;
  return context.config.table.allowBulkEdit &&
    bulk.rows.every(row => context.config.table.canEditRow?.(row) !== false) &&
    fields.every(field => {
      const latest = config.value.fields.find(candidate => candidate.name === field.name);
      return Boolean(latest && bulkFieldEditable(latest, ruledContext.value));
    });
};
const close = (): void => {
  if (!submitting.value)
    context.form.value = { ...context.form.value, open: false };
};
const touchField = async (name: string): Promise<void> => {
  touched.value[name] = true;
  const version = ++validationVersion;
  try {
    const current = submissionConfig();
    const result = await validateForm(
      current,
      submissionValues(current),
      ruledContext.value
    );
    if (version !== validationVersion) return;
    errors.value = Object.fromEntries(
      Object.entries(result.errors).filter(
        ([path]) => touched.value[path.split(".")[0] ?? path]
      )
    );
  } catch (cause) {
    if (version === validationVersion)
      errors.value[name] =
        cause instanceof Error ? cause.message : String(cause);
  }
};
const initialize = async (): Promise<void> => {
  initializer?.abort();
  const controller = new AbortController();
  initializer = controller;
  validationVersion += 1;
  errors.value = {};
  touched.value = {};
  applied.value = [];
  loadError.value = undefined;
  const selected = context.form.value;
  values.value = initialFormValues(config.value, selected.row ?? selected.initial);
  initial.value = cloneFormValue(values.value);
  loading.value = !selected.bulk && Boolean(config.value.loadInitialValues);
  try {
    if (!selected.bulk && config.value.loadInitialValues) {
      const loaded = await config.value.loadInitialValues(
        selected.row,
        formContext.value,
        controller.signal
      );
      if (controller.signal.aborted) return;
      values.value = initialFormValues(config.value, {
        ...selected.row,
        ...loaded,
      });
      initial.value = cloneFormValue(values.value);
    }
  } catch (cause) {
    if (!controller.signal.aborted)
      loadError.value = cause instanceof Error ? cause.message : String(cause);
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
};
watch(
  () => [
    context.form.value.mode,
    context.form.value.formType,
    context.form.value.row,
  ],
  initialize,
  { immediate: true }
);
onBeforeUnmount(() => {
  initializer?.abort();
  validationVersion += 1;
});

/** Cmd+Enter on macOS, Ctrl+Enter elsewhere: saves from any field, as the save button does. */
const submitShortcut = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (!event.repeat) void submit();
};

const submit = async (): Promise<void> => {
  if (submitting.value || loading.value || loadError.value) return;
  submitting.value = true;
  validationVersion += 1;
  const selected = context.form.value;
  const currentConfig = submissionConfig();
  const currentContext = {
    ...ruledContext.value,
    values: cloneFormValue(values.value),
  };
  try {
    if (!bulkCanSave(currentConfig.fields)) {
      errors.value.form = label(
        "bulkEditDenied",
        "These rows can no longer be edited."
      );
      return;
    }
    if (selected.bulk && !currentConfig.fields.length) {
      errors.value.form = label(
        "bulkChooseFields",
        "Choose at least one field to apply."
      );
      return;
    }
    const validated = await validateForm(
      currentConfig,
      submissionValues(currentConfig),
      currentContext
    );
    if (context.form.value !== selected) return;
    errors.value = validated.errors;
    if (Object.keys(validated.errors).length) return;
    const prepared = formSubmissionValues(
      currentConfig,
      validated.values,
      initial.value,
      currentContext
    );
    const payload = currentConfig.transform
      ? await currentConfig.transform(prepared, currentContext)
      : prepared;
    if (context.form.value !== selected) return;
    if (!bulkCanSave(currentConfig.fields)) {
      errors.value.form = label(
        "bulkEditDenied",
        "These rows can no longer be edited."
      );
      return;
    }
    const result = selected.bulk
      ? await context.actions.value?.bulkUpdate?.(
          [...selected.bulk.ids],
          payload
        )
      : selected.mode === "create"
      ? await context.actions.value?.create?.(payload)
      : await context.actions.value?.update?.(
          context.getRowId(selected.row ?? {}),
          payload,
          { row: { ...selected.row } }
        );
    if (context.form.value !== selected) return;
    let completed: string[] = [];
    if (selected.bulk && result) {
      const bulk = selected.bulk;
      const progress = bulkCompletion(bulk.ids, result);
      completed = progress.completed;
      bulk.completed(completed);
      // Keep the draft but retry only failed targets after partial completion.
      bulk.rows = bulk.rows.filter((_row, index) =>
        progress.remaining.includes(bulk.ids[index] ?? "")
      );
      bulk.ids = progress.remaining;
    }
    if (!result?.success) {
      errors.value = {
        ...result?.fieldErrors,
        form: result?.error ?? "The form could not be saved",
      };
      if (completed.length) await context.refresh();
      return;
    }
    context.form.value = { ...selected, open: false };
    context.status.value = {
      type: "success",
      message: selected.bulk
        ? label("bulkUpdated", "Selected rows updated")
        : selected.mode === "create"
        ? label("rowCreated", "Row created")
        : label("rowUpdated", "Row updated"),
    };
    await context.refresh();
  } catch (cause) {
    if (context.form.value === selected)
      errors.value.form =
        cause instanceof Error ? cause.message : String(cause);
    else if (!context.form.value.open)
      context.status.value = {
        type: "error",
        message: cause instanceof Error ? cause.message : String(cause),
      };
  } finally {
    submitting.value = false;
  }
};
const validate = async (): Promise<boolean> => {
  if (submitting.value || loading.value || loadError.value) return false;
  const version = ++validationVersion;
  validating.value = true;
  try {
    const result = await validateForm(config.value, cloneFormValue(values.value), ruledContext.value);
    if (version !== validationVersion) return false;
    errors.value = result.errors;
    touched.value = Object.fromEntries(config.value.fields.map(field => [field.name, true]));
    return Object.keys(result.errors).length === 0;
  } catch (cause) {
    if (version === validationVersion) errors.value.form = cause instanceof Error ? cause.message : String(cause);
    return false;
  } finally {
    validating.value = false;
  }
};
const blockContext = computed<FormBlockContext>(() => ({
  ...ruledContext.value,
  disabled: submitting.value || loading.value || Boolean(loadError.value),
  isSubmitting: submitting.value,
  isValidating: validating.value,
  setFieldValue,
  validate,
  submit,
}));
</script>

<template>
  <FormDialog
    :open="context.form.value.open"
    :title="title"
    :description="
      isBulk
        ? messages.description
        : config.description
    "
    :presentation="context.config.presentation ?? config.presentation ?? context.config.form?.presentation ?? context.config.form?.layout?.mode"
    :embedded="props.embedded"
    :bulk="isBulk"
    :width="config.width ?? context.config.form?.width ?? context.config.form?.layout?.width"
    :busy="submitting || activityPending"
    :close-label="isBulk ? messages.close : label('close', 'Close')"
    :return-focus="context.form.value.returnFocus"
    @close="close"
  >
    <FormActivityTabs :enabled="Boolean(activityConfig)" :row="context.form.value.row" :activity="activity" :fields="activityFields" :labels="activityLabels" :locale="context.locale"
      :disabled="submitting" :on-revert-activity="context.onRevertActivity" :can-revert="activityConfig?.canRevert" @pending="activityPending = $event" @reverted="reverted">
    <form ref="formElement" class="yayaw-form yayaw-record-content" novalidate :class="{ 'yayaw-bulk-form': isBulk }" @submit.prevent="submit" @keydown="submitShortcut">
      <div class="yayaw-record-body">
      <p v-if="loading" role="status">{{ label("loading", "Loading…") }}</p>
      <p v-if="loadError || errors.form" class="yayaw-error" role="alert">
        {{ loadError ?? errors.form }}
      </p>
      <button
        v-if="loadError"
        type="button"
        class="yayaw-button"
        @click="initialize"
      >
        {{ label("retry", "Retry") }}
      </button>
      <fieldset
        class="yayaw-form-fields"
        :disabled="submitting || loading || Boolean(loadError)"
      >
        <BulkEditorFields v-if="isBulk" :fields="bulkConfig.fields" :available="availableBulkFields" :blocked="blockedBulkFields" :mixed-of="bulkMixedOf" :clear-values="bulkDraft.clearValues" :values="values" :messages="messages" :disabled="submitting || loading || !bulkCanSave(bulkConfig.fields)"
          @add="applied = [...applied, $event]" @remove="removeBulkField" @clear="setFieldValue">
          <template #field="{ field }">
            <DynamicField :field="field" :model-value="values[field.name]" :context="ruledContext" :error="errors[field.name]" :errors="errors" :touched="touched[field.name]" @update:model-value="setFieldValue(field.name, $event)" />
          </template>
        </BulkEditorFields>
        <FormBlocks v-else-if="blocks" :blocks="blocks" :context="blockContext" :custom-slots="$slots">
          <template #field="{ fieldName }">
            <DynamicField
              :field="fieldFor(fieldName)"
              :model-value="values[fieldName]"
              :context="ruledContext"
              :error="errors[fieldName]"
              :errors="errors"
              :touched="touched[fieldName]"
              @update:model-value="setFieldValue(fieldName, $event)"
            />
          </template>
        </FormBlocks>
        <template v-else>
        <section
          v-for="section in sections"
          :key="section.id"
          class="yayaw-form-section"
        >
          <header v-if="section.title || section.description">
            <h4 v-if="section.title">{{ section.title }}</h4>
            <p v-if="section.description">{{ section.description }}</p>
          </header>
          <div
            class="yayaw-form-grid"
            :style="{ '--columns': section.columns ?? 1 }"
          >
            <template v-for="name in section.fields" :key="name">
              <DynamicField
                :field="fieldFor(name)"
                :model-value="values[name]"
                :context="ruledContext"
                :error="errors[name]"
                :errors="errors"
                :touched="touched[name]"
                @update:model-value="setFieldValue(name, $event)"
              />
            </template>
          </div>
        </section>
        </template>
      </fieldset>
      </div>
      <footer class="yayaw-record-footer">
        <button
          type="button"
          class="yayaw-button yayaw-button-outline"
          :disabled="submitting"
          @click="close"
        >
          {{ isBulk ? messages.cancel : config.cancelLabel ?? kitLabel("form.cancel") }}
        </button>
        <button
          type="submit"
          class="yayaw-button"
          :disabled="submitting || loading || Boolean(loadError) || (isBulk && (!bulkDraft.valid || !bulkCanSave(bulkConfig.fields)))"
        >
          {{ isBulk ? (submitting ? messages.saving : (bulkCount === 1 ? messages.applyOne : messages.applyMany).replace("{count}", String(bulkCount))) : submitting ? kitLabel("form.saving") : config.submitLabel ?? kitLabel("form.save") }}
        </button>
      </footer>
    </form>
    </FormActivityTabs>
  </FormDialog>
</template>
