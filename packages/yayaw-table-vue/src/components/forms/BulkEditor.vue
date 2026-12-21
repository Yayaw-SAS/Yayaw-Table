<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { useTableContext } from "../../context";
import {
  bulkBlockedFields,
  bulkFieldEditable,
  bulkFormConfig,
  bulkMixedDependenciesOf,
  bulkRuleContext,
  commonBulkValues,
  validateBulkDraft,
} from "../../bulk-form";
import {
  BULK_CONFIRM_ABOVE,
  type BulkEditPlan,
  type BulkFieldOperation,
  type BulkFindReplace,
  type BulkOperationField,
  type BulkOperationId,
  type BulkRowChange,
  type BulkRowResult,
  type BulkUpdateAdapter,
  bulkConfirmReasons,
  bulkEmptyValue,
  bulkFieldOperations,
  bulkFindReplaceOf,
  bulkItemCounts,
  bulkOperationFieldOf,
  bulkOperationIsAmount,
  bulkOperationMissingValue,
  bulkPlanChanges,
  bulkSummaryDetail,
  bulkSummaryText,
  bulkUndoChanges,
  bulkValueLabel,
  fillBulkWords,
  planBulkEdit,
  runBulkChanges,
  summarizeBulkValues,
} from "../../bulk-operations";
import { bulkWords, revealBulkRow } from "../../bulk-words";
import { cloneFormValue, initialFormValues, translateFormConfig, validateForm } from "../../form-runtime";
import { generateDataTypeFields } from "../../table-contracts";
import type { FormConfig, FormFieldContext, FormFieldDefinition, TableRecord } from "../../types";
import BulkEditPreview from "../bulk/BulkEditPreview.vue";
import BulkProgress from "../bulk/BulkProgress.vue";
import BulkResultList from "../bulk/BulkResultList.vue";
import BulkEditorFields, { type BulkDraftField } from "./BulkEditorFields.vue";
import DynamicField from "./DynamicField.vue";
import FormDialog from "./FormDialog.vue";

type BulkStep = "edit" | "preview" | "result" | "running";
const UNDO_DURATION_MS = 10_000;
/** Operations whose value is typed in the field's own editor. */
const usesEditor = (op: BulkOperationId): boolean => op === "replace" || op === "add" || op === "remove" || op === "append" || op === "swap";

const context = useTableContext();
const words = computed(() => bulkWords(context.locale, context.translations.value));
const settings = computed(() => context.config.table.bulkEdit);
// A bulk draft owns its targets: later selection changes never add rows.
const bulk = context.form.value.bulk ?? { ids: [], rows: [], completed: () => undefined };
const targets = bulk.ids.map((id, index) => ({ id, row: bulk.rows[index] ?? {} }));
const rows = targets.map(target => target.row);
const initial = commonBulkValues(rows);
const values = ref<TableRecord>(cloneFormValue(initial));
const errors = ref<Record<string, string>>({});
const touched = ref<Record<string, boolean>>({});
const applied = ref<string[]>([]);
const ops = ref<Record<string, BulkOperationId>>({});
const amounts = ref<Record<string, string>>({});
const finds = ref<Record<string, BulkFindReplace>>({});
const swapKeys = ref<Record<string, string[]>>({});
const step = ref<BulkStep>("edit");
const plan = ref<BulkEditPlan>();
const confirmed = ref(false);
const progress = ref({ done: 0, total: 0 });
const results = ref<BulkRowResult[]>([]);
const formError = ref<string>();
const opOf = (name: string): BulkOperationId => ops.value[name] ?? "keep";
const formType = computed(() => context.form.value.formType ?? context.formType ?? context.tableType ?? context.config.id);
const activeNames = computed(() => applied.value.filter(name => opOf(name) !== "keep"));
const formContext = computed<FormFieldContext>(() => ({
  bulkEdit: { ids: bulk.ids, rows: bulk.rows, fields: activeNames.value },
  formType: formType.value,
  initialData: initial,
  locale: context.locale,
  mode: "edit",
  row: initial,
  tableId: context.config.id,
  tableType: context.tableType ?? context.config.id,
  values: values.value,
  setFieldValue: (name, value) => setFieldValue(name, value),
  touchField: (name) => { touched.value[name] = true; },
  translations: context.translations.value,
}));
const columns = computed(() => context.config.columns.definitions as { id: string; accessorKey?: unknown; bulk?: FormFieldDefinition["bulk"]; unique?: boolean; options?: unknown }[]);
const columnOf = (name: string) => columns.value.find(column => (typeof column.accessorKey === "string" ? column.accessorKey : column.id) === name);
const config = computed<FormConfig>(() => {
  const selected = context.getFormConfig?.(formType.value, formContext.value) ?? {
    id: formType.value,
    fields: generateDataTypeFields(context.config.columns.definitions, values.value, bulk.rows) as FormFieldDefinition[],
  };
  const translated = translateFormConfig(selected);
  // Column-level `bulk` and `unique` reach fields of the same name.
  return {
    ...translated,
    fields: translated.fields.map(field => {
      const column = columnOf(field.name);
      return column ? { ...field, bulk: field.bulk ?? column.bulk, unique: field.unique ?? column.unique } : field;
    }),
  };
});
const ruleContext = computed(() => bulkRuleContext(config.value, formContext.value));
const fieldOf = (name: string) => config.value.fields.find(field => field.name === name);
const available = computed(() => config.value.fields.filter(field => !applied.value.includes(field.name) && bulkFieldEditable(field, ruleContext.value)));
const blocked = computed(() => bulkBlockedFields(config.value.fields.filter(field => !applied.value.includes(field.name)), ruleContext.value));
const validationConfig = computed<FormConfig>(() => {
  const base = bulkFormConfig(config.value, ruleContext.value);
  return { ...base, fields: base.fields.filter(field => usesEditor(opOf(field.name))) };
});
const draftValid = ref(true);
watch([validationConfig, ruleContext], async (_next, _previous, onCleanup) => {
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  if (!validationConfig.value.fields.length) {
    draftValid.value = true;
    return;
  }
  draftValid.value = false;
  try {
    const next = await validateBulkDraft(validationConfig.value, ruleContext.value);
    if (!cancelled) draftValid.value = next.valid;
  } catch {
    if (!cancelled) draftValid.value = false;
  }
}, { immediate: true });
const shapeOf = (field: FormFieldDefinition): BulkOperationField =>
  bulkOperationFieldOf(field, columnOf(field.name)?.options);
