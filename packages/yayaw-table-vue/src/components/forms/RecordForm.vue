<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import { tableContextKey } from "../../context";
import { useStackedCreate } from "../../composables/use-field-create";
import { useFormPrefill } from "../../composables/use-form-prefill";
import { useFormSections } from "../../composables/use-form-sections";
import { useFormSession } from "../../composables/use-form-session";
import { formUxLocaleKey, useFormUx } from "../../composables/use-form-ux";
import {
  classifySaveOutcome,
} from "../../form-experience";
import {
  cloneFormValue,
  formSubmissionValues,
  initialFormValues,
  translateFormConfig,
  validateForm,
  withFormRules,
} from "../../form-runtime";
import { resolveFormBlocks } from "../../form-layout";
import type { RecordPresentationConfig } from "../../record-presentation";
import type {
  FormBlockContext,
  FormConfig,
  FormFieldContext,
  SelectOption,
  TableRecord,
} from "../../types";
import DynamicField from "./DynamicField.vue";
import FormBlocks from "./FormBlocks.vue";
import FormDialog from "./FormDialog.vue";
import FormErrorSummary from "./FormErrorSummary.vue";
import FormSections from "./FormSections.vue";
import FormSessionBanners from "./FormSessionBanners.vue";
import FormSessionFooter from "./FormSessionFooter.vue";
import "../../form-experience.css";

/** What `submit` may answer, as table actions do. */
export type RecordFormResult =
  | {
      success: boolean;
      data?: unknown;
      error?: string;
      fieldErrors?: unknown;
      uncertain?: boolean;
    }
  | undefined;

/**
 * The record form outside a table: the same sections, markers, errors,
 * footer, discard guard, steps and saving modes as the table's form.
 */
const props = defineProps<{
  /** The form, or a function building it from the values being edited, as in a table. */
  config: FormConfig | ((context: FormFieldContext) => FormConfig);
  mode?: "create" | "edit";
  /** The record being edited, or the values a new record starts from. */
  initialValues?: TableRecord;
  /** Save the values; `{ success: false, fieldErrors }` shows errors on fields, `{ uncertain: true }` locks. */
  submit: (
    values: TableRecord,
    context: FormFieldContext
  ) => RecordFormResult | Promise<RecordFormResult>;
  /** Save a patch in automatic or immediate mode (edit forms). */
  savePatch?: (patch: TableRecord) => Promise<RecordFormResult>;
  title?: string;
  description?: string;
  /** `inline` (default) renders in place; `drawer` or `modal` stack a surface. */
  presentation?: RecordPresentationConfig;
  width?: string;
  locale?: string;
  translations?: Record<string, unknown>;
  /** Extra context for field callbacks (`tableId`, `row`…). */
  context?: Partial<FormFieldContext>;
  /** Show these fields first, with "All fields" for the rest. */
  quickFields?: string[];
  /** Drawn inside a surface that is already there (record details). */
  embedded?: boolean;
  /** A named way back (the stacked create panel). */
  backLabel?: string;
}>();
const emit = defineEmits<{
  saved: [data: unknown, values: TableRecord];
  cancel: [];
  busy: [busy: boolean];
  back: [];
}>();
const table = inject(tableContextKey, undefined);
const language = {
  locale: computed(() => props.locale ?? table?.locale ?? "en"),
  translations: computed(() => props.translations ?? table?.translations.value),
};
provide(formUxLocaleKey, language);
const { ux, locale } = useFormUx(language);
const mode = computed(() => props.mode ?? "create");
const open = ref(true);
const busy = ref(false);
watch(busy, (next) => emit("busy", next));
onBeforeUnmount(() => {
  emit("busy", false);
});
const submitted = ref(false);
const showAll = ref(!props.quickFields?.length);
const errors = ref<Record<string, string>>({});
const touched = ref<Record<string, boolean>>({});
const root = ref<HTMLElement>();
const summary = ref<{ focus: () => void }>();
const formId = computed(() => (typeof props.config === "function" ? "record" : props.config.id));
const values = ref<TableRecord>(cloneFormValue(props.initialValues ?? {}));
const baseContext = (): FormFieldContext => ({
  formType: formId.value,
  tableId: formId.value,
  tableType: formId.value,
  mode: mode.value,
  row: mode.value === "edit" ? props.initialValues : undefined,
  initialData: props.initialValues,
  locale: locale.value,
  translations: (props.translations ?? table?.translations.value) as never,
  ...props.context,
  values: values.value,
  setFieldValue: (name, value) => setFieldValue(name, value),
  touchField: (name) => {
    validateTouched(name).catch(() => undefined);
  },
});
const fullConfig = computed(() =>
  translateFormConfig(typeof props.config === "function" ? props.config(baseContext()) : props.config)
);
const shownConfig = computed<FormConfig>(() =>
  showAll.value || !props.quickFields?.length
    ? fullConfig.value
    : {
        ...fullConfig.value,
        fields: fullConfig.value.fields.filter((field) => props.quickFields?.includes(field.name)),
      }
);
values.value = initialFormValues(fullConfig.value, props.initialValues, baseContext());
const initial = ref<TableRecord>(cloneFormValue(values.value));
const formContext = computed<FormFieldContext>(() =>
  withFormRules(shownConfig.value, baseContext())
);
const setFieldValue = (name: string, value: unknown): void => {
  if (busy.value) return;
  prefill.markEdited(name);
  values.value = { ...values.value, [name]: value };
  // After a failed save, an error leaves as the person types, before a click elsewhere moves the page.
  if (touched.value[name] || submitted.value) validateTouched(name).catch(() => undefined);
};
/** An empty form, for the next record. */
const restart = (): void => {
  values.value = initialFormValues(fullConfig.value, props.initialValues, baseContext());
  submitted.value = false;
  errors.value = {};
  touched.value = {};
  prefill.reset();
};
const prefill = useFormPrefill({
  config: () => shownConfig.value,
  values,
  touched,
  context: () => formContext.value,
});
// The same body as the table's form.
const layout = useFormSections({
  config: () => shownConfig.value,
  values,
  initial,
  errors,
  touched,
  submitted,
  prefilled: prefill.prefilled,
  context: () => formContext.value,
  locale: () => locale.value,
  ux,
  editing: () => mode.value === "edit",
  session: () => session,
  setFieldValue: (name, value) => setFieldValue(name, value),
});
const { shownFields, visibleErrors, focusField } = layout;
const blocks = computed(() =>
  shownConfig.value.blocks
    ? resolveFormBlocks(
        shownConfig.value.blocks,
        shownConfig.value.fields.map((field) => field.name)
      )
    : undefined
);
const validate = async (current: TableRecord) =>
  (await validateForm(shownConfig.value, cloneFormValue(current), formContext.value)).errors;
