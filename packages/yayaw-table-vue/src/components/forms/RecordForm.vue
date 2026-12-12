<script setup lang="ts">
import { computed, inject, nextTick, provide, ref, useId } from "vue";
import { tableContextKey } from "../../context";
import { useStackedCreate } from "../../composables/use-field-create";
import { useFormSession } from "../../composables/use-form-session";
import { formUxLocaleKey, useFormUx } from "../../composables/use-form-ux";
import {
  applyComputedValues,
  classifySaveOutcome,
  fieldCellSelector,
  fieldGridSpan,
  fieldValueChanged,
  firstErrorField,
  layoutFormSections,
  prepareExperienceFields,
  requiredMarkers,
  resolveFormSteps,
  resolveSectionNav,
  sectionErrorCount,
} from "../../form-experience";
import {
  cloneFormValue,
  fieldIsRequired,
  formSubmissionValues,
  initialFormValues,
  translateFormConfig,
  validateForm,
  withFormRules,
} from "../../form-runtime";
import type { RecordPresentationConfig } from "../../record-presentation";
import type {
  FormConfig,
  FormFieldContext,
  FormFieldDefinition,
  SelectOption,
  TableRecord,
} from "../../types";
import DynamicField from "./DynamicField.vue";
import FormDialog from "./FormDialog.vue";
import FormErrorSummary from "./FormErrorSummary.vue";
import FormFieldFrame from "./FormFieldFrame.vue";
import FormSectionNav from "./FormSectionNav.vue";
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
  config: FormConfig;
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
  /** A named way back (the stacked create panel). */
  backLabel?: string;
}>();
const emit = defineEmits<{
  saved: [data: unknown, values: TableRecord];
  cancel: [];
  back: [];
}>();
const table = inject(tableContextKey, undefined);
const language = {
  locale: computed(() => props.locale ?? table?.locale ?? "en"),
  translations: computed(() => props.translations ?? table?.translations.value),
};
provide(formUxLocaleKey, language);
const { ux, locale } = useFormUx(language);
const formId = useId();
const mode = computed(() => props.mode ?? "create");
const open = ref(true);
const busy = ref(false);
const submitted = ref(false);
const showAll = ref(!props.quickFields?.length);
const errors = ref<Record<string, string>>({});
const touched = ref<Record<string, boolean>>({});
const root = ref<HTMLElement>();
const summary = ref<{ focus: () => void }>();
const fullConfig = computed(() => translateFormConfig(props.config));
const shownConfig = computed<FormConfig>(() =>
  showAll.value || !props.quickFields?.length
    ? fullConfig.value
    : {
        ...fullConfig.value,
        fields: fullConfig.value.fields.filter((field) => props.quickFields?.includes(field.name)),
      }
);
const values = ref<TableRecord>({});
const baseContext = (): FormFieldContext => ({
  formType: props.config.id,
  tableId: props.config.id,
  tableType: props.config.id,
  mode: mode.value,
  row: mode.value === "edit" ? props.initialValues : undefined,
  initialData: props.initialValues,
  locale: locale.value,
  translations: (props.translations ?? table?.translations.value) as never,
  ...props.context,
  values: values.value,
  setFieldValue: (name, value) => setFieldValue(name, value),
  touchField: (name) => {
    touched.value[name] = true;
  },
});
values.value = initialFormValues(fullConfig.value, props.initialValues, baseContext());
const initial = ref<TableRecord>(cloneFormValue(values.value));
const formContext = computed<FormFieldContext>(() =>
  withFormRules(shownConfig.value, baseContext())
);
const setFieldValue = (name: string, value: unknown): void => {
  if (busy.value) return;
  values.value = { ...values.value, [name]: value };
};
const shownFields = computed(
  () =>
    prepareExperienceFields(shownConfig.value.fields, values.value, locale.value) as FormFieldDefinition[]
);
const fieldFor = (name: string): FormFieldDefinition =>
  shownFields.value.find((field) => field.name === name) as FormFieldDefinition;
const sections = computed(() =>
  layoutFormSections(
    shownFields.value.map((field) => ({
      name: field.name,
      section: field.section,
      followUpOf: (field as { followUpOf?: string }).followUpOf,
    })),
    shownConfig.value.sections,
    ux.value("formUx.other")
  )
);
const steps = computed(() =>
  resolveFormSteps(
    shownConfig.value.steps,
    shownConfig.value.fields.map((field) => field.name),
    sections.value
  )
);
const validate = async (current: TableRecord) =>
  (await validateForm(shownConfig.value, cloneFormValue(current), formContext.value)).errors;