// A field a rule now hides or locks on some row leaves the draft (and the patch).
const shapes = computed(() => new Map(applied.value.flatMap(name => {
  const field = fieldOf(name);
  return field && bulkFieldEditable(field, ruleContext.value) ? [[name, shapeOf(field)] as const] : [];
})));
const itemsOf = (shape: BulkOperationField) => bulkItemCounts(shape, rows, value => bulkValueLabel(shape, value, words.value));
const operationOf = (name: string): BulkFieldOperation => {
  const op = opOf(name);
  // A plain copy: the planner clones the value, which a reactive proxy cannot be.
  if (op === "findReplace") return { op, value: bulkFindReplaceOf(finds.value[name]) };
  if (op === "swap") {
    const shape = shapes.value.get(name);
    const keys = swapKeys.value[name] ?? [];
    const from = (shape ? itemsOf(shape) : []).filter(item => keys.includes(item.key)).map(item => item.value);
    return { op, value: cloneFormValue({ from, to: values.value[name] }) };
  }
  return { op, value: cloneFormValue(bulkOperationIsAmount(op) ? amounts.value[name] : values.value[name]) };
};
/** What a field holds across the selection, shown before it joins the draft. */
const heldSummary = (name: string): { summary: string; summaryDetail: string } => {
  const shape = shapes.value.get(name);
  if (!shape) return { summary: "", summaryDetail: "" };
  const held = summarizeBulkValues(shape, rows, value => bulkValueLabel(shape, value, words.value));
  return { summary: bulkSummaryText(held, words.value), summaryDetail: bulkSummaryDetail(held, words.value) };
};
const drafts = computed<BulkDraftField[]>(() => applied.value.flatMap(name => {
  const field = fieldOf(name);
  const shape = shapes.value.get(name);
  if (!(field && shape)) return [];
  return [{
    field, shape,
    operations: bulkFieldOperations(shape),
    op: opOf(name),
    amount: amounts.value[name] ?? "",
    find: bulkFindReplaceOf(finds.value[name]),
    swapItems: opOf(name) === "swap" ? itemsOf(shape) : undefined,
    swapKeys: swapKeys.value[name] ?? [],
    ...heldSummary(name),
    missing: bulkOperationMissingValue(operationOf(name), context.locale),
    mixed: bulkMixedDependenciesOf(field, ruleContext.value),
  }];
}));
const canSave = computed(() => context.config.table.allowBulkEdit !== false);
const ready = computed(() => canSave.value && activeNames.value.length > 0 && draftValid.value && drafts.value.every(draft => !draft.missing));

