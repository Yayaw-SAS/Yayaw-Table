<script setup lang="ts">
import { computed, inject, nextTick, provide, onBeforeUnmount, onMounted, ref, shallowRef, useSlots, watch } from "vue";
import { Clock3, History, Pencil, Plus, Trash2 } from "lucide-vue-next";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "reka-ui";
import { deleteConfirmationMatches, deleteConfirmationValue, detailActivity, detailColumns, detailDate, detailFieldName, detailInPage, detailOffersEditAll, detailKeyFields, detailLabels, detailSuggestion, detailLayout, detailSections, detailTitle, type DetailField, type DetailRecord, type RecordDetailsConfig } from "../../record-details";
import type { ColumnDefinition, FormConfig, FormFieldContext, TableRecord } from "../../types";
import { formEditsField, standaloneEditSource, type RecordDetailsForm, type RecordSavePatch } from "../../composables/record-field-form";
import { cloneFormValue } from "../../form-runtime";
import { formUxLocaleKey } from "../../composables/use-form-ux";
import { tableContextKey } from "../../context";
import RecordForm from "../forms/RecordForm.vue";
import FormDialog from "../forms/FormDialog.vue";
import RecordSurfaceHeader from "../forms/RecordSurfaceHeader.vue";
import RecordActionsMenu from "./RecordActionsMenu.vue";
import RecordActivity from "./RecordActivity.vue";
import RelatedRecords from "./RelatedRecords.vue";
import TypedConfirmation from "./TypedConfirmation.vue";
import RecordFieldRow from "./RecordFieldRow.vue";
import "../../record-details.css";
import type { DetailActivity, DetailHeaderAction, DetailRevertHandler } from "../../record-details";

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
  /** With `config.header: "page"`: the element of the page that holds the record's actions, instead of the line of its tabs (`null` until it exists). */
  actionsTarget?: HTMLElement | null;
}>(), { columns: () => [], locale: "en", canEdit: false, canDelete: false, actionsTarget: undefined });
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
watch(showsForm, async (editing, previous) => { if (previous && !editing) { await nextTick(); (editButton.value ?? menu.value?.trigger)?.focus(); } });
const menu = ref<InstanceType<typeof RecordActionsMenu>>();
const inPage = computed(() => detailInPage(props.config));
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
const article = ref<HTMLElement>();
const finishField = async (id: string): Promise<void> => {
  editingField.value = undefined;
  await nextTick();
  [...(article.value?.querySelectorAll<HTMLElement>("[data-edit-field]") ?? [])].find(item => item.dataset.editField === id)?.focus();
};
// Without an Activity tab, the values stand alone.
const tabbed = computed(() => props.config.activityTab !== false);
const canEditAll = computed(() => props.canEdit && detailOffersEditAll(props.config));
const editAll = (): void => {
  editingField.value = undefined;
  if (source.value) editingAll.value = true;
  else emit("edit", props.row);
};
// The whole form follows the details' sections when it declares none, as the table's does.
const allForm = (context: FormFieldContext): FormConfig => {
  const form = source.value!.form({ ...context, formType: context.formType ?? "record" });
  if (form.sections?.length || form.blocks || form.fields.some(field => field.section)) return form;
  const names = new Set(form.fields.map(field => field.name));
  const sectionsOfForm = layout.value.flatMap(item => {
    if (item.kind !== "fields") return [];
    const own = item.section.fields.map(detailFieldName).filter(name => names.delete(name));
    return own.length ? [{ id: item.section.id, title: item.section.title, fields: own }] : [];
  });
  return sectionsOfForm.length ? { ...form, sections: names.size ? [...sectionsOfForm, { id: "__rest", fields: [...names] }] : sectionsOfForm } : form;
};
const submitAll = async (values: TableRecord) => {
  const record = props.row as TableRecord;
  const sent = cloneFormValue(values);
  const result = await source.value?.patch(record, values) as Awaited<ReturnType<RecordSavePatch>>;
  if (!result || (result.success && !result.uncertain)) await source.value?.saved(record, sent);
  return result;
};
const saveFormPatch = async (patch: TableRecord) => submitAll(patch);
// Cmd+E (Ctrl+E elsewhere) opens "Edit all" from anywhere in the record surface; in a page, also from its actions or from nowhere.
const editShortcut = (event: KeyboardEvent): void => {
  const content = article.value;
  const root = content?.closest<HTMLElement>('[role="dialog"]') ?? content;
  const { target } = event;
  if (!(canEditAll.value && root && target instanceof Node)) return;
  if (!(root.contains(target) || (inPage.value && (target === document.body || props.actionsTarget?.contains(target))))) return;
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
const deletionButton = ref<HTMLButtonElement>();
const deletionTrigger = computed(() => deletionButton.value ?? menu.value?.trigger);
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
const menuProps = computed(() => ({
  labels: labels.value,
  actions: props.config.headerActions,
  busy: confirming.value || deleting.value || undoPending.value,
  pending: actionPending.value,
  canEdit: editInPlace.value && canEditAll.value,
  canDelete: editInPlace.value && props.canDelete && Boolean(props.onDelete),
}));
const hasMenu = computed(() => Boolean(menuProps.value.actions?.length || menuProps.value.canEdit || menuProps.value.canDelete));
const rowProps = (field: DetailField) => ({
  field,
  row: props.row,
  config: props.config,
  labels: labels.value,
  locale: props.locale,
  source: source.value,
  editable: editable(field),
  editing: editingField.value === field.id,
  busy: Boolean(editingField.value) || confirming.value || deleting.value,
});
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
    <RecordForm v-else-if="source && editingAll" embedded mode="edit" :config="allForm" :title="inPage ? labels.editAll : title" :initial-values="(row as TableRecord)" :submit="submitAll" :save-patch="saveFormPatch" :locale="locale" :translations="translations" @busy="formBusy = $event" @saved="editingAll = false" @cancel="editingAll = false" />
    <article v-else ref="article" class="yayaw-detail yayaw-record-content" :data-in-page="inPage ? '' : undefined" :data-tabs="tabbed ? undefined : 'none'" :aria-label="title" :aria-busy="deleting || undoPending">
      <RecordSurfaceHeader v-if="!inPage" :title="title" :description="config.description?.(row)" :close-label="labels.close" :busy="confirming || deleting || undoPending" @close="emit('close')">
        <template #trailing>
          <RecordActionsMenu v-if="hasMenu" ref="menu" v-bind="menuProps" @edit="editAll" @remove="requestDelete" @run="runAction" />
        </template>
        <div class="yayaw-detail-actions">
          <button v-if="canEdit && !editInPlace" ref="editButton" type="button" class="yayaw-button yayaw-button-outline" :disabled="confirming || deleting || undoPending" @click="editAll"><Pencil :size="15" aria-hidden="true" />{{ labels.edit }}</button>
          <button v-if="onPlanning" type="button" class="yayaw-button" @click="onPlanning(row)">{{ locale?.startsWith('fr') ? 'Planification' : 'Planning' }}</button>
          <button v-if="canDelete && onDelete && !editInPlace" ref="deletionButton" type="button" class="yayaw-button yayaw-detail-delete" :disabled="confirming || deleting || undoPending" @click="requestDelete"><Trash2 :size="15" aria-hidden="true" />{{ labels.delete }}</button>
        </div>
        <p v-if="actionFailure?.row === row" class="yayaw-detail-action-error" role="alert">{{ actionFailure.message }}</p>
        <dl v-if="keyFields.length" class="yayaw-detail-keys">
          <RecordFieldRow v-for="field in keyFields" :key="field.id" v-bind="rowProps(field)" @edit="editingField = field.id" @done="finishField(field.id)">
            <template #default="{ value }"><slot :name="fieldSlot(field.id)" :row="row" :value="value" :field="field" /></template>
          </RecordFieldRow>
        </dl>
      </RecordSurfaceHeader>
      <div v-if="updated" class="yayaw-detail-meta"><Clock3 :size="14" aria-hidden="true" /><span>{{ labels.updated }} <time :datetime="updated instanceof Date ? updated.toISOString() : updated">{{ detailDate(updated, locale, true) }}</time><template v-if="updatedBy"> · {{ labels.by }} <strong>{{ updatedBy }}</strong></template></span></div>
      <TabsRoot default-value="details" :unmount-on-hide="false" class="yayaw-detail-tabs yayaw-record-content">
        <div class="yayaw-detail-bar">
          <TabsList v-if="tabbed" class="yayaw-detail-tablist" :aria-label="labels.record"><TabsTrigger value="details">{{ labels.details }}</TabsTrigger><TabsTrigger value="activity"><History :size="15" aria-hidden="true" />{{ labels.activity }}<span class="yayaw-detail-count">{{ activity.length }}</span></TabsTrigger></TabsList>
          <Teleport v-if="inPage && actionsTarget !== null" :to="actionsTarget" :disabled="!actionsTarget">
            <div class="yayaw-detail-actions">
              <button v-if="canEdit && !editInPlace" ref="editButton" type="button" class="yayaw-button yayaw-button-outline" :disabled="confirming || deleting || undoPending" @click="editAll"><Pencil :size="15" aria-hidden="true" />{{ labels.edit }}</button>
              <button v-if="onPlanning" type="button" class="yayaw-button" @click="onPlanning(row)">{{ locale?.startsWith('fr') ? 'Planification' : 'Planning' }}</button>
              <button v-if="canDelete && onDelete && !editInPlace" ref="deletionButton" type="button" class="yayaw-button yayaw-detail-delete" :disabled="confirming || deleting || undoPending" @click="requestDelete"><Trash2 :size="15" aria-hidden="true" />{{ labels.delete }}</button>
              <RecordActionsMenu v-if="hasMenu" ref="menu" v-bind="menuProps" @edit="editAll" @remove="requestDelete" @run="runAction" />
            </div>
          </Teleport>
        </div>
        <p v-if="inPage && actionFailure?.row === row" class="yayaw-detail-action-error" role="alert">{{ actionFailure.message }}</p>
        <component :is="tabbed ? TabsContent : 'div'" :value="tabbed ? 'details' : undefined" class="yayaw-detail-body yayaw-record-body">
          <dl v-if="inPage && keyFields.length" class="yayaw-detail-strip">
            <RecordFieldRow v-for="field in keyFields" :key="field.id" v-bind="rowProps(field)" @edit="editingField = field.id" @done="finishField(field.id)">
              <template #default="{ value }"><slot :name="fieldSlot(field.id)" :row="row" :value="value" :field="field" /></template>
            </RecordFieldRow>
          </dl>
          <div v-if="suggestion" class="yayaw-detail-suggestion" data-detail-suggestion="">
            <span class="yayaw-detail-suggestion-text"><strong>{{ suggestion.title }}</strong><span v-if="suggestion.description">{{ suggestion.description }}</span></span>
            <span class="yayaw-detail-suggestion-actions">
              <button type="button" class="yayaw-button" :disabled="suggestionPending" @click="answerSuggestion('apply')">{{ suggestion.applyLabel }}</button>
              <button v-if="suggestion.dismissLabel" type="button" class="yayaw-button yayaw-button-outline" :disabled="suggestionPending" @click="answerSuggestion('dismiss')">{{ suggestion.dismissLabel }}</button>
            </span>
          </div>
          <div class="yayaw-detail-columns">
            <div v-for="column in detailColumns(layout)" :key="column.id" class="yayaw-detail-column" :data-column="column.id">
              <template v-for="item in column.items" :key="item.section.id">
                <RelatedRecords v-if="item.kind === 'related'" :section="item.section" :row="row" :labels="labels" :locale="locale" :load-related="config.loadRelated" :on-related-action="config.onRelatedAction" />
                <section v-else-if="item.kind === 'custom' && customSlot(item.section.id)" class="yayaw-detail-section" :data-custom-section="item.section.id">
                  <h3>{{ item.section.title }}</h3><p v-if="item.section.description" class="yayaw-detail-description">{{ item.section.description }}</p>
                  <slot :name="customSlot(item.section.id) ?? 'record-section'" :row="row" :section="item.section" />
                  <button v-if="item.section.action && config.onSectionAction" type="button" class="yayaw-detail-related-button yayaw-detail-section-action" :data-section-action="item.section.action.action" @click="config.onSectionAction({ action: item.section.action.action, row, section: item.section })"><Plus :size="14" aria-hidden="true" />{{ item.section.action.label }}</button>
                </section>
                <section v-else-if="item.kind === 'fields'" class="yayaw-detail-section"><h3>{{ item.section.title }}</h3><p v-if="item.section.description" class="yayaw-detail-description">{{ item.section.description }}</p><dl>
                  <RecordFieldRow v-for="field in item.section.fields" :key="field.id" v-bind="rowProps(field)" @edit="editingField = field.id" @done="finishField(field.id)">
                    <template #default="{ value }"><slot :name="fieldSlot(field.id)" :row="row" :value="value" :field="field" /></template>
                  </RecordFieldRow>
                </dl><button v-if="item.section.action && config.onSectionAction" type="button" class="yayaw-detail-related-button yayaw-detail-section-action" :data-section-action="item.section.action.action" @click="config.onSectionAction({ action: item.section.action.action, row, section: item.section })"><Plus :size="14" aria-hidden="true" />{{ item.section.action.label }}</button></section>
              </template>
            </div>
          </div>
          <p v-if="!layout.length" class="yayaw-detail-empty">{{ labels.empty }}</p>
        </component>
        <TabsContent v-if="tabbed" value="activity" class="yayaw-detail-body yayaw-record-body">
          <RecordActivity :row="row" :activity="activity" :fields="fields" :labels="labels" :locale="locale" :disabled="confirming || deleting" :on-revert-activity="onRevertActivity" :can-revert="config.canRevert" @pending="undoPending = $event" @reverted="emit('reverted', $event)" />
        </TabsContent>
      </TabsRoot>
    </article>
    <FormDialog v-if="confirming" :open="true" role="alertdialog" presentation="modal" width="min(460px, 94vw)" :title="labels.confirmDelete" :description="labels.deleteDescription" :busy="deleting" :return-focus="deletionTrigger" :close-label="labels.close" @close="confirming = false" @open-auto-focus="focusConfirmation">
      <div class="yayaw-detail-confirm"><strong>{{ title }}</strong><TypedConfirmation v-if="expected !== undefined" ref="typedField" v-model="typed" :expected="expected" :labels="labels" :confirmation="config.deleteConfirmation" :disabled="deleting" @submit="confirmDelete" /><p v-if="error" class="yayaw-error" role="alert">{{ error }}</p><div><button ref="cancelButton" type="button" class="yayaw-button yayaw-button-outline" :disabled="deleting" @click="confirming = false">{{ labels.cancel }}</button><button type="button" class="yayaw-button yayaw-button-danger" :disabled="deleting || !canDelete || !confirmed" @click="confirmDelete">{{ deleting ? labels.deleting : labels.delete }}</button></div></div>
    </FormDialog>
  </FormDialog>
</template>
