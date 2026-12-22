<script setup lang="ts">
import { type Component, computed, inject, nextTick, provide, onBeforeUnmount, onMounted, ref, shallowRef, useSlots, watch } from "vue";
import { Clock3, Ellipsis, History, Pencil, Trash2 } from "lucide-vue-next";
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger, TabsContent, TabsList, TabsRoot, TabsTrigger } from "reka-ui";
import { deleteConfirmationMatches, deleteConfirmationValue, detailActivity, detailDate, detailDisplay, detailEmptyAction, detailFieldName, detailKeyFields, detailLabels, detailSuggestion, detailLayout, detailSections, detailTitle, detailValue, type DetailField, type DetailRecord, type RecordDetailsConfig } from "../../record-details";
import type { ColumnDefinition, FormConfig, TableRecord } from "../../types";
import { formEditsField, standaloneEditSource, type RecordDetailsForm, type RecordSavePatch } from "../../composables/record-field-form";
import { cloneFormValue } from "../../form-runtime";
import { formUxLocaleKey } from "../../composables/use-form-ux";
import { tableContextKey } from "../../context";
import RecordForm from "../forms/RecordForm.vue";
import FormDialog from "../forms/FormDialog.vue";
import RecordSurfaceHeader from "../forms/RecordSurfaceHeader.vue";
import DetailValue from "./DetailValue.vue";
import RecordActivity from "./RecordActivity.vue";
import RelatedRecords from "./RelatedRecords.vue";
import TypedConfirmation from "./TypedConfirmation.vue";
import RecordFieldEditor from "./RecordFieldEditor.vue";
import "../../record-details.css";
import type { DetailActivity, DetailHeaderAction, DetailRevertHandler } from "../../record-details";
import { useLayerTarget } from "../../composables/use-layer";

const layerTarget = useLayerTarget();