const close = (): void => {
  open.value = false;
  emit("cancel");
};
const session = useFormSession({
  options: () => fullConfig.value,
  mode: () => mode.value,
  values,
  initial,
  names: () => shownConfig.value.fields.map((field) => field.name),
  draftKey: () => undefined,
  active: () => open.value,
  busy: () => busy.value,
  close,
  savePatch: () => (mode.value === "edit" ? props.savePatch : undefined),
  validate,
  steps: () => layout.steps.value,
  showErrors: (next) => {
    errors.value = { ...errors.value, ...next };
  },
  restore: (next) => {
    values.value = { ...values.value, ...next };
  },
});
session.start();
let validation = 0;
/** Errors of the fields the person left, as in the table's form. */
const validateTouched = async (name: string): Promise<void> => {
  touched.value[name] = true;
  validation += 1;
  const version = validation;
  const found = await validate(values.value);
  if (version !== validation || busy.value) return;
  errors.value = Object.fromEntries(
    Object.entries(found).filter(([path]) => submitted.value || touched.value[path.split(".")[0] ?? path])
  );
};
const reveal = async (): Promise<void> => {
  submitted.value = true;
  const first = layout.firstError();
  if (first) await focusField(first);
  else {
    await nextTick();
    summary.value?.focus();
  }
};
const applyOutcome = async (
  outcome: ReturnType<typeof classifySaveOutcome>,
  saved: TableRecord
): Promise<void> => {
  if (outcome.kind === "uncertain") {
    session.setUncertain(outcome.error);
    return;
  }
  if (outcome.kind === "rejected") {
    errors.value = { ...outcome.fieldErrors, ...(outcome.error ? { form: outcome.error } : {}) };
    await reveal();
    return;
  }
  session.clearDraft();
  emit("saved", outcome.data, saved);
  if (mode.value === "create" && session.createAnother.value) {
    restart();
    return;
  }
  if (mode.value === "create") {
    open.value = false;
    return;
  }
  initial.value = cloneFormValue(values.value);
};
const save = async (): Promise<void> => {
  if (busy.value) return;
  if (!session.lastStep.value) {
    await session.nextStep();
    return;
  }
  if (session.footer.value.primaryDisabled) return;
  const current = cloneFormValue(values.value);
  const validated = await validateForm(shownConfig.value, current, formContext.value);
  errors.value = validated.errors;
  if (Object.keys(validated.errors).length) {
    await reveal();
    return;
  }
  busy.value = true;
  validation += 1;
  let outcome: ReturnType<typeof classifySaveOutcome>;
  try {
    const prepared = formSubmissionValues(
      shownConfig.value,
      validated.values,
      initial.value,
      formContext.value
    );
    const payload = shownConfig.value.transform
      ? await shownConfig.value.transform(prepared, formContext.value)
      : prepared;
    const result = await props.submit(payload, formContext.value);
    outcome = classifySaveOutcome({ result: result ?? { success: true } });
  } catch (error) {
    outcome = classifySaveOutcome({ error });
  } finally {
    busy.value = false;
  }
  await applyOutcome(outcome, current);
};
const validateAll = async (): Promise<boolean> => {
  errors.value = await validate(values.value);
  submitted.value = true;
  return Object.keys(errors.value).length === 0;
};
const blockContext = computed<FormBlockContext>(() => ({
  ...formContext.value,
  disabled: disabled.value,
  isSubmitting: busy.value,
  isValidating: false,
  setFieldValue,
  validate: validateAll,
  submit: save,
}));
/** Cmd+Enter on macOS, Ctrl+Enter elsewhere: saves from any field. */
const shortcut = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
  if (event.defaultPrevented || event.isComposing) return;
  event.preventDefault();
  if (!event.repeat) save().catch(() => undefined);
};
// Inside a surface that was already open, the form takes the focus itself.
onMounted(async () => {
  if (!props.embedded) return;
  await nextTick();
  root.value?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, [role="combobox"]')?.focus();
});
// A field's "+ Create" in `form` mode stacks another record form.
const stacked = useStackedCreate({
  context: () => formContext.value,
  getFormConfig: table?.getFormConfig as never,
  title: (label) => ux.value("formUx.createTitle", { label }),
});
const presentation = computed(() => props.presentation ?? "inline");
const heading = computed(
  () => props.title ?? ux.value(mode.value === "edit" ? "formUx.save" : "formUx.create")
);
const disabled = computed(() => busy.value || session.uncertain.value !== undefined);
</script>