const touchField = async (name: string): Promise<void> => {
  touched.value[name] = true;
  const result = await validateForm(validationConfig.value, values.value, ruleContext.value);
  errors.value = Object.fromEntries(Object.entries(result.errors).filter(([path]) => touched.value[path.split(".")[0] ?? path]));
};
function setFieldValue(name: string, value: unknown): void {
  if (step.value !== "edit") return;
  values.value = { ...values.value, [name]: value };
  if (touched.value[name]) touchField(name).catch(() => undefined);
}
const startValue = (op: BulkOperationId, name: string): unknown => {
  if (op === "add" || op === "remove") return [];
  if (op === "swap") return Array.isArray(initialFormValues(config.value, initial)[name]) ? [] : null;
  if (op === "append") return "";
  return initialFormValues(config.value, initial)[name];
};
const chooseOperation = (name: string, op: BulkOperationId): void => {
  ops.value = { ...ops.value, [name]: op };
  if (usesEditor(op)) values.value = { ...values.value, [name]: startValue(op, name) };
  else if (op === "clear") {
    const shape = shapes.value.get(name);
    values.value = { ...values.value, [name]: shape ? bulkEmptyValue(shape) : null };
  }
  delete errors.value[name];
  touched.value[name] = false;
};
const addField = (name: string): void => {
  if (!applied.value.includes(name)) applied.value = [...applied.value, name];
};
const removeField = (name: string): void => {
  applied.value = applied.value.filter(field => field !== name);
  ops.value = { ...ops.value, [name]: "keep" };
  delete errors.value[name];
};

const computePlan = (): BulkEditPlan => planBulkEdit({
  targets,
  fields: [...shapes.value.values()],
  operations: Object.fromEntries(applied.value.map(name => [name, operationOf(name)])),
  blockRow: row => (context.config.table.canEditRow?.(row) === false ? "" : undefined),
  blockedReason: words.value.blockedReadOnly,
  unknownValueReason: words.value.unknownValue,
  options: { locale: context.locale },
});
const adapter = (): BulkUpdateAdapter | undefined => {
  const actions = context.actions.value;
  if (!(actions?.onBulkUpdate || actions?.bulkUpdate || actions?.update)) return;
  return {
    onBulkUpdate: actions.onBulkUpdate,
    bulkUpdate: actions.bulkUpdate ? async (ids, patch) => await actions.bulkUpdate?.(ids, patch) ?? { success: false } : undefined,
    update: actions.update ? async (id, patch, mutation) => await actions.update?.(id, patch, mutation) ?? { success: false } : undefined,
  };
};
const transformed = (changes: BulkRowChange[]): Promise<BulkRowChange[]> => {
  const transform = config.value.transform;
  return transform
    ? Promise.all(changes.map(async change => ({ ...change, patch: await transform(change.patch, { ...formContext.value, row: change.row }) })))
    : Promise.resolve(changes);
};
const undoFor = (target: BulkEditPlan, succeeded: string[]): (() => Promise<void>) | undefined => {
  const send = adapter();
  if (settings.value?.undo === false || !send || target.irreversible) return;
  return async () => {
    const outcome = await runBulkChanges(await transformed(bulkUndoChanges(target, succeeded)), send);
    const failed = outcome.filter(result => !result.success).length;
    if (failed) toast.error(fillBulkWords(words.value.undoFailed, { count: failed }));
    else toast.success(fillBulkWords(words.value.undone, { count: outcome.length }));
    await context.refresh();
  };
};
const close = (): void => {
  if (step.value !== "running") context.form.value = { ...context.form.value, open: false };
};
const run = async (target: BulkEditPlan, only?: readonly string[]): Promise<void> => {
  const send = adapter();
  if (!send) {
    formError.value = words.value.notConfigured;
    return;
  }
  formError.value = undefined;
  const changes = bulkPlanChanges(target).filter(change => !only || only.includes(change.id));
  step.value = "running";
  progress.value = { done: 0, total: changes.length };
  try {
    const outcome = await runBulkChanges(await transformed(changes), send, (done, total) => { progress.value = { done, total }; });
    const merged = only ? [...results.value.filter(result => !only.includes(result.id)), ...outcome] : outcome;
    results.value = merged;
    const succeeded = outcome.filter(result => result.success).map(result => result.id);
    if (succeeded.length) {
      bulk.completed(succeeded);
      await context.refresh();
    }
    if (merged.every(result => result.success)) {
      const all = merged.map(result => result.id);
      step.value = "edit";
      context.form.value = { ...context.form.value, open: false };
      const message = fillBulkWords(words.value.updatedToast, { count: all.length });
      const undo = undoFor(target, all);
      if (undo) toast.success(message, { duration: UNDO_DURATION_MS, action: { label: words.value.undo, onClick: () => { undo().catch(() => undefined); } } });
      else toast.success(message);
      return;
    }
    step.value = "result";
  } catch (cause) {
    formError.value = cause instanceof Error ? cause.message : String(cause);
    step.value = "preview";
  }
};
const reasons = computed(() => plan.value ? bulkConfirmReasons(plan.value, settings.value?.confirmAbove ?? BULK_CONFIRM_ABOVE) : []);
const openPreview = async (): Promise<void> => {
  if (!ready.value) return;
  const result = await validateForm(validationConfig.value, values.value, ruleContext.value);
  errors.value = result.errors;
  if (Object.keys(result.errors).length) return;
  const next = computePlan();
  plan.value = next;
  confirmed.value = false;
  if (settings.value?.preview === false && !reasons.value.length && next.changed) {
    await run(next);
    return;
  }
  step.value = "preview";
};
const labels = computed(() => Object.fromEntries((plan.value?.rows ?? []).map(row => [row.id, row.label])));
const failedIds = computed(() => results.value.filter(result => !result.success).map(result => result.id));
const formatPreview = (name: string, value: unknown): string => {
  const shape = shapes.value.get(name);
  return shape ? bulkValueLabel(shape, value, words.value) : String(value ?? "");
};
const count = targets.length;
const title = computed(() => (count === 1 ? words.value.titleOne : words.value.titleMany).replace("{count}", String(count)));
</script>