const props = withDefaults(defineProps<{
  editing?: boolean;
  editorBusy?: boolean;
  row: DetailRecord;
  config: RecordDetailsConfig;
  columns?: ColumnDefinition[];
  locale?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  onPlanning?: (row: DetailRecord) => void;
  onDelete?: (row: DetailRecord) => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string };
  onRevertActivity?: DetailRevertHandler;
  /** Whether a value is edited in place (the table's form edits that field). */
  fieldEditable?: (field: DetailField) => boolean;
  /** Outside a table, with `can-edit`: the form that edits this record, its values in place and all of them ("Edit all"). */
  form?: RecordDetailsForm;
  /** Saves the values edited with `form`; answers as table actions do. Give the record its new `row` on `saved`. */
  savePatch?: RecordSavePatch;
  /** The form's labels outside a table. */
  translations?: Record<string, unknown>;
}>(), { columns: () => [], locale: "en", canEdit: false, canDelete: false });
const emit = defineEmits<{ close: []; edit: [row: DetailRecord]; deleted: [row: DetailRecord]; reverted: [entry: DetailActivity]; saved: [patch: TableRecord, row: TableRecord] }>();
const editButton = ref<HTMLButtonElement>();
const table = inject(tableContextKey, undefined);
provide(formUxLocaleKey, {
  locale: computed(() => props.locale),
  translations: computed(() => props.translations ?? table?.translations.value),
});
// Outside a table, `form` and `savePatch` make the record its own editor.
const source = computed(() => props.form && props.savePatch ? standaloneEditSource({
  form: props.form,
  savePatch: props.savePatch,
  saved: (patch, row) => emit("saved", patch, row),
  locale: props.locale,
  translations: props.translations ?? table?.translations.value,
}) : undefined);
const formBusy = ref(false);
const editingAll = ref(false);
const showsForm = computed(() => Boolean(props.editing) || editingAll.value);
watch(showsForm, async (editing, previous) => { if (previous && !editing) { await nextTick(); (editButton.value ?? menuTrigger.value)?.focus(); } });
const menuTrigger = ref<HTMLButtonElement>();
const labels = computed(() => detailLabels(props.locale, props.config.labels));
const actionPending = ref(false);
const actionFailure = shallowRef<{ row: DetailRecord; message: string }>();
const runAction = async (action: DetailHeaderAction) => {
  const row = props.row;
  actionPending.value = true;
  actionFailure.value = undefined;
  try {
    await action.handler(row);
  } catch (error) {
    actionFailure.value = {
      row,
      message: error instanceof Error ? error.message : labels.value.headerActionError,
    };
  } finally {
    actionPending.value = false;
  }
};
const title = computed(() => detailTitle(props.config, props.row, labels.value.record));
const sections = computed(() => detailSections(props.config, props.columns, props.row, labels.value.details));
const split = computed(() => detailKeyFields(props.config, detailLayout(props.config, props.columns, props.row, labels.value.details)));
const layout = computed(() => split.value.layout);
const keyFields = computed(() => split.value.keyFields);
// Values edit one at a time where they are shown; "Edit all" and Delete move to the ⋯ menu.
const sourceFields = computed(() => source.value?.form(source.value.formContext(props.row as TableRecord)).fields);
const editInPlace = computed(() => props.canEdit && Boolean(props.fieldEditable || source.value) && props.config.editMode !== "form");
const editingField = ref<string>();
const editable = (field: DetailField): boolean => editInPlace.value && (!sourceFields.value || formEditsField(sourceFields.value, field)) && (props.fieldEditable?.(field) ?? Boolean(sourceFields.value));
const isEmpty = (field: DetailField): boolean => detailDisplay(field, detailValue(props.row, field), props.row, props.locale, labels.value).kind === "empty";
const article = ref<HTMLElement>();
const finishField = async (id: string): Promise<void> => {
  editingField.value = undefined;
  await nextTick();
  [...(article.value?.querySelectorAll<HTMLElement>("[data-edit-field]") ?? [])].find(item => item.dataset.editField === id)?.focus();
};
const editAll = (): void => {
  editingField.value = undefined;
  if (source.value) editingAll.value = true;
  else emit("edit", props.row);
};
// The whole form follows the details' sections when it declares none, as the table's does.
const allForm = computed<FormConfig | undefined>(() => {
  if (!(source.value && editingAll.value)) return undefined;
  const form = source.value.form(source.value.formContext(props.row as TableRecord));
  if (form.sections?.length || form.fields.some(field => field.section)) return form;
  const names = new Set(form.fields.map(field => field.name));
  const sectionsOfForm = layout.value.flatMap(item => {
    if (item.kind !== "fields") return [];
    const own = item.section.fields.map(detailFieldName).filter(name => names.delete(name));
    return own.length ? [{ id: item.section.id, title: item.section.title, fields: own }] : [];
  });
  return sectionsOfForm.length ? { ...form, sections: names.size ? [...sectionsOfForm, { id: "__rest", fields: [...names] }] : sectionsOfForm } : form;
});
const submitAll = async (values: TableRecord) => {
  const record = props.row as TableRecord;
  const sent = cloneFormValue(values);
  const result = await source.value?.patch(record, values) as Awaited<ReturnType<RecordSavePatch>>;
  if (!result || (result.success && !result.uncertain)) await source.value?.saved(record, sent);
  return result;
};
const saveFormPatch = async (patch: TableRecord) => submitAll(patch);
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
// Cmd+E (Ctrl+E elsewhere) opens "Edit all" from anywhere in the record surface.
const editShortcut = (event: KeyboardEvent): void => {
  const content = article.value;
  const root = content?.closest<HTMLElement>('[role="dialog"]') ?? content;
  if (!(props.canEdit && root && event.target instanceof Node && root.contains(event.target))) return;
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "e") {
    event.preventDefault();
    editAll();
  }
};
onMounted(() => document.addEventListener("keydown", editShortcut));
onBeforeUnmount(() => document.removeEventListener("keydown", editShortcut));
const slots = useSlots();
// A custom section shows when the host renders it: `#record-section-<id>` or `#record-section`.
// `#detail-field` renders every field without its own `#detail-<id>`; rendering nothing keeps the standard value.
const customSlot = (id: string): `record-section${string}` | undefined => ([`record-section-${id}`, "record-section"] as const).find(name => slots[name]);
const fieldSlot = (id: string): `detail-${string}` => (slots[`detail-${id}`] || !slots["detail-field"] ? `detail-${id}` : "detail-field");
const fields = computed(() => sections.value.flatMap(section => section.fields));
const activity = computed(() => detailActivity(props.config, props.row));
const updated = computed(() => props.config.updatedAt?.(props.row));
const updatedBy = computed(() => props.config.updatedBy?.(props.row));
// A suggestion above the fields; answered once, it hides until the record offers another.
const answeredSuggestion = ref<string>();
const suggestionPending = ref(false);
const suggestion = computed(() => {
  const offered = detailSuggestion(props.config, props.row);
  return offered && answeredSuggestion.value !== (offered.id ?? offered.title) ? offered : undefined;
});
async function answerSuggestion(action: "apply" | "dismiss") {
  const offered = suggestion.value;
  if (!offered || suggestionPending.value) return;
  suggestionPending.value = true;
  try {
    await props.config.onSuggestion?.({ action, row: props.row, suggestion: offered });
    answeredSuggestion.value = offered.id ?? offered.title;
  } finally {
    suggestionPending.value = false;
  }
}
const confirming = ref(false);
const deleting = ref(false);
const error = ref("");
const undoPending = ref(false);
const cancelButton = ref<HTMLButtonElement>();
const deletionTrigger = ref<HTMLButtonElement>();
const typedField = ref<InstanceType<typeof TypedConfirmation>>();
const typed = ref("");
const expected = computed(() => deleteConfirmationValue(props.config.deleteConfirmation, { row: props.row, title: title.value }, labels.value));
const confirmed = computed(() => deleteConfirmationMatches(expected.value, typed.value, props.config.deleteConfirmation));
const focusConfirmation = (event: Event): void => {
  event.preventDefault();
  if (expected.value === undefined) cancelButton.value?.focus();
  else typedField.value?.focus();
};
const requestDelete = (): void => {
  if (!props.canDelete || !props.onDelete || deleting.value) return;
  error.value = "";
  typed.value = "";
  confirming.value = true;
};
const confirmDelete = async (): Promise<void> => {
  if (!props.canDelete || !props.onDelete || deleting.value || !confirmed.value) return;
  deleting.value = true;
  error.value = "";
  try {
    const result = await props.onDelete(props.row);
    if (!result.success) throw new Error(result.error ?? labels.value.deleteError);
    confirming.value = false;
    // A completed mutation is never retried because a subsequent table refresh fails.
    emit("close");
    emit("deleted", props.row);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : labels.value.deleteError;
  } finally {
    deleting.value = false;
  }
};
</script>