<template>
  <FormDialog
    v-if="open"
    :open="true"
    :title="heading"
    :description="description ?? fullConfig.description"
    :presentation="presentation"
    :embedded="embedded"
    :width="width"
    :busy="busy"
    :close-label="ux('formUx.close')"
    @close="session.requestClose"
  >
    <form
      ref="root"
      class="yayaw-form yayaw-record-content"
      novalidate
      :data-record-form="fullConfig.id"
      @submit.prevent="save"
      @keydown="shortcut"
    >
      <div class="yayaw-record-body">
        <button
          v-if="backLabel"
          type="button"
          class="yayaw-fx-button"
          data-create-back=""
          @click="emit('back')"
        >
          {{ backLabel }}
        </button>
        <FormSessionBanners :session="session" />
        <FormErrorSummary
          v-if="submitted"
          ref="summary"
          :errors="visibleErrors"
          :fields="shownFields.map((field) => ({ name: field.name, label: field.label }))"
          @select="focusField"
        />
        <fieldset class="yayaw-form-fields" :disabled="disabled">
          <FormBlocks v-if="blocks" :blocks="blocks" :context="blockContext" :custom-slots="$slots">
            <template #field="{ fieldName }">
              <DynamicField
                :field="layout.fieldFor(fieldName)"
                :model-value="values[fieldName]"
                :context="formContext"
                :error="errors[fieldName]"
                :errors="errors"
                :touched="touched[fieldName] || submitted"
                @update:model-value="setFieldValue(fieldName, $event)"
              />
            </template>
          </FormBlocks>
          <FormSections v-else :layout="layout" />
        </fieldset>
        <button
          v-if="quickFields?.length"
          type="button"
          class="yayaw-fx-button"
          data-all-fields=""
          :aria-expanded="showAll"
          @click="showAll = !showAll"
        >
          {{ ux(showAll ? "formUx.quickFields" : "formUx.allFields") }}
        </button>
      </div>
      <FormSessionFooter
        :session="session"
        :mode="mode"
        :disabled="disabled"
        :submit-label="fullConfig.submitLabel"
        :cancel-label="fullConfig.cancelLabel"
        :allow-create-another="session.experience.value.createAnother"
        @submit="save"
      />
    </form>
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
      :context="{ ...context, formType: stacked.panel.value.config.id }"
      :locale="locale"
      :translations="translations"
      @saved="(data) => stacked.done(data as SelectOption)"
      @cancel="stacked.done()"
      @back="stacked.done()"
    />
  </FormDialog>
</template>
