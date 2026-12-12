<script setup lang="ts">
import "../../tag-colors.css";
import "../../inline-edit.css";
import { tagItemAppearance } from "../../tag-items";
import {
  computed,
  useId,
  nextTick,
  onBeforeUnmount,
  defineComponent,
  h,
  type PropType,
  ref,
  toRaw,
  watch,
  type FunctionalComponent,
  type Component,
  type VNodeChild,
} from "vue";
import { resolveCellActions } from "../../cell-actions";
import { useTableContext, useTableTranslation } from "../../context";
import { toast } from "vue-sonner";
import { inlineEditorIcon, type InlineEditorIcon, LONG_OPTION_LIST, resolveDataType, resolveDataTypeEditor, TABLE_DATA_TYPES, dataTypeValueError } from "../../table-contracts";
import { AlignLeft, Braces, Calendar, CalendarClock, Check, ChevronDown, Hash, Image as ImageIcon, Link, ListChecks, LoaderCircle, MapPin, PencilLine, Tag } from "lucide-vue-next";
import InlineEditPanel from "./InlineEditPanel.vue";
import InlineBatchPreview from "./InlineBatchPreview.vue";
import { announceInlineChange } from "../../inline-edit-feedback";
import {
  foldText,
  INLINE_SAVED_FLASH_MS,
  INLINE_SLOW_SAVE_MS,
  INLINE_TEXT_ERROR_LABEL,
  type InlineBatchItem,
  type InlineLabelKey,
  inlineCellKeyAction,
  inlineCreateOption,
  inlineEditorIsMultiline,
  inlineEditorKeyAction,
  inlineEditorUsesPanel,
  inlineLabel,
  parseClipboardColumn,
  parseInlineText,
  resolveInlineEditBehavior,
} from "../../inline-edit";
import {
  adjacentInlineCell,
  applyInlineBatch,
  focusInlineCell,
  type InlineCellHandle,
  inlineCellOf,
  inlineCellsBelow,
  inlineCellsDownTo,
  inlineHandlesOf,
  markInlineFillTargets,
  planInlineFill,
  planInlinePaste,
  registerInlineCell,
  revertInlineBatch,
} from "../../inline-grid";
import CellActions from "./CellActions.vue";
import TagButton from "./TagButton.vue";
import InitialsAvatar from "../controls/InitialsAvatar.vue";
import ImageCell from "./ImageCell.vue";
import { resolveRecordCell } from "../../record-cell";
import FieldTypeInlinePanel from "../../field-kit/types/FieldTypeInlinePanel.vue";
import FieldTypeValue from "../../field-kit/types/FieldTypeValue.vue";
import { type FieldKitEditorId, fieldKitEditor, isFieldType, validateFieldType } from "../../field-types/registry";
import RecordCellFrame from "./RecordCellFrame.vue";
import TableTooltip from "../toolbar/TableTooltip.vue";
import { avatarInitials, avatarNameOf, avatarStack, resolveAvatarConfig } from "../../initials-avatar";
import InlineMultiSelect, { type InlineOptionSearch } from "./InlineMultiSelect.vue";
import FieldSelect from "../forms/FieldSelect.vue";
import TagPicker from "../tags/TagPicker.vue";
import LocationEditor from "../location/LocationEditor.vue";
import { formatCoordinates, formatLocation, parseLocation } from "../../location-model";
import { displayCellValue, safeHttpUrl, imageSource } from "../../core";
import { numberBarRatio } from "../../value-format";
import { type FieldKitColumn, fieldLabel, translationLookup } from "../../field-kit";
import { useFieldEditor } from "../../composables/use-field-editor";
import {
  cloneFormValue,
  formValuesEqual,
  fieldIsDisabled,
  fieldIsHidden,
  withFormRules,
  translateFormConfig,
  validateFormFields,
} from "../../form-runtime";
import type {
  ColumnDefinition,
  ColumnType,
  InlineEditColumnConfig,
  InlineEditEditor,
  FormFieldContext,
  SelectOption,
  TableRecord,
} from "../../types";

const props = defineProps<{
  value: unknown;
  row: TableRecord;
  column: ColumnDefinition;
}>();
const context = useTableContext();
const translateCell = useTableTranslation();
const editing = ref(false);
const pending = ref(false);
const draft = ref<unknown>(props.value);
const committed = ref<unknown>(cloneFormValue(props.value));
const scheduledAt = ref<number>();
const currentTime = ref(Date.now());
let progressTimer: ReturnType<typeof setInterval> | undefined;
let mounted = true;
const debounceMs = computed(() => inlineConfig.value.debounceMs ?? context.config.table.inlineEdit?.debounceMs ?? 700);
const dirty = computed(() => !formValuesEqual(draft.value, committed.value));
const delayProgress = computed(() => scheduledAt.value == null || debounceMs.value <= 0 ? 0 : Math.min(100, Math.max(0, 100 * (1 - (scheduledAt.value - currentTime.value) / debounceMs.value))));
const error = ref<string>();
const editorId = useId();
const editorElement = ref<HTMLButtonElement | HTMLInputElement | HTMLTextAreaElement>();
let closeRequested = false;
const dynamicType = computed<ColumnType>(() => resolveDataType(props.column.type, props.row, props.column.typeKey));
const effectiveColumn = computed<ColumnDefinition>(() => ({
  ...props.column,
  type: dynamicType.value,
}));
const barRatio = computed(() =>
  effectiveColumn.value.type === "number"
    ? numberBarRatio(props.value, effectiveColumn.value.numberFormat)
    : undefined
);
const cellActions = computed(() =>
  resolveCellActions<TableRecord, Component>(
    props.column,
    props.row,
    props.value,
    String(context.translations.value.copy ?? "Copy")
  )
);
const hasActions = computed(() => cellActions.value.length > 0);
const startActions = computed(() => cellActions.value.filter((action) => action.placement === "start"));
const endActions = computed(() => cellActions.value.filter((action) => action.placement === "end"));
const customNode = computed(
  () =>
    props.column.cellRenderer?.(props.value, props.row) ??
    props.column.customRenderers?.[dynamicType.value]?.(props.value, props.row)
);
const VNodeRenderer = defineComponent({
  props: {
    node: { type: null as unknown as PropType<VNodeChild>, required: true },
  },
  setup: (rendererProps) => () =>
    h("span", { class: "yayaw-custom-cell" }, [rendererProps.node]),
});