<template>
  <FormDialog
    :open="context.form.value.open"
    :title="title"
    :description="words.description"
    :presentation="context.config.presentation ?? config.presentation ?? context.config.form?.presentation ?? context.config.form?.layout?.mode"
    bulk
    :width="config.width ?? context.config.form?.width ?? context.config.form?.layout?.width"
    :busy="step === 'running'"
    :close-label="words.close"
    :return-focus="context.form.value.returnFocus"
    @close="close"
  >
    <form class="yayaw-form yayaw-record-content yayaw-bulk-form" novalidate :data-bulk-step="step" @submit.prevent="step === 'edit' && openPreview()">
      <div class="yayaw-record-body">
        <p v-if="formError" class="yayaw-error" role="alert">{{ formError }}</p>
        <fieldset v-show="step === 'edit'" class="yayaw-form-fields" :disabled="!canSave">
          <BulkEditorFields :drafts="drafts" :available="available" :blocked="blocked" :held-summary="heldSummary" :words="words" :disabled="!canSave"
            @add="addField" @remove="removeField" @operation="chooseOperation" @amount="(name, value) => { amounts = { ...amounts, [name]: value }; }"
            @find="(name, value) => { finds = { ...finds, [name]: value }; }"
            @swap="(name, keys) => { swapKeys = { ...swapKeys, [name]: keys }; }">
            <template #field="{ field }">
              <DynamicField :field="field" :model-value="values[field.name]" :context="ruleContext" :error="errors[field.name]" :errors="errors" :touched="touched[field.name]" @update:model-value="setFieldValue(field.name, $event)" />
            </template>
          </BulkEditorFields>
        </fieldset>
        <BulkEditPreview v-if="step === 'preview' && plan" v-model:confirmed="confirmed" :plan="plan" :reasons="reasons" :format="formatPreview" :words="words" />
        <BulkProgress v-if="step === 'running'" :done="progress.done" :total="progress.total" :words="words" />
        <BulkResultList v-if="step === 'result'" :results="results" :labels="labels" :words="words" retry :on-show-row="settings?.onShowRow ?? revealBulkRow" @retry="plan && run(plan, failedIds)" />
      </div>
      <footer class="yayaw-record-footer">
        <template v-if="step === 'edit'">
          <button type="button" class="yayaw-button yayaw-button-outline" @click="close">{{ words.cancel }}</button>
          <button type="submit" class="yayaw-button" :disabled="!ready">
            {{ settings?.preview === false ? (count === 1 ? words.applyOne : words.applyMany).replace("{count}", String(count)) : words.preview }}
          </button>
        </template>
        <template v-else-if="step === 'preview' && plan">
          <button type="button" class="yayaw-button yayaw-button-outline" @click="step = 'edit'">{{ words.back }}</button>
          <button type="button" class="yayaw-button" :class="{ 'yayaw-button-danger': reasons.includes('clear') }" data-bulk-apply="" :disabled="!plan.changed || (reasons.length > 0 && !confirmed)" @click="run(plan)">
            {{ plan.changed === 1 ? words.applyChangesOne : fillBulkWords(words.applyChanges, { count: plan.changed }) }}
          </button>
        </template>
        <button v-else-if="step === 'running'" type="button" class="yayaw-button" disabled>{{ words.saving }}</button>
        <button v-else type="button" class="yayaw-button" @click="close">{{ words.done }}</button>
      </footer>
    </form>
  </FormDialog>
</template>
