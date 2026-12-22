<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useTableContext } from "../../context";
import { resolveFormBlocks } from "../../form-layout";
import {
  cloneFormValue,
  formSubmissionValues,
  initialFormValues,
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
import FormActivityTabs from "./FormActivityTabs.vue";
import { type FieldLabelKey, fieldLabel, translationLookup } from "../../field-kit";
import { detailActivity, detailLabels, type DetailField, type DetailType } from "../../record-details";
import {
  classifySaveOutcome,
  formDraftKey,
  normalizeFieldErrors,
  splitSeparateSaves,
} from "../../form-experience";
import { useFormPrefill } from "../../composables/use-form-prefill";
import { useFormSections } from "../../composables/use-form-sections";
import { useFormSession } from "../../composables/use-form-session";
import { useFormUx } from "../../composables/use-form-ux";
import FormSessionBanners from "./FormSessionBanners.vue";
import FormSessionFooter from "./FormSessionFooter.vue";
import FormErrorSummary from "./FormErrorSummary.vue";
import FormSections from "./FormSections.vue";
import RecordForm from "./RecordForm.vue";
import { useStackedCreate } from "../../composables/use-field-create";
import "../../form-experience.css";

const props = defineProps<{
  embedded?: boolean;
  /** Embedded in record details: the record's title heads the form. */
  title?: string;
  /** Embedded in record details: the details' sections shape a form that declares none. */
  layoutSections?: { id: string; title?: string; fields: string[] }[];
}>();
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
const label = (key: string, fallback: string): string =>
  String(context.translations.value[key] ?? fallback);
/** A field kit label in the table's language (host translations first). */
const kitLabel = (key: FieldLabelKey): string =>
  fieldLabel(key, context.locale, translationLookup(context.translations.value));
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
const generatedFields = (): FormFieldDefinition[] => {
  const fields = generateDataTypeFields(context.config.columns.definitions, { ...context.form.value.row, ...values.value }) as FormFieldDefinition[];
  // A column's group titles the section of its field.
  const groups = new Map(context.config.columns.definitions.map((column) => [column.id, column.group]));
  return fields.map((field) => (field.section || !groups.get(field.name) ? field : { ...field, section: groups.get(field.name) }));
};
const setFieldValue = (name: string, value: unknown): void => {
  if (submitting.value || loading.value) return;
  prefill.markEdited(name);
  values.value = { ...values.value, [name]: value };
  validationVersion += 1;
  // After a failed save, an error leaves as the person types, before a click elsewhere moves the page.
  if (touched.value[name] || submitted.value) void touchField(name);
};
const formContext = computed<FormFieldContext>(() => ({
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
const title = computed(() => props.embedded && props.title ? props.title :
  typeof config.value.title === "function"
    ? config.value.title(context.form.value.mode, context.form.value.row)
    : config.value.title ??
      String(
        context.translations.value[
          context.form.value.mode === "create" ? "create" : "edit"
        ]
      )
);
// The rules of the form. Bulk drafts open in BulkEditor.vue, never here.
const ruledContext = computed<FormFieldContext>(() => withFormRules(config.value, formContext.value));
const blocks = computed(() => config.value.blocks
  ? resolveFormBlocks(config.value.blocks, config.value.fields.map(field => field.name))
  : undefined);
// An edited record shows its activity next to its fields when the host keeps one (record details' activity or history).
const activityConfig = computed(() => {
  const details = context.recordDetails?.value;
  return context.form.value.mode === "edit" && (details?.activity || details?.history) ? details : undefined;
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
const fieldFor = (name: string): FormFieldDefinition => layout.fieldFor(name);
const submissionConfig = (): FormConfig => config.value;
const submissionValues = (): TableRecord => cloneFormValue(values.value);
const closeNow = (): void => {
  if (!submitting.value)
    context.form.value = { ...context.form.value, open: false };
};
// Escape, the close button and outside clicks keep unsaved changes behind the discard guard.
const close = (): void => {
  session.requestClose();
};
const touchField = async (name: string): Promise<void> => {
  touched.value[name] = true;
  const version = ++validationVersion;
  try {
    const current = submissionConfig();
    const result = await validateForm(
      current,
      submissionValues(),
      ruledContext.value
    );
    if (version !== validationVersion) return;
    errors.value = Object.fromEntries(
      Object.entries(result.errors).filter(
        ([path]) => submitted.value || touched.value[path.split(".")[0] ?? path]
      )
    );
  } catch (cause) {
    if (version === validationVersion)
      errors.value[name] =
        cause instanceof Error ? cause.message : String(cause);
  }
};
// The record form's experience: session, sections, steps, markers and Revert.
const { ux } = useFormUx();
const submitted = ref(false);
const summary = ref<{ focus: () => void }>();
/** A form without sections or blocks follows the record details' sections ("Edit all" keeps the reading layout). */
const recordSections = computed(() => {
  const sections = config.value.sections;
  const layout = props.layoutSections;
  if (sections?.length || config.value.blocks || !layout?.length) return sections;
  const names = new Set(config.value.fields.map((field) => field.name));
  const placed = new Set<string>();
  const shaped = layout.flatMap((section) => {
    const own = section.fields.filter((name) => names.has(name) && !placed.has(name));
    for (const name of own) placed.add(name);
    return own.length ? [{ id: section.id, title: section.title, fields: own }] : [];
  });
  const rest = [...names].filter((name) => !placed.has(name));
  if (rest.length && shaped.length) shaped.push({ id: "__rest", title: undefined, fields: rest });
  return shaped.length ? shaped : sections;
});
const prefill = useFormPrefill({
  config: () => config.value,
  values,
  touched,
  context: () => ruledContext.value,
  paused: () => loading.value,
});
// What every record form draws: sections, steps, markers, hints and Revert.
const layout = useFormSections({
  config: () => config.value,
  sections: () => recordSections.value,
  values,
  initial,
  errors,
  touched,
  submitted,
  prefilled: prefill.prefilled,
  context: () => ruledContext.value,
  locale: () => context.locale,
  ux,
  editing: () => context.form.value.mode !== "create",
  session: () => session,
  setFieldValue,
});
const { shownFields, visibleErrors, focusField } = layout;
const sessionMode = computed(() => (context.form.value.mode === "create" ? "create" : "edit"));
const session = useFormSession({
  options: () => config.value,
  tableOptions: () => context.config.form,
  mode: () => sessionMode.value,
  values,
  initial,
  names: () => config.value.fields.map((field) => field.name),
  draftKey: () =>
    formDraftKey({
      tableId: context.config.id,
      formType: formType.value,
      mode: context.form.value.mode === "create" ? "create" : "update",
      rowId: context.form.value.row ? context.getRowId(context.form.value.row) : undefined,
    }),
  active: () => context.form.value.open,
  busy: () => submitting.value,
  close: closeNow,
  savePatch: () => {
    const update = context.actions.value?.update;
    const row = context.form.value.row;
    if (!(update && row)) return undefined;
    return async (patch: TableRecord) => {
      const split = splitSeparateSaves(patch, config.value.fields, new Set(Object.keys(patch)));
      await saveSeparately(split.separate, row);
      if (!Object.keys(split.main).length) return { success: true };
      const result = await update(context.getRowId(row), split.main, { row: { ...row } });
      if (result?.success) context.refresh().catch(() => undefined);
      return result;
    };
  },
  validate: async (current) => (await validateForm(config.value, cloneFormValue(current), ruledContext.value)).errors,
  steps: () => layout.steps.value,
  showErrors: (next) => {
    errors.value = { ...errors.value, ...next };
    for (const path of Object.keys(next)) touched.value[path.split(".")[0] ?? path] = true;
  },
  restore: (next) => {
    values.value = { ...values.value, ...next };
  },
});
// A field's "+ Create" in `form` mode stacks a record form above this one.
const stacked = useStackedCreate({
  context: () => ruledContext.value,
  getFormConfig: context.getFormConfig as never,
  title: (text) => ux.value("formUx.createTitle", { label: text }),
});
/** Sub-objects saved apart (`field.saveSeparately`), one after the other. */
const saveSeparately = async (
  entries: { field: FormFieldDefinition; value: unknown }[],
  row: TableRecord
): Promise<void> => {
  for (const entry of entries) {
    await entry.field.saveSeparately?.(entry.value, { ...formContext.value, row }, new AbortController().signal);
  }
};
let focusAfterSubmit = false;
const revealErrors = async (): Promise<void> => {
  submitted.value = true;
  // While saving, the fields are disabled: the focus moves once they are enabled again.
  if (submitting.value) {
    focusAfterSubmit = true;
    return;
  }
  const first = layout.firstError();
  if (first) await focusField(first);
  else if (errors.value.form) {
    await nextTick();
    summary.value?.focus();
  }
};
const initialize = async (): Promise<void> => {
  initializer?.abort();
  const controller = new AbortController();
  initializer = controller;
  validationVersion += 1;
  errors.value = {};
  touched.value = {};
  loadError.value = undefined;
  const selected = context.form.value;
  values.value = initialFormValues(config.value, selected.row ?? selected.initial, formContext.value);
  initial.value = cloneFormValue(values.value);
  loading.value = Boolean(config.value.loadInitialValues);
  try {
    if (config.value.loadInitialValues) {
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
    if (!controller.signal.aborted) {
      loading.value = false;
      submitted.value = false;
      prefill.reset();
      session.start();
    }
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
  // A wizard moves on until its last step; an unchanged or locked form does not save.
  if (!session.lastStep.value) {
    await session.nextStep();
    return;
  }
  if (session.footer.value.primaryDisabled || session.uncertain.value !== undefined || session.autoMode.value) return;
  submitting.value = true;
  validationVersion += 1;
  const selected = context.form.value;
  const currentConfig = submissionConfig();
  const currentContext = {
    ...ruledContext.value,
    values: cloneFormValue(values.value),
  };
  try {
    const validated = await validateForm(
      currentConfig,
      submissionValues(),
      currentContext
    );
    if (context.form.value !== selected) return;
    errors.value = validated.errors;
    if (Object.keys(validated.errors).length) {
      await revealErrors();
      return;
    }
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
    // Sub-objects saved apart leave the record's payload and are saved by their own handler.
    const split = splitSeparateSaves(payload, currentConfig.fields, new Set(session.changed.value.length ? session.changed.value : Object.keys(payload)));
    const result = selected.mode === "create"
      ? await context.actions.value?.create?.(split.main)
      : await context.actions.value?.update?.(
          context.getRowId(selected.row ?? {}),
          split.main,
          { row: { ...selected.row } }
        );
    if (context.form.value !== selected) return;
    if ((result as { uncertain?: boolean } | undefined)?.uncertain) {
      // The answer was lost: lock the form instead of letting it send again.
      session.setUncertain(result?.error ?? "");
      return;
    }
    if (!result?.success) {
      errors.value = {
        ...normalizeFieldErrors(result?.fieldErrors),
        form: result?.error ?? "The form could not be saved",
      };
      await revealErrors();
      return;
    }
    const savedRow = { ...selected.row, ...(result.data && typeof result.data === "object" ? result.data : {}) } as TableRecord;
    await saveSeparately(split.separate as { field: FormFieldDefinition; value: unknown }[], savedRow);
    session.clearDraft();
    if (selected.mode === "create" && session.createAnother.value) {
      // Create another: the form stays open, empty, for the next record.
      context.status.value = { type: "success", message: label("rowCreated", "Row created") };
      values.value = initialFormValues(config.value, selected.initial, formContext.value);
      initial.value = cloneFormValue(values.value);
      errors.value = {};
      touched.value = {};
      submitted.value = false;
      session.step.value = 0;
      await context.refresh();
      return;
    }
    context.form.value = { ...selected, open: false };
    context.status.value = {
      type: "success",
      message: selected.mode === "create"
        ? label("rowCreated", "Row created")
        : label("rowUpdated", "Row updated"),
    };
    await context.refresh();
  } catch (cause) {
    const outcome = classifySaveOutcome({ error: cause });
    if (context.form.value === selected && outcome.kind === "uncertain")
      session.setUncertain(outcome.error);
    else if (context.form.value === selected)
      errors.value.form =
        cause instanceof Error ? cause.message : String(cause);
    else if (!context.form.value.open)
      context.status.value = {
        type: "error",
        message: cause instanceof Error ? cause.message : String(cause),
      };
  } finally {
    submitting.value = false;
    if (focusAfterSubmit) {
      focusAfterSubmit = false;
      await revealErrors();
    }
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
    // An action that validates shows every error, as a save attempt does.
    submitted.value = true;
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
    :description="config.description"
    :presentation="context.config.presentation ?? config.presentation ?? context.config.form?.presentation ?? context.config.form?.layout?.mode"
    :embedded="props.embedded"
    :width="config.width ?? context.config.form?.width ?? context.config.form?.layout?.width"
    :busy="submitting || activityPending"
    :close-label="label('close', 'Close')"
    :return-focus="context.form.value.returnFocus"
    @close="close"
  >
    <FormActivityTabs :enabled="Boolean(activityConfig)" :row="context.form.value.row" :activity="activity" :fields="activityFields" :labels="activityLabels" :locale="context.locale"
      :disabled="submitting" :on-revert-activity="context.onRevertActivity" :can-revert="activityConfig?.canRevert" @pending="activityPending = $event" @reverted="reverted">
    <form ref="formElement" class="yayaw-form yayaw-record-content" novalidate @submit.prevent="submit" @keydown="submitShortcut">
      <div class="yayaw-record-body">
      <p v-if="loading" role="status">{{ label("loading", "Loading…") }}</p>
      <p v-if="loadError" class="yayaw-error" role="alert">
        {{ loadError }}
      </p>
      <FormSessionBanners :session="session" />
      <FormErrorSummary
        v-if="submitted"
        ref="summary"
        :errors="visibleErrors"
        :fields="shownFields.map((field) => ({ name: field.name, label: field.label }))"
        @select="focusField"
      />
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
        <FormBlocks v-if="blocks" :blocks="blocks" :context="blockContext" :custom-slots="$slots">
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
        <FormSections v-else :layout="layout" />
      </fieldset>
      </div>
      <FormSessionFooter
        :session="session"
        :mode="sessionMode"
        :disabled="submitting || loading || Boolean(loadError)"
        :submit-label="submitting ? kitLabel('form.saving') : config.submitLabel"
        :cancel-label="config.cancelLabel"
        :allow-create-another="session.experience.value.createAnother"
        @submit="submit"
      />
    </form>
    </FormActivityTabs>
    <RecordForm
      v-if="stacked.panel.value"
      :config="stacked.panel.value.config"
      mode="create"
      presentation="drawer"
      :initial-values="stacked.panel.value.values"
      :submit="stacked.save"
      :title="stacked.panel.value.title"
      :back-label="ux('formUx.backTo', { label: stacked.panel.value.field.label })"
      :quick-fields="stacked.panel.value.field.create?.quickFields"
      :context="{ tableId: context.config.id, formType: stacked.panel.value.config.id }"
      @saved="(data) => stacked.done(data as never)"
      @cancel="stacked.done()"
      @back="stacked.done()"
    />
  </FormDialog>
</template>