const inlineConfig = computed<InlineEditColumnConfig>(() =>
  typeof props.column.inlineEdit === "object"
    ? props.column.inlineEdit
    : { enabled: props.column.inlineEdit }
);
const fieldName = computed(
  () =>
    inlineConfig.value.formField ?? props.column.accessorKey ?? props.column.id
);
const formContext = computed<FormFieldContext>(() => ({
  mode: "edit",
  row: props.row,
  initialData: props.row,
  values: props.row,
  formType:
    context.config.form?.resolveEditFormType?.(props.row) ??
    context.config.form?.editFormType ??
    context.formType ??
    context.tableType ??
    context.config.id,
  tableId: context.config.id,
  tableType: context.tableType ?? context.config.id,
}));
const formConfig = computed(() => {
  const result = context.getFormConfig?.(
    formContext.value.formType!,
    formContext.value
  );
  return result ? translateFormConfig(result) : undefined;
});
const formField = computed(() =>
  formConfig.value?.fields.find((field) => field.name === fieldName.value)
);
// Select fields search the server in the inline editor; other searched fields keep the full form.
const searchable = computed(() =>
  Boolean(formField.value?.searchOptions) &&
  ["select", "multiSelect"].includes(formField.value!.type)
);
// Creation from the cell: the column's `onCreateOption`, its `create` config,
// or the form field's `create` config (rights, prefill, `onCreate`).
const createFromCell = computed<InlineOptionSearch["create"]>(() => {
  if (!["select", "multiSelect"].includes(editor.value)) return undefined;
  const createColumnOption = inlineConfig.value.onCreateOption;
  if (createColumnOption) return (label, signal) => createColumnOption(label, { row: props.row, signal });
  return (
    inlineCreateOption(inlineConfig.value.create, props.row) ??
    inlineCreateOption(formField.value?.create, formContext.value)
  );
});
const optionSearch = computed<InlineOptionSearch | undefined>(() => {
  const field = formField.value;
  const create = createFromCell.value;
  // Without a server search, creation searches the column's own options.
  if (!(searchable.value && field?.searchOptions)) {
    if (!create) return undefined;
    return {
      search: (query) => options.value.filter((option) => foldText(option.label).includes(foldText(query))),
      create,
      minLength: 1,
      debounceMs: 0,
    };
  }
  const { searchOptions, resolveOptions, createOption } = field;
  return {
    search: (query, signal) => searchOptions(query, formContext.value, signal),
    resolve: resolveOptions ? (values, signal) => resolveOptions(values, formContext.value, signal) : undefined,
    create: createOption ? (label, signal) => createOption(label, formContext.value, signal) : create,
    minLength: field.searchMinLength ?? 3,
    debounceMs: field.searchDebounceMs ?? 300,
  };
});
/** The catalogue field is neither hidden nor disabled by its rules (true without a field). */
const formFieldOpen = computed(() =>
  !(
    formField.value &&
    (fieldIsHidden(
      formField.value,
      formConfig.value ? withFormRules(formConfig.value, formContext.value) : formContext.value
    ) ||
      fieldIsDisabled(formField.value, formContext.value))
  )
);
const canEdit = computed(() => {
  if (props.column.accessorFn && !inlineConfig.value.formField) return false;
  if (["actions", "select"].includes(props.column.id)) return false;
  if (!TABLE_DATA_TYPES[dynamicType.value].inline && (!inlineConfig.value.editor || inlineConfig.value.editor === "auto") && !inlineConfig.value.component) return false;
  if (formConfig.value && !formField.value) return false;
  if (!formFieldOpen.value) return false;
  if (
    formField.value &&
    !inlineConfig.value.component &&
    (["collection", "custom", "tablePicker"].includes(formField.value.type) ||
      (formField.value.searchOptions && !searchable.value))
  )
    return false;
  if (
    !(
      context.config.table.allowInlineEdit &&
      (inlineConfig.value.enabled ?? context.config.table.inlineEdit?.enabled) &&
      context.actions.value?.update
    )
  ) {
    return false;
  }
  if (context.config.table.canEditRow?.(props.row) === false) {
    return false;
  }
  // Rights per row and per field: the column's own check.
  if (inlineConfig.value.canEdit?.(props.row) === false) {
    return false;
  }
  if (inlineConfig.value.readonly) {
    return false;
  }
  if (props.column.inlineEdit === false) {
    return false;
  }
  return inlineConfig.value.enabled ?? true;
});
const editor = computed<InlineEditEditor>(() => resolveDataTypeEditor({
  explicitEditor: inlineConfig.value.editor,
  columnType: dynamicType.value,
  formFieldType: formField.value?.type,
  hasOptions: options.value.length > 0,
  withTime: props.column.withTime === true || formField.value?.withTime === true,
}));
// Field types (money, ranges, files…) and rich choices edit in the kit's panel;
// images keep their link editor.
const kitEditor = computed<FieldKitEditorId | undefined>(() => {
  if (tagColumn.value || optionSearch.value) return undefined;
  const explicit = inlineConfig.value.editor;
  const kit = fieldKitEditor({
    type: explicit && explicit !== "auto" ? explicit : (formField.value?.type ?? dynamicType.value),
    typeOptions: formField.value?.typeOptions ?? props.column.typeOptions,
    options: options.value,
  });
  return kit === "image" ? undefined : kit;
});
const kitMultiple = computed(() => (formField.value?.type ?? dynamicType.value) === "multiSelect");
// The value of a field type in the cell (images keep their cell).
const displayKit = computed<FieldKitEditorId | undefined>(() => {
  const kit = fieldKitEditor({
    type: dynamicType.value,
    typeOptions: props.column.typeOptions,
    options: props.column.options,
  });
  return kit === "image" || kit === "inferUrl" ? undefined : kit;
});
// Date and time editors show and read wall-clock times in the column's zone.
const editorTimeZone = computed(() => props.column.timeZone ?? formField.value?.timeZone);
// Numbers and dates are typed in the column's format, in the table's
// language, as in forms (field kit): the draft is the typed text.
const typesFormattedText = computed(
  () => editor.value === "number" || editor.value === "date" || editor.value === "datetime"
);
const fieldColumn = computed<FieldKitColumn | undefined>(() =>
  typesFormattedText.value
    ? {
        id: props.column.id,
        type: editor.value === "number" ? "number" : "date",
        withTime: editor.value === "datetime",
        timeZone: editorTimeZone.value,
        numberFormat: props.column.numberFormat,
        dateFormat: props.column.dateFormat,
        dateDisplayPreset: props.column.dateDisplayPreset,
        hour12: props.column.hour12,
        valueFormat: props.column.valueFormat as FieldKitColumn["valueFormat"],
      }
    : undefined
);
const fieldSpec = useFieldEditor(fieldColumn, () => ({
  surface: "inline",
  locale: context.locale,
  translations: context.translations.value as Record<string, unknown>,
  row: props.row,
  min: formField.value?.type === "number" ? formField.value.min : undefined,
  max: formField.value?.type === "number" ? formField.value.max : undefined,
}));
const behavior = computed(() =>
  resolveInlineEditBehavior(context.config.table.inlineEdit, inlineConfig.value)
);
const customEditor = computed(() => inlineConfig.value.component);
/** Inline labels in the table's language, overridable by the host's translations. */
const il = (key: InlineLabelKey, params?: Record<string, number | string>): string =>
  inlineLabel(key, context.locale, translationLookup(context.translations.value), params);
