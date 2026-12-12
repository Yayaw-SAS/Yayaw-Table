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
import {
  applyComputedValues,
  applyPrefill,
  classifySaveOutcome,
  fieldCellSelector,
  fieldGridSpan,
  fieldValueChanged,
  firstErrorField,
  formDensityGap,
  formDraftKey,
  layoutFormSections,
  normalizeFieldErrors,
  prepareExperienceFields,
  requiredMarkers,
  resolveFormSteps,
  resolveSectionNav,
  ruleHints,
  sectionErrorCount,
  sectionStartsOpen,
  splitSeparateSaves,
} from "../../form-experience";
import { formConditions, fieldIsRequired } from "../../form-runtime";
import { useFormSession } from "../../composables/use-form-session";
import { useFormUx } from "../../composables/use-form-ux";
import FormSessionBanners from "./FormSessionBanners.vue";
import FormSessionFooter from "./FormSessionFooter.vue";
import FormErrorSummary from "./FormErrorSummary.vue";
import FormSectionNav from "./FormSectionNav.vue";
import FormFieldFrame from "./FormFieldFrame.vue";
import RecordForm from "./RecordForm.vue";
import { useStackedCreate } from "../../composables/use-field-create";
import { ChevronDown } from "lucide-vue-next";
import "../../form-experience.css";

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
const generatedFields = (): FormFieldDefinition[] => {
  const fields = generateDataTypeFields(context.config.columns.definitions, { ...context.form.value.row, ...values.value }, context.form.value.bulk?.rows) as FormFieldDefinition[];
  // A column's group titles the section of its field.
  const groups = new Map(context.config.columns.definitions.map((column) => [column.id, column.group]));
  return fields.map((field) => (field.section || !groups.get(field.name) ? field : { ...field, section: groups.get(field.name) }));
};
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
  (shownFields.value.find((field) => field.name === name) ??
    config.value.fields.find((field) => field.name === name))!;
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
const closeNow = (): void => {
  if (!submitting.value)
    context.form.value = { ...context.form.value, open: false };
};
// Escape, the close button and outside clicks keep unsaved changes behind the discard guard.
const close = (): void => {
  if (isBulk.value) closeNow();
  else session.requestClose();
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
// The record form's experience (not bulk editing): session, sections, steps, markers and Revert.
const { ux } = useFormUx();
const submitted = ref(false);
const prefilled = ref<Record<string, string>>({});
const formRoot = ref<HTMLElement>();
const summary = ref<{ focus: () => void }>();
const shownFields = computed<FormFieldDefinition[]>(() =>
  isBulk.value
    ? config.value.fields
    : (prepareExperienceFields(config.value.fields, values.value, context.locale) as FormFieldDefinition[])
);
const sectionShapes = computed(() =>
  layoutFormSections(
    shownFields.value.map((field) => ({
      name: field.name,
      section: field.section,
      followUpOf: (field as { followUpOf?: string }).followUpOf,
    })),
    config.value.sections,
    ux.value("formUx.other")
  )
);
const stepList = computed(() =>
  resolveFormSteps(
    config.value.steps,
    config.value.fields.map((field) => field.name),
    sectionShapes.value
  )
);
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
  active: () => context.form.value.open && !isBulk.value,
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
  steps: () => stepList.value,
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
const currentStep = computed(() => stepList.value[Math.min(session.step.value, stepList.value.length - 1)]);
const visibleSections = computed(() => {
  const step = currentStep.value;
  const allowed = step
    ? new Set(step.fields.flatMap((name) => {
        const followUp = shownFields.value.find((field) => (field as { followUpOf?: string }).followUpOf === name);
        return followUp ? [name, followUp.name] : [name];
      }))
    : undefined;
  return sectionShapes.value
    .map((section) => ({
      ...section,
      domId: `${formId}-section-${section.id}`,
      fields: allowed ? section.fields.filter((name) => allowed.has(name)) : section.fields,
    }))
    .filter((section) => section.fields.length > 0);
});
const formId = `yayaw-form-${Math.random().toString(36).slice(2, 10)}`;
const navMode = computed(() => resolveSectionNav(session.experience.value.sectionNav, visibleSections.value.length));
const activeSection = ref<string>();
const openSections = ref<Record<string, boolean>>({});
const visibleErrors = computed(() => (submitted.value ? errors.value : {}));
const requiredSet = computed(
  () => new Set(shownFields.value.filter((field) => fieldIsRequired(field, ruledContext.value)).map((field) => field.name))
);
const markers = computed(() =>
  requiredMarkers(
    shownFields.value.map((field) => field.name),
    requiredSet.value,
    session.experience.value.requiredMarker
  )
);
const hints = computed(() => {
  const conditions = formConditions(ruledContext.value);
  return ruleHints(
    (ruledContext.value.formRules?.rules ?? []) as never,
    (conditions as { matched?: Set<string> } | undefined)?.matched ?? new Set<string>()
  );
});
const computedValues = computed(() => applyComputedValues(shownFields.value, values.value, ruledContext.value));
const sectionOpen = (section: (typeof visibleSections.value)[number], index: number): boolean =>
  openSections.value[section.id] ??
  sectionStartsOpen(section, { index, errors: visibleErrors.value, required: requiredSet.value });
const toggleSection = (section: (typeof visibleSections.value)[number], index: number): void => {
  openSections.value = { ...openSections.value, [section.id]: !sectionOpen(section, index) };
};
const shownSection = computed(() =>
  navMode.value === "tabs" ? (activeSection.value ?? visibleSections.value[0]?.id) : undefined
);
const selectSection = async (id: string): Promise<void> => {
  activeSection.value = id;
  openSections.value = { ...openSections.value, [id]: true };
  if (navMode.value === "tabs") return;
  await nextTick();
  const domId = visibleSections.value.find((section) => section.id === id)?.domId;
  document.getElementById(domId ?? "")?.scrollIntoView?.({ block: "start" });
};
const fieldChanged = (field: FormFieldDefinition): boolean =>
  !session.autoMode.value &&
  context.form.value.mode !== "create" &&
  !field.readOnly &&
  !field.compute &&
  fieldValueChanged(values.value[field.name], initial.value[field.name]);
const revert = (name: string): void => setFieldValue(name, cloneFormValue(initial.value[name]));
/** Focus a field (from the error summary or after a failed save), opening its section. */
const focusField = async (name: string): Promise<void> => {
  const section = visibleSections.value.find((candidate) => candidate.fields.includes(name));
  if (section) {
    openSections.value = { ...openSections.value, [section.id]: true };
    activeSection.value = section.id;
  }
  await nextTick();
  const cell = formRoot.value?.querySelector<HTMLElement>(fieldCellSelector(name));
  cell?.scrollIntoView?.({ block: "center" });
  cell?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, select, [role="combobox"], button')?.focus();
};
let focusAfterSubmit = false;
const revealErrors = async (): Promise<void> => {
  submitted.value = true;
  // While saving, the fields are disabled: the focus moves once they are enabled again.
  if (submitting.value) {
    focusAfterSubmit = true;
    return;
  }
  const first = firstErrorField(errors.value, shownFields.value.map((field) => field.name));
  if (first) await focusField(first);
  else if (errors.value.form) {
    await nextTick();
    summary.value?.focus();
  }
};
// A choice can prefill other fields (`field.afterChange`), never over what the person typed.
let prefillRequest: AbortController | undefined;
watch(
  () => config.value.fields.filter((field) => field.afterChange).map((field) => values.value[field.name]),
  async (next, previous) => {
    if (isBulk.value || loading.value || !previous) return;
    const changedField = config.value.fields
      .filter((field) => field.afterChange)
      .find((_field, index) => JSON.stringify(next[index]) !== JSON.stringify(previous[index]));
    if (!changedField?.afterChange) return;
    prefillRequest?.abort();
    const request = new AbortController();
    prefillRequest = request;
    const typed = new Set(Object.keys(touched.value).filter((name) => touched.value[name] && name !== changedField.name));
    try {
      const patch = await changedField.afterChange(values.value[changedField.name], ruledContext.value, request.signal);
      if (request.signal.aborted || !patch) return;
      const result = applyPrefill(values.value, patch, { touched: typed, overwrite: changedField.afterChangeOverwrite });
      values.value = result.values as TableRecord;
      prefilled.value = {
        ...prefilled.value,
        ...Object.fromEntries(result.filled.map((name) => [name, changedField.label])),
      };
    } catch {
      // A failed prefill leaves the fields as they are.
    }
  }
);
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
  values.value = initialFormValues(config.value, selected.row ?? selected.initial, formContext.value);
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
    if (!controller.signal.aborted) {
      loading.value = false;
      submitted.value = false;
      prefilled.value = {};
      if (!selected.bulk) session.start();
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
  if (!isBulk.value) {
    // A wizard moves on until its last step; an unchanged or locked form does not save.
    if (!session.lastStep.value) {
      await session.nextStep();
      return;
    }
    if (session.footer.value.primaryDisabled || session.uncertain.value !== undefined || session.autoMode.value) return;
  }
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
    if (Object.keys(validated.errors).length) {
      if (!selected.bulk) await revealErrors();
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
    if (!bulkCanSave(currentConfig.fields)) {
      errors.value.form = label(
        "bulkEditDenied",
        "These rows can no longer be edited."
      );
      return;
    }
    // Sub-objects saved apart leave the record's payload and are saved by their own handler.
    const split = selected.bulk
      ? { main: payload, separate: [] }
      : splitSeparateSaves(payload, currentConfig.fields, new Set(session.changed.value.length ? session.changed.value : Object.keys(payload)));
    const result = selected.bulk
      ? await context.actions.value?.bulkUpdate?.(
          [...selected.bulk.ids],
          payload
        )
      : selected.mode === "create"
      ? await context.actions.value?.create?.(split.main)
      : await context.actions.value?.update?.(
          context.getRowId(selected.row ?? {}),
          split.main,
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
    if (!selected.bulk && (result as { uncertain?: boolean } | undefined)?.uncertain) {
      // The answer was lost: lock the form instead of letting it send again.
      session.setUncertain(result?.error ?? "");
      return;
    }
    if (!result?.success) {
      errors.value = {
        ...normalizeFieldErrors(result?.fieldErrors),
        form: result?.error ?? "The form could not be saved",
      };
      if (completed.length) await context.refresh();
      if (!selected.bulk) await revealErrors();
      return;
    }
    if (!selected.bulk) {
      const savedRow = { ...selected.row, ...(result.data && typeof result.data === "object" ? result.data : {}) } as TableRecord;
      await saveSeparately(split.separate as { field: FormFieldDefinition; value: unknown }[], savedRow);
      session.clearDraft();
    }
    if (!selected.bulk && selected.mode === "create" && session.createAnother.value) {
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
      message: selected.bulk
        ? label("bulkUpdated", "Selected rows updated")
        : selected.mode === "create"
        ? label("rowCreated", "Row created")
        : label("rowUpdated", "Row updated"),
    };
    await context.refresh();
  } catch (cause) {
    const outcome = classifySaveOutcome({ error: cause });
    if (context.form.value === selected && !selected.bulk && outcome.kind === "uncertain")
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
    if (!isBulk.value) submitted.value = true;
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
      <p v-if="loadError || (isBulk && errors.form)" class="yayaw-error" role="alert">
        {{ loadError ?? errors.form }}
      </p>
      <FormSessionBanners v-if="!isBulk" :session="session" />
      <FormErrorSummary
        v-if="!isBulk && submitted"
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
        <div
          v-else
          ref="formRoot"
          class="yayaw-fx-form"
          :data-density="session.experience.value.density"
          :style="{ '--form-gap': formDensityGap(session.experience.value.density) }"
        >
          <FormSectionNav
            v-if="navMode !== 'none'"
            :mode="navMode"
            :sections="visibleSections"
            :errors="Object.fromEntries(visibleSections.map((section) => [section.id, sectionErrorCount(section, visibleErrors)]))"
            :active="activeSection ?? shownSection"
            @select="selectSection"
          />
          <section
            v-for="(section, index) in visibleSections"
            :id="section.domId"
            :key="section.id"
            class="yayaw-form-section yayaw-fx-section"
            :hidden="navMode === 'tabs' && section.id !== shownSection"
          >
            <header v-if="section.title || section.description">
              <h4 v-if="section.title" class="yayaw-fx-section-title">
                <button
                  v-if="section.collapsible"
                  type="button"
                  class="yayaw-fx-section-toggle"
                  :aria-expanded="sectionOpen(section, index)"
                  :aria-controls="`${section.domId}-content`"
                  @click="toggleSection(section, index)"
                >
                  <ChevronDown :size="16" aria-hidden="true" />
                  {{ section.title }}
                  <template v-if="sectionErrorCount(section, visibleErrors)">
                    <span aria-hidden="true" class="yayaw-fx-badge">{{ sectionErrorCount(section, visibleErrors) }}</span>
                    <span class="yayaw-sr-only">{{ ux("formUx.sectionErrors", { count: sectionErrorCount(section, visibleErrors) }) }}</span>
                  </template>
                </button>
                <template v-else>{{ section.title }}</template>
              </h4>
              <p v-if="section.description" class="yayaw-fx-section-description">{{ section.description }}</p>
            </header>
            <div
              :id="`${section.domId}-content`"
              class="yayaw-form-grid yayaw-fx-grid"
              :hidden="!sectionOpen(section, index)"
            >
              <FormFieldFrame
                v-for="name in section.fields"
                :key="name"
                :name="name"
                :label="fieldFor(name).label"
                :span="fieldGridSpan(fieldFor(name), section.columns)"
                :marker="markers[name]"
                :changed="fieldChanged(fieldFor(name))"
                :hint="hints[name]"
                :hint-id="`${formId}-${name}-hint`"
                :note="prefilled[name] ? ux('formUx.prefilled', { label: prefilled[name] }) : undefined"
                @revert="revert(name)"
              >
                <DynamicField
                  :field="fieldFor(name)"
                  :model-value="values[name]"
                  :context="ruledContext"
                  :error="errors[name]"
                  :errors="errors"
                  :touched="touched[name]"
                  :described-extra="hints[name] ? `${formId}-${name}-hint` : undefined"
                  :computed-value="computedValues[name]"
                  @update:model-value="setFieldValue(name, $event)"
                />
              </FormFieldFrame>
            </div>
          </section>
        </div>
      </fieldset>
      </div>
      <FormSessionFooter
        v-if="!isBulk"
        :session="session"
        :mode="sessionMode"
        :disabled="submitting || loading || Boolean(loadError)"
        :submit-label="submitting ? kitLabel('form.saving') : config.submitLabel"
        :cancel-label="config.cancelLabel"
        :allow-create-another="session.experience.value.createAnother"
        @submit="submit"
      />
      <footer v-else class="yayaw-record-footer">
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