const close = (): void => {
  open.value = false;
  emit("cancel");
};
const session = useFormSession({
  options: () => props.config,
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
  steps: () => steps.value,
  showErrors: (next) => {
    errors.value = { ...errors.value, ...next };
  },
  restore: (next) => {
    values.value = { ...values.value, ...next };
  },
});
session.start();
const shownSections = computed(() => {
  const step = steps.value[Math.min(session.step.value, steps.value.length - 1)];
  const allowed = step ? new Set(step.fields) : undefined;
  return sections.value
    .map((section) => ({
      ...section,
      domId: `${formId}-section-${section.id}`,
      fields: allowed ? section.fields.filter((name) => allowed.has(name)) : section.fields,
    }))
    .filter((section) => section.fields.length > 0);
});
/** Anchors from three sections, or tabs on request: as in the table's form. */
const navMode = computed(() =>
  resolveSectionNav(session.experience.value.sectionNav, shownSections.value.length)
);
const activeSection = ref<string>();
const shownSection = computed(() =>
  navMode.value === "tabs" ? (activeSection.value ?? shownSections.value[0]?.id) : undefined
);
const selectSection = async (id: string): Promise<void> => {
  activeSection.value = id;
  if (navMode.value === "tabs") return;
  await nextTick();
  const domId = shownSections.value.find((section) => section.id === id)?.domId;
  document.getElementById(domId ?? "")?.scrollIntoView?.({ block: "start" });
};
const markers = computed(() =>
  requiredMarkers(
    shownFields.value.map((field) => field.name),
    new Set(
      shownFields.value
        .filter((field) => fieldIsRequired(field, formContext.value))
        .map((field) => field.name)
    ),
    session.experience.value.requiredMarker
  )
);
const computedValues = computed(() =>
  applyComputedValues(shownFields.value, values.value, formContext.value)
);
const visibleErrors = computed(() => (submitted.value ? errors.value : {}));
const changed = (field: FormFieldDefinition): boolean =>
  mode.value === "edit" &&
  !session.autoMode.value &&
  !field.readOnly &&
  !field.compute &&
  fieldValueChanged(values.value[field.name], initial.value[field.name]);
const focusField = async (name: string): Promise<void> => {
  const owner = shownSections.value.find((section) => section.fields.includes(name));
  if (owner && navMode.value === "tabs") activeSection.value = owner.id;
  await nextTick();
  root.value
    ?.querySelector<HTMLElement>(fieldCellSelector(name))
    ?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, select, [role="combobox"], button')
    ?.focus();
};
const reveal = async (): Promise<void> => {
  submitted.value = true;
  const first = firstErrorField(errors.value, shownFields.value.map((field) => field.name));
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
    values.value = initialFormValues(fullConfig.value, props.initialValues, baseContext());
    submitted.value = false;
    errors.value = {};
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
/** Cmd+Enter on macOS, Ctrl+Enter elsewhere: saves from any field. */
const shortcut = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
  if (event.defaultPrevented || event.isComposing) return;
  event.preventDefault();
  if (!event.repeat) save().catch(() => undefined);
};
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
    :description="description ?? config.description"
    :presentation="presentation"
    :width="width"
    :busy="busy"
    :close-label="ux('formUx.close')"
    @close="session.requestClose"
  >
    <form
      ref="root"
      class="yayaw-form yayaw-record-content"
      novalidate
      :data-record-form="config.id"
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
          <div class="yayaw-fx-form">
            <FormSectionNav
              v-if="navMode !== 'none'"
              :mode="navMode"
              :sections="shownSections"
              :errors="Object.fromEntries(shownSections.map((section) => [section.id, sectionErrorCount(section, visibleErrors)]))"
              :active="activeSection ?? shownSection"
              @select="selectSection"
            />
            <section
              v-for="section in shownSections"
              :id="section.domId"
              :key="section.id"
              class="yayaw-fx-section"
              :hidden="navMode === 'tabs' && section.id !== shownSection"
            >
              <h4 v-if="section.title" class="yayaw-fx-section-title">{{ section.title }}</h4>
              <div class="yayaw-fx-grid">
                <FormFieldFrame
                  v-for="name in section.fields"
                  :key="name"
                  :name="name"
                  :label="fieldFor(name).label"
                  :span="fieldGridSpan(fieldFor(name), section.columns)"
                  :marker="markers[name]"
                  :changed="changed(fieldFor(name))"
                  :hint-id="`${formId}-${name}-hint`"
                  @revert="setFieldValue(name, cloneFormValue(initial[name]))"
                >
                  <DynamicField
                    :field="fieldFor(name)"
                    :model-value="values[name]"
                    :context="formContext"
                    :error="errors[name]"
                    :errors="errors"
                    :touched="touched[name] || submitted"
                    :computed-value="computedValues[name]"
                    @update:model-value="setFieldValue(name, $event)"
                  />
                </FormFieldFrame>
              </div>
            </section>
          </div>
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
        :submit-label="config.submitLabel"
        :cancel-label="config.cancelLabel"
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