const columnLabel = computed(() => formField.value?.label ?? props.column.header);
const usesPanel = computed(
  () => Boolean(customEditor.value) || inlineEditorUsesPanel(behavior.value.surface, tagColumn.value ? "tags" : editor.value)
);
const draftOf = (value: unknown): unknown => {
  if (customEditor.value) return cloneFormValue(value);
  if (typesFormattedText.value) return fieldSpec.value.toText(value);
  if (editor.value === "json") return value == null ? "" : JSON.stringify(value, null, 2);
  return cloneFormValue(value);
};
const loadedOptions = ref<SelectOption[]>();
const optionsLoading = ref(false);
const optionsFailed = ref(false);
let optionsVersion = 0;
const options = computed<SelectOption[]>(
  () =>
    inlineConfig.value.options ??
    (Array.isArray(formField.value?.options)
      ? formField.value.options
      : undefined) ??
    loadedOptions.value ??
    props.column.options ??
    []
);
// Whether the editing session saved a change, for the toast and the undo.
let sessionSaved = false;
let sessionStart: unknown;
const begin = async (): Promise<void> => {
  if (!canEdit.value || pending.value || optionsLoading.value || (editing.value && !optionsFailed.value)) return;
  sessionSaved = false;
  sessionStart = cloneFormValue(props.value);
  draft.value = draftOf(props.value);
  committed.value = cloneFormValue(draft.value);
  editing.value = true;
  closeRequested = false;
  error.value = undefined;
  loadedOptions.value = undefined;
  optionsFailed.value = false;
  const version = ++optionsVersion;
  const field = formField.value;
  if (typeof field?.options === "function") {
    optionsLoading.value = true;
    try {
      const loaded = await field.options(formContext.value);
      if (version === optionsVersion) loadedOptions.value = loaded;
    } catch (cause) {
      if (version === optionsVersion) {
        optionsFailed.value = true;
        error.value = cause instanceof Error ? cause.message : String(cause);
      }
    } finally {
      if (version === optionsVersion) optionsLoading.value = false;
    }
  }
  await nextTick();
  editorElement.value?.focus();
};
const HTTP_URL = /^https?:\/\/\S+$/i;
const parseDraft = (): unknown => {
  if (customEditor.value) return draft.value;
  if (typesFormattedText.value) {
    const typed = fieldSpec.value.parse(draft.value == null ? "" : String(draft.value));
    if (!typed.ok) throw new Error(typed.message);
    const outOfRange = fieldSpec.value.validate(typed.value);
    if (outOfRange) throw new Error(outOfRange);
    return typed.value === "" ? null : typed.value;
  }
  if (editor.value === "json") {
    if (typeof draft.value !== "string") {
      return draft.value;
    }
    try {
      return draft.value.trim() ? JSON.parse(draft.value) : null;
    } catch {
      throw new Error(il("inline.invalid_json"));
    }
  }
  if (editor.value === "url" && typeof draft.value === "string" && draft.value.trim() && !HTTP_URL.test(draft.value.trim())) {
    throw new Error(il("inline.invalid_url"));
  }
  const kit = kitEditor.value;
  if (kit && isFieldType(kit)) {
    // A field type is checked with its options (bounds, currencies…) in the table's language.
    const problem = validateFieldType(kit, draft.value, formField.value?.typeOptions ?? props.column.typeOptions, {
      locale: context.locale,
      translate: translationLookup(context.translations.value),
      row: props.row,
    });
    if (problem) throw new Error(problem);
    return draft.value ?? null;
  }
  const issue = dataTypeValueError(editor.value, draft.value);
  if (issue) throw new Error(issue);
  return draft.value;
};
/** A value through the column's check, the catalogue field and its schema; throws the message. */
const checkValue = async (row: TableRecord, field: string, input: unknown): Promise<unknown> => {
  let value = input;
  // A rule can hide or lock the field while its editor is open.
  if (formConfig.value && !(formField.value && formFieldOpen.value)) throw new Error(il("inline.not_editable"));
  const ownIssue = inlineConfig.value.validate?.(value, row);
  if (ownIssue) throw new Error(ownIssue);
  const candidate = { ...cloneFormValue(row), [field]: value };
  if (formField.value) {
    const result = await validateFormFields([formField.value], candidate, {
      ...formContext.value,
      values: candidate,
    });
    const issue = Object.values(result.errors)[0];
    if (issue) throw new Error(issue);
    value = result.values[field];
  }
  if (formConfig.value?.schema) {
    const result = await toRaw(formConfig.value.schema).safeParseAsync({
      ...candidate,
      [field]: value,
    });
    if (!result.success) {
      const issue = result.error.issues.find(
        (issue) => !issue.path.length || issue.path[0] === field
      );
      if (issue) throw new Error(issue.message);
    } else if (
      result.data &&
      typeof result.data === "object" &&
      Object.hasOwn(result.data, field)
    )
      value = (result.data as TableRecord)[field];
  }
  return value;
};
/** Saves a value without the editor (an undo, a paste, a fill): the same checks and update. */
const persistValue = async (input: unknown): Promise<{ success: boolean; errorMessage?: string }> => {
  const action = context.actions.value?.update;
  if (!action) return { success: false };
  const row = props.row;
  const field = fieldName.value;
  const previous = row[field];
  let value: unknown;
  try {
    value = await checkValue(row, field, input);
    if (context.config.table.inlineEdit?.optimistic !== false) row[field] = value;
    const result = await action(context.getRowId(row), { [field]: value }, { row: { ...row, [field]: previous } });
    if (!result.success)
      throw new Error(
        result.fieldErrors?.[field] ??
          result.error ??
          fieldLabel("inline.save_failed", context.locale, translationLookup(context.translations.value))
      );
    if (!editing.value) committed.value = draftOf(value);
    await context.refresh();
    return { success: true };
  } catch (cause) {
    if (Object.is(row[field], value)) row[field] = previous;
    return { success: false, errorMessage: cause instanceof Error ? cause.message : String(cause) };
  }
};
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const clearScheduledSave = (): void => {
  clearTimeout(saveTimer);
  clearInterval(progressTimer);
  scheduledAt.value = undefined;
};
const save = async (close = true): Promise<void> => {
  clearScheduledSave();
  // A dismissal during autosave must survive until that request settles.
  if (close && editing.value) closeRequested = true;
  if (
    !mounted ||
    !editing.value ||
    pending.value ||
    optionsLoading.value ||
    optionsFailed.value ||
    !canEdit.value
  )
    return;
  const action = context.actions.value?.update;
  if (!action) return;
  const row = props.row;
  const field = fieldName.value;
  const previous = row[field];
  let optimistic = false;
  let value: unknown;
  let saved = false;
  const submittedDraft = cloneFormValue(draft.value);
  pending.value = true;
  error.value = undefined;
  try {
    value = parseDraft();
    if (!dirty.value) {
      if (closeRequested) editing.value = false;
      return;
    }
    value = await checkValue(row, field, value);
    if (row !== props.row || !canEdit.value) return;
    if (context.config.table.inlineEdit?.optimistic !== false) {
      row[field] = value;
      optimistic = true;
    }
    const result = await action(context.getRowId(row), { [field]: value }, { row: { ...row, [field]: previous } });
    if (!result.success)
      throw new Error(
        result.fieldErrors?.[field] ??
          result.error ??
          fieldLabel("inline.save_failed", context.locale, translationLookup(context.translations.value))
      );
    optimistic = false;
    saved = true;
    sessionSaved = true;
    committed.value = draftOf(value);
    // A response for an earlier draft must not replace a newer selection.
    if (formValuesEqual(draft.value, submittedDraft)) draft.value = cloneFormValue(committed.value);
    if (closeRequested && !dirty.value) editing.value = false;
    await context.refresh();
  } catch (cause) {
    closeRequested = false;
    if (optimistic && Object.is(row[field], value)) row[field] = previous;
    error.value = cause instanceof Error ? cause.message : String(cause);
  } finally {
    pending.value = false;
    if (mounted && saved && editing.value && dirty.value) void save(closeRequested);
  }
};
watch(draft, () => {
  clearScheduledSave();
  // A place is saved with Done, Enter or when focus leaves its editor; `saveMode: "confirm"` waits for Enter, Tab or leaving.
  // Field types are saved with Done, Enter or a click outside their panel.
  if (!editing.value || !dirty.value || editor.value === "location" || kitEditor.value || behavior.value.saveMode === "confirm") return;
  const delay = Math.max(0, debounceMs.value);
  currentTime.value = Date.now();
  scheduledAt.value = currentTime.value + delay;
  progressTimer = setInterval(() => { currentTime.value = Date.now(); }, 50);
  saveTimer = setTimeout(() => { void save(false); }, delay);
}, { deep: true });
onBeforeUnmount(() => { mounted = false; clearScheduledSave(); });
const resetEditing = (): void => {
  clearScheduledSave();
  closeRequested = false;
  optionsVersion += 1;
  optionsLoading.value = false;
  editing.value = false;
  draft.value = cloneFormValue(committed.value);
  error.value = undefined;
};
const cancel = (): void => {
  if (!pending.value) resetEditing();
};
watch(() => context.getRowId(props.row), resetEditing);
const INLINE_EDITOR_ICON_COMPONENTS: Record<InlineEditorIcon, Component> = {
  braces: Braces,
  calendar: Calendar,
  calendarClock: CalendarClock,
  chevron: ChevronDown,
  hash: Hash,
  link: Link,
  list: ListChecks,
  mapPin: MapPin,
  pencil: PencilLine,
  tag: Tag,
  text: AlignLeft,
};
const editorIcon = computed(() => inlineEditorIcon(editor.value, { tags: Boolean(tagColumn.value) }));
/** One click anywhere in the cell edits it; links and the editor's own controls keep their click. */
const onCellClick = async (event: MouseEvent): Promise<void> => {
  if (editing.value) return;
  if (event.target instanceof Element && event.target !== event.currentTarget && event.target.closest("a[href],button,input,select,textarea,[role='option'],[data-location-editor],.yayaw-cell-actions")) return;
  // The click edits, it never opens the row, as React's cell button does. The row cannot
  // tell by itself: opening the editor replaces the clicked mark before the click reaches it.
  event.stopPropagation();
  // A boolean cell flips and saves on one click.
  if (editor.value === "boolean" && !customEditor.value) {
    await toggleBoolean();
    return;
  }
  await begin();
};
// Only editable cells listen for clicks; a read-only cell leaves the click to the row.
const cellListeners = computed(() => (canEdit.value ? { click: onCellClick } : {}));
/** Where the focus goes once the editor closes: back to the cell, or the next one (Tab). */
type FocusAfterClose = "self" | "next" | "previous" | null;
let focusAfter: FocusAfterClose = null;
const cellElement = ref<HTMLElement>();
const closeWith = async (target: FocusAfterClose): Promise<void> => {
  focusAfter = target;
  await save();
  if (editing.value) focusAfter = null;
};
const cancelWithFocus = (): void => {
  focusAfter = "self";
  cancel();
};
// Saved: the cell lights up, a toast offers to undo, Ctrl/⌘+Z too.
const savedFlash = ref(false);
let flashTimer: ReturnType<typeof setTimeout> | undefined;
const flash = (): void => {
  savedFlash.value = true;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { savedFlash.value = false; }, INLINE_SAVED_FLASH_MS);
};
const rowKey = computed(() => `${context.getRowId(props.row)}:${props.column.id}`);
const announceSaved = (previous: unknown): void => {
  flash();
  if (!behavior.value.undo) return;
  announceInlineChange({
    id: `yayaw-inline-${rowKey.value}`,
    message: il("inline.changed", { label: columnLabel.value }),
    undoLabel: il("inline.undo"),
    undo: async () => {
      const result = await persistValue(previous);
      if (result.success) toast.success(il("inline.undone"));
      else if (result.errorMessage) toast.error(result.errorMessage);
    },
  });
};
watch(editing, async (open, wasOpen) => {
  if (open || !wasOpen) return;
  if (sessionSaved) {
    sessionSaved = false;
    announceSaved(sessionStart);
  }
  const target = focusAfter;
  focusAfter = null;
  if (!target) return;
  await nextTick();
  const cell = cellElement.value;
  if (!cell) return;
  focusInlineCell(target === "self" ? cell : adjacentInlineCell(cell, target) ?? cell);
});
// A save running for a while says so in the cell.
const slowSave = ref(false);
let slowTimer: ReturnType<typeof setTimeout> | undefined;
watch(pending, (running) => {
  clearTimeout(slowTimer);
  if (!running) {
    slowSave.value = false;
    return;
  }
  slowTimer = setTimeout(() => { slowSave.value = true; }, INLINE_SLOW_SAVE_MS);
});
onBeforeUnmount(() => {
  clearTimeout(flashTimer);
  clearTimeout(slowTimer);
});
/** A boolean flips and saves at once: no editor opens. */
const toggleBoolean = async (): Promise<void> => {
  await begin();
  if (!(editing.value && editor.value === "boolean")) return;
  focusAfter = "self";
  draft.value = !draft.value;
  await save();
};
const keyInput = (event: KeyboardEvent) => ({
  key: event.key,
  ctrlKey: event.ctrlKey,
  metaKey: event.metaKey,
  altKey: event.altKey,
  shiftKey: event.shiftKey,
  isComposing: event.isComposing,
});
/** Keys of the open editor: Enter saves, Tab saves and moves on, Escape cancels. */
const onEditorKeydown = async (event: KeyboardEvent): Promise<void> => {
  const action = inlineEditorKeyAction(keyInput(event), editor.value);
  if (!action) return;
  event.preventDefault();
  event.stopPropagation();
  if (action === "cancel") {
    cancelWithFocus();
    return;
  }
  await closeWith(action === "commit" ? "self" : action === "commit-next" ? "next" : "previous");
};
// Paste and fill ---------------------------------------------------------------
const describeValue = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "";
  if (typesFormattedText.value) return fieldSpec.value.toText(value);
  const labelOf = (item: unknown) => options.value.find((option) => Object.is(option.value, item))?.label ?? String(item);
  if (editor.value === "boolean") return value ? translateCell("common.true", "True") : translateCell("common.false", "False");
  if (Array.isArray(value)) return value.map(labelOf).join(", ");
  if (editor.value === "select") return labelOf(value);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};