<template>
  <FormDialog :open="true" :title="title" :presentation="config.presentation" :width="config.width" headerless
    :busy="confirming || deleting || undoPending || editorBusy || formBusy" :close-label="labels.close" @close="emit('close')">
    <slot v-if="editing" name="editor" />
    <RecordForm v-else-if="allForm" embedded mode="edit" :config="allForm" :title="title" :initial-values="(row as TableRecord)" :submit="submitAll" :save-patch="saveFormPatch" :locale="locale" :translations="translations" @busy="formBusy = $event" @saved="editingAll = false" @cancel="editingAll = false" />
    <article v-else ref="article" class="yayaw-detail yayaw-record-content" :aria-label="title" :aria-busy="deleting || undoPending">
      <RecordSurfaceHeader :title="title" :description="config.description?.(row)" :close-label="labels.close" :busy="confirming || deleting || undoPending" @close="emit('close')">
        <template #trailing>
          <DropdownMenuRoot v-if="config.headerActions?.length || (editInPlace && (canEdit || (canDelete && onDelete)))" :modal="false">
            <DropdownMenuTrigger as-child>
              <button :ref="(element) => { menuTrigger = (element as HTMLButtonElement | null) ?? undefined; if (editInPlace) deletionTrigger = (element as HTMLButtonElement | null) ?? undefined; }" type="button" class="yayaw-icon-button" :aria-label="labels.headerActions" :data-record-edit="editInPlace ? '' : undefined" :disabled="confirming || deleting || undoPending">
                <Ellipsis :size="16" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuPortal :to="layerTarget">
              <DropdownMenuContent class="yayaw-column-menu" align="end" :side-offset="4">
                <DropdownMenuItem v-if="editInPlace && canEdit" class="yayaw-column-menu-item yayaw-detail-menu-item" data-record-edit-all="" @select="editAll">
                  <Pencil :size="15" aria-hidden="true" />{{ labels.editAll }}<kbd class="yayaw-detail-kbd">{{ isMac ? "⌘E" : "Ctrl+E" }}</kbd>
                </DropdownMenuItem>
                <DropdownMenuItem v-for="action in config.headerActions" :key="action.id" class="yayaw-column-menu-item"
                  :disabled="actionPending" :class="{ 'yayaw-detail-action-danger': action.variant === 'destructive' }" @select="runAction(action)">
                  <component v-if="action.icon" :is="action.icon as Component" :size="16" aria-hidden="true" />
                  {{ action.label }}
                </DropdownMenuItem>
                <DropdownMenuItem v-if="editInPlace && canDelete && onDelete" class="yayaw-column-menu-item yayaw-detail-action-danger" data-record-delete="" @select="requestDelete">
                  <Trash2 :size="15" aria-hidden="true" />{{ labels.deleteMenu }}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenuPortal>
          </DropdownMenuRoot>
        </template>
        <div class="yayaw-detail-actions">
          <button v-if="canEdit && !editInPlace" ref="editButton" type="button" class="yayaw-button yayaw-button-outline" :disabled="confirming || deleting || undoPending" @click="editAll"><Pencil :size="15" aria-hidden="true" />{{ labels.edit }}</button>
          <button v-if="onPlanning" type="button" class="yayaw-button" @click="onPlanning(row)">{{ locale?.startsWith('fr') ? 'Planification' : 'Planning' }}</button>
          <button v-if="canDelete && onDelete && !editInPlace" ref="deletionTrigger" type="button" class="yayaw-button yayaw-detail-delete" :disabled="confirming || deleting || undoPending" @click="requestDelete"><Trash2 :size="15" aria-hidden="true" />{{ labels.delete }}</button>
        </div>
        <p v-if="actionFailure?.row === row" class="yayaw-detail-action-error" role="alert">{{ actionFailure.message }}</p>
        <dl v-if="keyFields.length" class="yayaw-detail-keys"><div v-for="field in keyFields" :key="field.id" class="yayaw-detail-field" :data-editable="editable(field) ? '' : undefined" :data-editing="editable(field) && editingField === field.id ? '' : undefined"><dt :id="`yayaw-detail-label-${field.id}`">{{ field.label }}</dt><dd><RecordFieldEditor v-if="editable(field) && editingField === field.id" :field="field" :row="row" :labels="labels" :source="source" @done="finishField(field.id)" /><template v-else-if="editable(field)"><span class="yayaw-detail-value"><span v-if="isEmpty(field)" class="yayaw-detail-add">{{ labels.addValue }}</span><slot v-else :name="fieldSlot(field.id)" :row="row" :value="detailValue(row, field)" :field="field"><DetailValue :field="field" :value="detailValue(row, field)" :row="row" :locale="locale" :labels="labels" /></slot></span><button type="button" class="yayaw-detail-edit-trigger" :data-edit-field="field.id" :aria-label="labels.editField.replaceAll('{field}', field.label)" :aria-describedby="`yayaw-detail-label-${field.id}`" :disabled="Boolean(editingField) || confirming || deleting" @click="editingField = field.id"><Pencil :size="14" aria-hidden="true" /></button></template><template v-else><slot :name="fieldSlot(field.id)" :row="row" :value="detailValue(row, field)" :field="field"><button v-if="detailEmptyAction(config, field, detailValue(row, field))" type="button" class="yayaw-detail-empty-action" :aria-label="`${config.emptyAction!.label} : ${field.label}`" @click="config.emptyAction!.onClick({ field, row })">{{ config.emptyAction!.label }}</button><DetailValue v-else :field="field" :value="detailValue(row, field)" :row="row" :locale="locale" :labels="labels" /></slot></template></dd></div></dl>
      </RecordSurfaceHeader>
      <div v-if="updated" class="yayaw-detail-meta"><Clock3 :size="14" aria-hidden="true" /><span>{{ labels.updated }} <time :datetime="updated instanceof Date ? updated.toISOString() : updated">{{ detailDate(updated, locale, true) }}</time><template v-if="updatedBy"> · {{ labels.by }} <strong>{{ updatedBy }}</strong></template></span></div>
      <TabsRoot default-value="details" :unmount-on-hide="false" class="yayaw-detail-tabs yayaw-record-content">
        <TabsList class="yayaw-detail-tablist" :aria-label="labels.record"><TabsTrigger value="details">{{ labels.details }}</TabsTrigger><TabsTrigger value="activity"><History :size="15" aria-hidden="true" />{{ labels.activity }}<span class="yayaw-detail-count">{{ activity.length }}</span></TabsTrigger></TabsList>
        <TabsContent value="details" class="yayaw-detail-body yayaw-record-body">
          <div v-if="suggestion" class="yayaw-detail-suggestion" data-detail-suggestion="">
            <span class="yayaw-detail-suggestion-text"><strong>{{ suggestion.title }}</strong><span v-if="suggestion.description">{{ suggestion.description }}</span></span>
            <span class="yayaw-detail-suggestion-actions">
              <button type="button" class="yayaw-button" :disabled="suggestionPending" @click="answerSuggestion('apply')">{{ suggestion.applyLabel }}</button>
              <button v-if="suggestion.dismissLabel" type="button" class="yayaw-button yayaw-button-outline" :disabled="suggestionPending" @click="answerSuggestion('dismiss')">{{ suggestion.dismissLabel }}</button>
            </span>
          </div>
          <template v-for="item in layout" :key="item.section.id">
            <RelatedRecords v-if="item.kind === 'related'" :section="item.section" :row="row" :labels="labels" :locale="locale" :load-related="config.loadRelated" :on-related-action="config.onRelatedAction" />
            <section v-else-if="item.kind === 'custom' && customSlot(item.section.id)" class="yayaw-detail-section" :data-custom-section="item.section.id">
              <h3>{{ item.section.title }}</h3><p v-if="item.section.description" class="yayaw-detail-description">{{ item.section.description }}</p>
              <slot :name="customSlot(item.section.id) ?? 'record-section'" :row="row" :section="item.section" />
            </section>
            <section v-else-if="item.kind === 'fields'" class="yayaw-detail-section"><h3>{{ item.section.title }}</h3><p v-if="item.section.description" class="yayaw-detail-description">{{ item.section.description }}</p><dl><div v-for="field in item.section.fields" :key="field.id" class="yayaw-detail-field" :data-editable="editable(field) ? '' : undefined" :data-editing="editable(field) && editingField === field.id ? '' : undefined"><dt :id="`yayaw-detail-label-${field.id}`">{{ field.label }}</dt><dd><RecordFieldEditor v-if="editable(field) && editingField === field.id" :field="field" :row="row" :labels="labels" :source="source" @done="finishField(field.id)" /><template v-else-if="editable(field)"><span class="yayaw-detail-value"><span v-if="isEmpty(field)" class="yayaw-detail-add">{{ labels.addValue }}</span><slot v-else :name="fieldSlot(field.id)" :row="row" :value="detailValue(row, field)" :field="field"><DetailValue :field="field" :value="detailValue(row, field)" :row="row" :locale="locale" :labels="labels" /></slot></span><button type="button" class="yayaw-detail-edit-trigger" :data-edit-field="field.id" :aria-label="labels.editField.replaceAll('{field}', field.label)" :aria-describedby="`yayaw-detail-label-${field.id}`" :disabled="Boolean(editingField) || confirming || deleting" @click="editingField = field.id"><Pencil :size="14" aria-hidden="true" /></button></template><template v-else><slot :name="fieldSlot(field.id)" :row="row" :value="detailValue(row, field)" :field="field"><button v-if="detailEmptyAction(config, field, detailValue(row, field))" type="button" class="yayaw-detail-empty-action" :aria-label="`${config.emptyAction!.label} : ${field.label}`" @click="config.emptyAction!.onClick({ field, row })">{{ config.emptyAction!.label }}</button><DetailValue v-else :field="field" :value="detailValue(row, field)" :row="row" :locale="locale" :labels="labels" /></slot></template></dd></div></dl></section>
          </template>
          <p v-if="!layout.length" class="yayaw-detail-empty">{{ labels.empty }}</p>
        </TabsContent>
        <TabsContent value="activity" class="yayaw-detail-body yayaw-record-body">
          <RecordActivity :row="row" :activity="activity" :fields="fields" :labels="labels" :locale="locale" :disabled="confirming || deleting" :on-revert-activity="onRevertActivity" :can-revert="config.canRevert" @pending="undoPending = $event" @reverted="emit('reverted', $event)" />
        </TabsContent>
      </TabsRoot>
    </article>
    <FormDialog v-if="confirming" :open="true" role="alertdialog" presentation="modal" width="min(460px, 94vw)" :title="labels.confirmDelete" :description="labels.deleteDescription" :busy="deleting" :return-focus="deletionTrigger" :close-label="labels.close" @close="confirming = false" @open-auto-focus="focusConfirmation">
      <div class="yayaw-detail-confirm"><strong>{{ title }}</strong><TypedConfirmation v-if="expected !== undefined" ref="typedField" v-model="typed" :expected="expected" :labels="labels" :confirmation="config.deleteConfirmation" :disabled="deleting" @submit="confirmDelete" /><p v-if="error" class="yayaw-error" role="alert">{{ error }}</p><div><button ref="cancelButton" type="button" class="yayaw-button yayaw-button-outline" :disabled="deleting" @click="confirming = false">{{ labels.cancel }}</button><button type="button" class="yayaw-button yayaw-button-danger" :disabled="deleting || !canDelete || !confirmed" @click="confirmDelete">{{ deleting ? labels.deleting : labels.delete }}</button></div></div>
    </FormDialog>
  </FormDialog>
</template>