/** A value read from text by the column's editor and format, with the editor's checks. */
const readText = (text: string): { value?: unknown; error?: string } => {
  if (typesFormattedText.value) {
    const typed = fieldSpec.value.parse(text);
    if (!typed.ok) return { error: typed.message };
    const outOfRange = fieldSpec.value.validate(typed.value);
    if (outOfRange) return { error: outOfRange };
    const value = typed.value === "" ? null : typed.value;
    return checkSync(value);
  }
  if (customEditor.value) return checkSync(text);
  const parsed = parseInlineText(text, editor.value, options.value);
  if (!parsed.ok) return { error: il(INLINE_TEXT_ERROR_LABEL[parsed.reason]) };
  return checkSync(parsed.value);
};
const checkSync = (value: unknown): { value?: unknown; error?: string } => {
  const issue = inlineConfig.value.validate?.(value, props.row);
  return issue ? { error: issue } : { value };
};
const handle: InlineCellHandle = {
  get key() { return rowKey.value; },
  get columnId() { return props.column.id; },
  value: () => props.value,
  fromText: (text) => readText(text),
  check: (value) => (typesFormattedText.value ? readText(fieldSpec.value.toText(value)).error : checkSync(value).error),
  describe: describeValue,
  apply: (value) => persistValue(value),
};
let unregister: (() => void) | undefined;
watch([cellElement, canEdit], ([element, editable]) => {
  unregister?.();
  unregister = element && editable ? registerInlineCell(element, handle) : undefined;
}, { immediate: true });
onBeforeUnmount(() => unregister?.());
interface BatchState { title: string; items: InlineBatchItem[]; handles: InlineCellHandle[]; valueCount: number; busy: boolean }
const batch = ref<BatchState>();
const fillTargets = ref<HTMLElement[]>([]);
const fillRoot = () => cellElement.value?.closest("table") ?? cellElement.value?.ownerDocument;
const showFillTargets = (targets: HTMLElement[]): void => {
  fillTargets.value = targets;
  markInlineFillTargets(fillRoot(), targets);
};
const openFillPreview = (targets: HTMLElement[]): void => {
  const handles = inlineHandlesOf(targets);
  if (!handles.length) {
    showFillTargets([]);
    return;
  }
  batch.value = { title: il("inline.fill_title"), items: planInlineFill(handles, props.value), handles, valueCount: handles.length, busy: false };
};
const closeBatch = (): void => {
  batch.value = undefined;
  showFillTargets([]);
  focusInlineCell(cellElement.value);
};
const applyBatch = async (): Promise<void> => {
  const current = batch.value;
  if (!current || current.busy) return;
  batch.value = { ...current, busy: true };
  const result = await applyInlineBatch(current.handles, current.items);
  closeBatch();
  if (result.failed.length) toast.error(result.failed[0]?.message ?? il("inline.batch_failed", { count: result.failed.length }));
  if (!result.saved.length) return;
  flash();
  if (!behavior.value.undo) return;
  announceInlineChange({
    id: `yayaw-inline-batch-${rowKey.value}`,
    message: il("inline.changed_many", { count: result.saved.length }),
    undoLabel: il("inline.undo"),
    undo: async () => {
      await revertInlineBatch(current.handles, result.saved);
      toast.success(il("inline.undone"));
    },
  });
};
const onPaste = (event: ClipboardEvent): void => {
  if (!canEdit.value || editing.value || !behavior.value.paste || !cellElement.value) return;
  const values = parseClipboardColumn(event.clipboardData?.getData("text/plain") ?? "");
  if (!values.length) return;
  event.preventDefault();
  const handles = inlineHandlesOf([cellElement.value, ...inlineCellsBelow(cellElement.value, values.length - 1)]);
  batch.value = { title: il("inline.paste_title"), items: planInlinePaste(handles, values), handles, valueCount: values.length, busy: false };
};
let fillDrag: HTMLElement[] = [];
const onFillPointerDown = (event: PointerEvent): void => {
  event.preventDefault();
  event.stopPropagation();
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  fillDrag = [];
};
const onFillPointerMove = (event: PointerEvent): void => {
  if (!(event.buttons && cellElement.value)) return;
  const over = inlineCellOf(document.elementFromPoint?.(event.clientX, event.clientY));
  if (!over) return;
  fillDrag = inlineCellsDownTo(cellElement.value, over);
  showFillTargets(fillDrag);
};
const onFillPointerUp = (event: PointerEvent): void => {
  event.stopPropagation();
  (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  const targets = fillDrag;
  fillDrag = [];
  if (targets.length) openFillPreview(targets);
  else showFillTargets([]);
};
/** The spreadsheet keyboard of a focused cell; the open editor has its own keys. */
const onKeydown = async (event: KeyboardEvent): Promise<void> => {
  if (editing.value) {
    // In the cell (no panel), the editor's keys reach the cell.
    if (!usesPanel.value) await onEditorKeydown(event);
    return;
  }
  if (!canEdit.value || event.target !== event.currentTarget) return;
  // A field type's panel opens on typing too, with the value as it is.
  const keyEditor = kitEditor.value ? "text" : editor.value;
  const action = inlineCellKeyAction(keyInput(event), customEditor.value ? "custom" : keyEditor, {
    fill: behavior.value.fill,
    filling: fillTargets.value.length > 0,
  });
  if (!action) return;
  event.stopPropagation();
  const cell = cellElement.value;
  switch (action) {
    case "up":
    case "down":
    case "left":
    case "right": {
      const target = cell ? adjacentInlineCell(cell, action) : null;
      if (target) {
        event.preventDefault();
        focusInlineCell(target);
      }
      return;
    }
    case "fill-extend":
    case "fill-shrink":
      event.preventDefault();
      if (cell) showFillTargets(inlineCellsBelow(cell, Math.max(0, fillTargets.value.length + (action === "fill-extend" ? 1 : -1))));
      return;
    case "fill-apply":
      event.preventDefault();
      openFillPreview(fillTargets.value);
      return;
    case "fill-cancel":
      event.preventDefault();
      showFillTargets([]);
      return;
    case "toggle":
      event.preventDefault();
      await toggleBoolean();
      return;
    case "type":
    case "clear": {
      // The editor opens with the typed key in place of the value, as in a spreadsheet.
      event.preventDefault();
      const typed = action === "type" ? event.key : "";
      await begin();
      if (editing.value && !kitEditor.value) draft.value = typed;
      return;
    }
    default:
      event.preventDefault();
      await begin();
  }
};
const panelHint = computed(() =>
  il(inlineEditorIsMultiline(editor.value) && !customEditor.value ? "inline.panel_hint_multiline" : "inline.panel_hint")
);
const errorId = useId();
/** The editors render in the panel, or in the cell with `surface: "cell"`. */
const PassThrough: FunctionalComponent = (_, { slots }) => slots.default?.();
/** Leaving the editor saves, unless the focus moves inside its panel. */
/** A custom editor may commit with its final value (`emit("commit", value)`). */
const onCustomCommit = (...args: unknown[]): void => {
  if (args.length > 0 && args[0] !== undefined) draft.value = args[0];
  closeWith("self");
};

const onEditorBlur = (event: FocusEvent): void => {
  const next = event.relatedTarget;
  if (next instanceof Element && next.closest("[data-inline-panel]")) return;
  void save();
};
const onPanelDismiss = (reason: string): void => {
  if (reason === "escape") cancelWithFocus();
  else void save();
};
const place = computed(() =>
  effectiveColumn.value.type === "location" ? parseLocation(props.value) : null
);
const placeTitle = computed(() =>
  place.value && (place.value.label || place.value.address)
    ? `${formatLocation(place.value)} (${formatCoordinates(place.value)})`
    : undefined
);
const locationAnchor = ref<HTMLElement | null>(null);
const url = computed(() => safeHttpUrl(props.value));
const urlDomain = computed(() => {
  if (!url.value) {
    return "";
  }
  try {
    return new URL(url.value).hostname;
  } catch {
    return url.value;
  }
});
const failedImageUrl = ref<string>();
const imageUrl = computed(() => {
  const candidate = dynamicType.value === "image" ? imageSource(props.value) : undefined;
  return failedImageUrl.value === candidate ? undefined : candidate;
});
// Image columns with `avatar`: initials of the record's name replace the placeholder.
const cellAvatar = computed(() => {
  const config = resolveAvatarConfig(props.column.avatar);
  if (!config || effectiveColumn.value.type !== "image" || imageUrl.value) {
    return undefined;
  }
  const name = avatarNameOf(props.row, config.nameColumn);
  return avatarInitials(name) ? { name, shape: config.shape } : undefined;
});
// A record cell: avatar and second line around the value (`avatar`, `subtitleColumn`).
const recordCell = computed(() =>
  resolveRecordCell(props.column, props.row, props.value)
);
const tags = computed(() =>
  Array.isArray(props.value) ? props.value : [props.value]
);
const coloredTags = computed(
  () => (effectiveColumn.value.coloredTags ?? context.config.table.coloredTags) !== false
);
// Tags columns take their options, colors and editor from the host's catalog.
const tagColumn = computed(() => context.tags?.column(props.column.id));
const tagsLoading = computed(
  () => Boolean(props.column.tags) && context.tags?.status(props.column.id) === "loading"
);
const createTag = computed(() => {
  const catalog = context.tags;
  const columnId = props.column.id;
  return catalog?.canCreate(columnId)
    ? (name: string) => catalog.create(columnId, name)
    : undefined;
});
/** Option values as avatars (`displayVariant: "avatars"`): each option's image, else initials of its label. */
const avatarItems = computed(() => avatarStack(avatarPeople.value));
const avatarOthers = computed(() => avatarItems.value.hidden.map((person) => person.label).join(", "));
const avatarPeople = computed(() =>
  tags.value
    .filter((item) => item !== null && item !== undefined && item !== "")
    .map((item) => {
      const option = props.column.options?.find((entry) => Object.is(entry.value, item));
      return { key: `${typeof item}:${String(item)}`, label: option?.label ?? String(item), image: option?.image };
    })
);
/** How a value shows as a tag: its option's label and color, or the row's `tagItem`. */
const tagChip = (value: unknown) => {
  const option = props.column.options?.find((item) => Object.is(item.value, value));
  const item = props.column.tagItem?.(value, props.row) ?? undefined;
  const appearance = tagItemAppearance(
    String(value),
    item?.tone,
    coloredTags.value,
    effectiveColumn.value.tagColorMap,
    typeof option?.color === "string" ? option.color : undefined
  );
  return {
    pending: tagsLoading.value && !option && !item?.label,
    label: item?.label ?? option?.label ?? String(value),
    icon: item?.icon,
    title: item?.title,
    colored: appearance.colored,
    className: appearance.className,
    style: appearance.style,
  };
};
</script>

<template>
  <div
    ref="cellElement"
    class="yayaw-cell"
    :class="{ 'is-editable': canEdit, 'is-editing': editing && !usesPanel, 'is-panel-open': editing && usesPanel, 'is-pending': pending, 'has-actions': hasActions && (!editing || usesPanel) }"
    :data-inline-editor="canEdit ? (customEditor ? 'custom' : editor) : undefined"
    :data-inline-cell="canEdit ? column.id : undefined"
    :data-inline-trigger="canEdit ? '' : undefined"
    :data-inline-hint="canEdit ? behavior.hint : undefined"
    :data-inline-saved="savedFlash ? '' : undefined"
    :data-inline-slow="slowSave ? '' : undefined"
    :aria-expanded="canEdit && usesPanel ? editing : undefined"
    :aria-haspopup="canEdit && usesPanel ? 'dialog' : undefined"
    :title="canEdit && !editing ? String(context.translations.value['inline.edit_hint'] ?? 'Click or press Enter to edit') : undefined"
    tabindex="0"
    v-on="cellListeners"
    @keydown="onKeydown"
    @paste="onPaste"
  >
    <CellActions v-if="startActions.length && (!editing || usesPanel)" :actions="startActions" placement="start" />
    <component
      :is="usesPanel ? InlineEditPanel : PassThrough"
      v-if="editing"
      v-bind="usesPanel ? { anchor: cellElement, label: il('inline.edit_label', { label: columnLabel }), hint: panelHint, wide: editor === 'textarea' || editor === 'json' || Boolean(customEditor) } : {}"
      @dismiss="onPanelDismiss"
    >
    <div class="yayaw-inline-body" @keydown="onEditorKeydown">
      <component
        :is="customEditor"
        v-if="customEditor"
        :model-value="draft"
        :row="row"
        :label="columnLabel"
        :error="error"
        :error-id="error ? errorId : undefined"
        @update:model-value="draft = $event"
        @commit="onCustomCommit"
        @cancel="cancelWithFocus"
      />
      <TagPicker
        v-else-if="tagColumn && context.tags"
        v-model="draft"
        mode="cell"
        :tags="context.tags.tags(column.id)"
        :multiple="tagColumn.multiple"
        :labels="context.tags.labels.value"
        :label="formField?.label ?? column.header"
        :colored-tags="context.tags.coloredTags(column.id)"
        :disabled="optionsLoading"
        :create="createTag"
        :load-error="context.tags.status(column.id) === 'error'"
        :retry="() => context.tags?.reload(column.id)"
        @commit="closeWith('self')"
        @cancel="cancelWithFocus"
      />
      <FieldTypeInlinePanel
        v-else-if="kitEditor"
        :editor="kitEditor"
        :value="draft"
        :label="formField?.label ?? column.header"
        :options="formField?.typeOptions ?? column.typeOptions"
        :choices="options"
        :multiple="kitMultiple"
        :row="row"
        :error="error"
        :pending="pending"
        :locale="context.locale"
        :translations="context.translations.value as Record<string, unknown>"
        @change="draft = $event; error = undefined"
        @commit="save()"
        @cancel="cancel"
      >
        <FieldTypeValue
          :editor="kitEditor"
          :value="value"
          :options="formField?.typeOptions ?? column.typeOptions"
          :row="row"
          :choices="options"
          :locale="context.locale"
        />
      </FieldTypeInlinePanel>
      <button
        v-else-if="editor === 'boolean' && effectiveColumn.displayVariant === 'switch'"
        ref="editorElement"
        type="button"
        role="switch"
        class="yayaw-switch-root"
        :data-state="draft ? 'checked' : 'unchecked'"
        :aria-checked="Boolean(draft)"
        :disabled="optionsLoading"
        :aria-label="formField?.label ?? column.header"
        @click="draft = !draft; save()"
      ><span class="yayaw-switch-thumb" :data-state="draft ? 'checked' : 'unchecked'" /></button>
      <input
        v-else-if="editor === 'boolean'"
        ref="editorElement"
        :disabled="optionsLoading"
        :aria-label="formField?.label ?? column.header"
        v-model="draft"
        type="checkbox"
        class="yayaw-checkbox"
        @change="save()"
      />
      <InlineMultiSelect
        v-else-if="editor === 'select' && (optionSearch || options.length > LONG_OPTION_LIST)"
        v-model="draft"
        :multiple="false"
        :options="options"
        :search="optionSearch"
        :disabled="optionsLoading"
        :label="formField?.label ?? column.header"
        @commit="closeWith('self')"
        @cancel="cancelWithFocus"
        @tab="closeWith($event ? 'previous' : 'next')"
      />
      <FieldSelect
        v-else-if="editor === 'select'"
        :id="editorId"
        :model-value="draft"
        :options="options"
        :placeholder="formField?.label ?? column.header"
        :disabled="optionsLoading"
        :open="!optionsLoading"
        :label="formField?.label ?? column.header"
        @update:model-value="draft = $event; closeWith('self')"
        @update:open="!$event && nextTick(() => save())"
        @cancel="cancelWithFocus"
        @keydown.stop
      />
      <div v-else-if="editor === 'location'" class="yayaw-location-inline">
        <span ref="locationAnchor" class="yayaw-location-cell">
          <MapPin v-if="place" :size="14" aria-hidden="true" />
          <span>{{ formatLocation(value) || "—" }}</span>
        </span>
        <LocationEditor
          v-if="locationAnchor"
          :value="draft"
          :anchor="locationAnchor"
          floating
          actions
          autofocus
          :label="formField?.label ?? column.header"
          @change="draft = $event"
          @invalid-draft="draft = $event"
          @done="closeWith('self')"
          @cancel="cancelWithFocus"
          @leave="save()"
        />
      </div>
      <InlineMultiSelect
        v-else-if="editor === 'multiSelect'"
        v-model="draft"
        :options="options"
        :search="optionSearch"
        :disabled="optionsLoading"
        :label="formField?.label ?? column.header"
        :primary="inlineConfig.primary === true"
        @commit="closeWith('self')"
        @cancel="cancelWithFocus"
        @tab="closeWith($event ? 'previous' : 'next')"
      />
      <textarea
        v-else-if="editor === 'textarea' || editor === 'json'"
        ref="editorElement"
        v-model="draft as string"
        class="yayaw-textarea yayaw-inline-editor"
        :data-editor="editor"
        :disabled="optionsLoading"
        :aria-label="formField?.label ?? column.header"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="error ? errorId : undefined"
        autofocus
        @blur="onEditorBlur"
      />
      <input
        v-else
        ref="editorElement"
        v-model="draft"
        :type="editor === 'url' ? 'url' : 'text'"
        :inputmode="typesFormattedText ? fieldSpec.inputMode : undefined"
        :placeholder="typesFormattedText ? fieldSpec.placeholder : undefined"
        :title="typesFormattedText ? fieldSpec.hint : undefined"
        :data-inline-formatted="typesFormattedText ? '' : undefined"
        :data-field-kind="typesFormattedText ? fieldSpec.kind : undefined"
        autocomplete="off"
        class="yayaw-input yayaw-inline-editor"
        :class="{ 'yayaw-formatted-input-number': fieldSpec.kind === 'number' && typesFormattedText }"
        :disabled="optionsLoading"
        :aria-label="formField?.label ?? column.header"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="error ? errorId : undefined"
        autofocus
        @blur="onEditorBlur"
      />
      <span v-if="error && !kitEditor" :id="errorId" class="yayaw-inline-error" data-inline-error="" role="alert">{{
        error
      }}</span>
      <button
        v-if="optionsFailed"
        type="button"
        class="yayaw-button yayaw-button-outline"
        @click.stop="begin"
      >
        {{ fieldLabel("form.retry", context.locale, translationLookup(context.translations.value)) }}
      </button>
    </div>
    </component>
    <RecordCellFrame v-if="!editing || usesPanel" :record="recordCell">
    <VNodeRenderer v-if="customNode" :node="customNode" />
    <span
      v-else-if="effectiveColumn.type === 'location' && place"
      class="yayaw-location-cell"
      data-location-cell=""
      :title="placeTitle"
      ><MapPin :size="14" aria-hidden="true" /><span>{{
        formatLocation(place)
      }}</span></span
    >
    <span
      v-else-if="effectiveColumn.type === 'boolean' && effectiveColumn.displayVariant === 'switch'"
      class="yayaw-switch-root yayaw-cell-switch"
      :data-state="value ? 'checked' : 'unchecked'"
      role="img"
      :aria-label="value ? translateCell('common.true', 'True') : translateCell('common.false', 'False')"
      ><span class="yayaw-switch-thumb" :data-state="value ? 'checked' : 'unchecked'" /></span
    >
    <span
      v-else-if="effectiveColumn.type === 'boolean'"
      class="yayaw-boolean"
      :data-value="Boolean(value)"
      role="img"
      :aria-label="value ? translateCell('common.true', 'True') : translateCell('common.false', 'False')"
      ><Check v-if="value" :size="14" aria-hidden="true" /></span
    >
    <code v-else-if="effectiveColumn.type === 'code'" class="yayaw-code">{{
      displayCellValue(value, effectiveColumn, context.locale, props.row)
    }}</code>
    <FieldTypeValue
      v-else-if="displayKit"
      :editor="displayKit"
      :value="value"
      :options="column.typeOptions"
      :row="row"
      :choices="column.options"
      :locale="context.locale"
      :translations="context.translations.value as Record<string, unknown>"
    />
    <ImageCell
      v-else-if="imageUrl"
      :src="imageUrl"
      :alt="column.header"
      :editable="canEdit"
      @error="failedImageUrl = imageUrl"
    />
    <InitialsAvatar v-else-if="cellAvatar" size="cell" :name="cellAvatar.name" :shape="cellAvatar.shape" />
    <span v-else-if="effectiveColumn.type === 'image'" class="yayaw-cell-image yayaw-image-placeholder" role="img" :aria-label="column.header"><ImageIcon :size="16" aria-hidden="true" /></span>
    <a
      v-else-if="effectiveColumn.type === 'url' && url"
      :href="url"
      target="_blank"
      rel="noopener noreferrer"
      class="yayaw-link"
      @click.stop
    >
      <template v-if="effectiveColumn.urlDisplayMode === 'icon'">↗</template>
      <template v-else-if="effectiveColumn.urlDisplayMode === 'domain'">{{
        urlDomain
      }}</template>
      <template v-else>{{ url }}</template>
    </a>
    <span
      v-else-if="
        effectiveColumn.displayVariant === 'avatars' &&
        (effectiveColumn.type === 'select' ||
          effectiveColumn.type === 'multiSelect' ||
          effectiveColumn.type === 'tag')
      "
      class="yayaw-avatar-stack"
      data-avatar-stack=""
    >
      <TableTooltip v-for="person in avatarItems.shown" :key="person.key" :label="person.label">
        <span class="yayaw-avatar-stack-item" role="img" :aria-label="person.label" tabindex="0"
          ><InitialsAvatar :name="person.label" :source="person.image" decorative
        /></span>
      </TableTooltip>
      <TableTooltip v-if="avatarItems.hidden.length" :label="avatarOthers">
        <span class="yayaw-avatar-stack-item" role="img" :aria-label="avatarOthers" tabindex="0"
          ><span class="yayaw-avatar yayaw-avatar-stack-more" data-avatar="" aria-hidden="true"
            >+{{ avatarItems.hidden.length }}</span
          ></span
        >
      </TableTooltip>
    </span>
    <span
      v-else-if="
        effectiveColumn.type === 'select' ||
        effectiveColumn.type === 'multiSelect' ||
        effectiveColumn.type === 'tag' ||
        effectiveColumn.displayVariant === 'tag'
      "
      class="yayaw-tags"
    >
      <template
        v-for="(tag, index) in tags.filter(
          (item) => item !== null && item !== undefined && item !== ''
        )"
        :key="`${index}:${String(tag)}`"
      >
        <span v-if="tagChip(tag).pending" class="yayaw-tag-pending"
          ><span class="yayaw-sr-only">{{ context.tags?.labels.value.loading }}</span></span
        >
        <TagButton
          v-else
          :value="tag"
          :row="row"
          :appearance="tagChip(tag)"
          :actions="column.tagActions"
          :on-tag-click="column.onTagClick"
        />
      </template>
    </span>
    <pre v-else-if="effectiveColumn.type === 'json'" class="yayaw-json">{{
      displayCellValue(value, effectiveColumn, context.locale, props.row)
    }}</pre>
    <span v-else-if="barRatio !== undefined" class="yayaw-number-bar">
      <span class="yayaw-number-bar-track" aria-hidden="true"
        ><span :style="{ width: `${Math.round(barRatio * 100)}%` }"
      /></span>
      <span class="yayaw-number">{{
        displayCellValue(value, effectiveColumn, context.locale, props.row)
      }}</span>
    </span>
    <span
      v-else
      :class="{ 'yayaw-number': effectiveColumn.type === 'number' }"
      >{{ displayCellValue(value, effectiveColumn, context.locale, props.row) }}</span
    >
    </RecordCellFrame>
    <span v-if="slowSave" class="yayaw-inline-sending" data-inline-sending=""
      ><LoaderCircle :size="12" aria-hidden="true" />{{ il("inline.sending") }}</span
    >
    <span
      v-else-if="canEdit && !editing && editorIcon"
      class="yayaw-inline-icon"
      :class="{ 'is-start': editor === 'number' }"
      :data-inline-icon="editorIcon"
      aria-hidden="true"
      ><component :is="INLINE_EDITOR_ICON_COMPONENTS[editorIcon]"
    /></span>
    <CellActions v-if="endActions.length && (!editing || usesPanel)" :actions="endActions" />
    <span
      v-if="canEdit && behavior.fill && !editing"
      class="yayaw-inline-fill-handle"
      data-inline-fill-handle=""
      aria-hidden="true"
      :title="il('inline.fill_handle')"
      @pointerdown="onFillPointerDown"
      @pointermove="onFillPointerMove"
      @pointerup="onFillPointerUp"
    />
    <InlineEditPanel v-if="batch" :anchor="cellElement" :label="batch.title" @dismiss="closeBatch">
      <InlineBatchPreview
        :title="batch.title"
        :items="batch.items"
        :value-count="batch.valueCount"
        :busy="batch.busy"
        :locale="context.locale"
        :translate="translationLookup(context.translations.value)"
        @apply="applyBatch"
        @cancel="closeBatch"
      />
    </InlineEditPanel>
    <span v-if="error && !editing" class="yayaw-inline-error" role="alert">{{
      error
    }}</span>
    <span v-if="pending" class="yayaw-sr-only" aria-live="polite">{{ context.translations.value.saving ?? 'Saving…' }}</span>
    <div
      v-if="context.config.table.inlineEdit?.showDelayIndicator !== false && (pending || (dirty && scheduledAt != null))"
      class="yayaw-inline-progress"
      :class="{ 'is-saving': pending }"
      :title="String(pending ? context.translations.value.saving ?? 'Saving…' : context.translations.value['inline.save_scheduled'] ?? 'Save scheduled')"
    >
      <div class="yayaw-inline-progress-bar" :style="{ width: `${pending ? 100 : delayProgress}%` }" />
    </div>
  </div>
</template>
