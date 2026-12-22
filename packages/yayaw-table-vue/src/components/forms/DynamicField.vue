<script setup lang="ts">
import { tableContextKey, useTableTranslation } from "../../context";
import {
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  useId,
  type PropType,
  ref,
  type VNodeChild,
  watch,
} from "vue";
import { Check } from "lucide-vue-next";
import {
  CheckboxIndicator,
  CheckboxRoot,
  RadioGroupIndicator,
  RadioGroupItem,
  RadioGroupRoot,
  SwitchRoot,
  SwitchThumb,
} from "reka-ui";
import { jsonFormDraft, jsonFormText, dataTypeDateInput, LONG_OPTION_LIST, optionControlKey, optionControlValue } from "../../table-contracts";
import { formLabel } from "../../form-view";
import type { FieldKitColumn } from "../../field-kit";
import { useFieldEditor } from "../../composables/use-field-editor";
import DateInput from "../../field-kit/DateInput.vue";
import FormattedInput from "../../field-kit/FormattedInput.vue";
import FieldCombobox from "./FieldCombobox.vue";
import FieldSelect from "./FieldSelect.vue";
import { dynamicFieldType, fieldIsHidden, fieldIsRequired } from "../../form-runtime";
import type { RemoteOptionSearch } from "../../composables/use-remote-option-search";
import { useFieldOptions } from "../../composables/use-field-options";
import CollectionField from "./CollectionField.vue";
import TablePickerField from "./TablePickerField.vue";
import LocationEditor from "../location/LocationEditor.vue";
import TagPicker from "../tags/TagPicker.vue";
import ChoiceControl from "./ChoiceControl.vue";
import DateShortcuts from "./DateShortcuts.vue";
import LinkedRecordsField from "./LinkedRecordsField.vue";
import { fieldIsReadOnly, resolveChoiceControl } from "../../form-experience";
import { createPanelKey, type FieldCreateBinding } from "../../composables/use-field-create";
import { useFormUx } from "../../composables/use-form-ux";
import FieldTypeEditor from "../../field-kit/types/FieldTypeEditor.vue";
import { fieldKitEditor } from "../../field-types/registry";
import type {
  FormFieldContext,
  FormFieldDefinition,
} from "../../types";

const label = useTableTranslation();
const props = defineProps<{
  field: FormFieldDefinition;
  modelValue: unknown;
  context: FormFieldContext;
  error?: string;
  errors?: Record<string, string>;
  path?: string;
  touched?: boolean;
  /** Extra descriptions of the control (a rule's hint). */
  describedExtra?: string;
  /** The computed value of a read-only field. */
  computedValue?: unknown;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: unknown];
  fieldChange: [name: string, value: unknown];
}>();
const fieldId = `yayaw-field-${useId()}`;
// A field of a tags column picks from the host's catalog.
const tagCatalog = inject(tableContextKey, undefined)?.tags;
const tagColumn = computed(() =>
  props.field.type === "multiSelect" || props.field.type === "select"
    ? tagCatalog?.columnForField(props.field.name)
    : undefined
);
const createTag = computed(() => {
  const column = tagColumn.value;
  return column && tagCatalog?.canCreate(column.columnId)
    ? (name: string) => tagCatalog.create(column.columnId, name)
    : undefined;
});
const errorMessage = computed(
  () => props.error ?? props.errors?.[props.path ?? props.field.name]
);
const remoteCombobox = computed(() => Boolean(props.field.searchOptions) && ["select", "multiSelect"].includes(props.field.type));
const optionSearch = computed<RemoteOptionSearch | undefined>(() => {
  const field = props.field;
  if (!(remoteCombobox.value && field.searchOptions)) return undefined;
  const { searchOptions, resolveOptions, createOption } = field;
  return {
    search: (query, signal) => searchOptions(query, props.context, signal),
    resolve: resolveOptions ? (values, signal) => resolveOptions(values, props.context, signal) : undefined,
    create: createOption ? (label, signal) => createOption(label, props.context, signal) : undefined,
    minLength: field.searchMinLength ?? 3,
    debounceMs: field.searchDebounceMs ?? 300,
  };
});
const optionScope = computed(() => JSON.stringify([
  props.context.tableId, props.context.formType, props.context.mode, props.context.row?.id ?? props.context.row?._id,
  props.field.name, props.field.optionsScope,
  ...(props.field.optionDependencies ?? []).map(name => props.context.values[name]),
]));
const {
  query,
  options: allOptions,
  created: localOptions,
  loading: optionsLoading,
  error: optionsError,
  reload: reloadOptions,
} = useFieldOptions({
  field: () => props.field,
  context: () => props.context,
  value: () => props.modelValue,
  remote: () => !remoteCombobox.value,
});
const optionPending = ref(false);
const optionCreateError = ref<string>();
let createRequest: AbortController | undefined;
const addingOption = ref(false);
const newOption = ref("");
const disabled = computed(() =>
  typeof props.field.disabled === "function"
    ? props.field.disabled(props.context)
    : props.field.disabled
);
// The field's `hidden` predicate and the form's rules (see form-conditions).
const hidden = computed(() => fieldIsHidden(props.field, props.context));
const required = computed(() => fieldIsRequired(props.field, props.context));
const update = (value: unknown): void => {
  if (!disabled.value) emit("update:modelValue", value);
};
const touch = (): void => props.context.touchField?.(props.field.name);
const selectionModel = computed({ get: () => props.modelValue, set: update });
const startAddingOption = (): void => {
  if (disabled.value) return;
  addingOption.value = true;
  props.field.onAddNew?.();
};
const cancelAddingOption = (): void => {
  createRequest?.abort();
  addingOption.value = false;
  optionPending.value = false;
};
const addOption = async (): Promise<void> => {
  const label = newOption.value.trim();
  if (!label || disabled.value || optionPending.value) return;
  const request = new AbortController();
  createRequest = request;
  optionPending.value = true;
  optionCreateError.value = undefined;
  try {
    const option = props.field.createOption
      ? await props.field.createOption(label, props.context, request.signal)
      : { label, value: label };
    if (request.signal.aborted) return;
    if (
      !option ||
      option.value === undefined ||
      option.value === null ||
      option.value === ""
    )
      throw new Error("The new option must have a persisted value");
    localOptions.value.push(option);
    update(option.value);
    newOption.value = "";
    addingOption.value = false;
  } catch (cause) {
    if (!request.signal.aborted)
      optionCreateError.value =
        cause instanceof Error ? cause.message : String(cause);
  } finally {
    if (!request.signal.aborted) optionPending.value = false;
  }
};
watch(
  () =>
    JSON.stringify([
      props.field.name,
      props.field.optionsScope,
      disabled.value,
      hidden.value,
      ...(props.field.optionDependencies ?? []).map(
        (name) => props.context.values[name]
      ),
    ]),
  cancelAddingOption
);
onBeforeUnmount(() => createRequest?.abort());
const valueType = computed(() => props.field.type === "json" ? "json" : dynamicFieldType(props.field, props.context));
const effectiveType = computed(() => {
  if (props.field.type === "json") return "textarea";
  if (
    !["dynamic-value", "dynamicValue", "value-type"].includes(props.field.type)
  ) {
    return props.field.type;
  }
  if (valueType.value === "boolean") {
    return "switch";
  }
  if (valueType.value === "json") {
    return "textarea";
  }
  if (valueType.value === "number") {
    return "number";
  }
  return "text";
});
const inputValue = computed(() => {
  if (effectiveType.value === "date" && props.modelValue instanceof Date) {
    return dataTypeDateInput(props.modelValue);
  }
  if (valueType.value === "json") {
    // An empty JSON value is an empty editor, not "null".
    return props.modelValue === null || props.modelValue === undefined ? "" : jsonFormText(props.modelValue);
  }
  return props.modelValue;
});
const updateInput = (event: Event): void => {
  const raw = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  if (effectiveType.value === "textarea" && valueType.value === "json") {
    update(jsonFormDraft(raw));
    return;
  }
  update(raw);
};
const customNode = computed(() =>
  props.field.renderField?.({
    field: {
      handleBlur: touch,
      handleChange: update,
      name: props.field.name,
      state: {
        meta: {
          errors: errorMessage.value ? [errorMessage.value] : [],
          isValid: !errorMessage.value,
          isTouched: props.touched,
        },
        value: props.modelValue,
      },
    },
    form: {
      getFieldValue: (name) => props.context.values[name],
      setFieldValue: (name, value) => {
        if (disabled.value) return;
        if (props.context.setFieldValue) {
          props.context.setFieldValue(name, value);
        } else if (name === props.field.name) {
          update(value);
        } else {
          emit("fieldChange", name, value);
        }
      },
    },
  })
);
const dateLimit = (value?: Date | string): string | undefined =>
  value instanceof Date ? dataTypeDateInput(value) : value;
// The Form view's controls: dropdowns, a popover calendar, switches and checkboxes.
const locale = computed(() => props.context.locale ?? "en");
// Numbers and dates are typed in the column's format, in the table's
// language (field kit): "12 500,5 €", "15/03/2027 14:30".
const fieldColumn = computed<FieldKitColumn | undefined>(() => {
  if (effectiveType.value === "number") {
    return {
      type: "number",
      numberFormat: props.field.numberFormat,
      valueFormat: props.field.valueFormat,
    };
  }
  if (effectiveType.value === "date") {
    return {
      type: "date",
      withTime: props.field.withTime,
      timeZone: props.field.timeZone,
      dateFormat: props.field.dateFormat,
      dateDisplayPreset: props.field.dateDisplayPreset,
      valueFormat: props.field.valueFormat,
    };
  }
  return;
});
const fieldSpec = useFieldEditor(fieldColumn, () => ({
  surface: "form",
  locale: locale.value,
  translations: props.context.translations as Record<string, unknown> | undefined,
  row: props.context.row,
  min: props.field.min,
  max: props.field.max,
  step: props.field.step,
}));
// Field types (money, ranges, files, rich text, ordered choices…): the kit's editor.
const kitEditor = computed(() =>
  remoteCombobox.value || tagColumn.value
    ? undefined
    : fieldKitEditor({
        type: props.field.type,
        typeOptions: props.field.typeOptions,
        options: props.field.options,
      })
);
const setOtherField = (name: string, value: unknown): void => {
  if (disabled.value) return;
  if (props.context.setFieldValue) {
    props.context.setFieldValue(name, value);
  } else {
    emit("fieldChange", name, value);
  }
};
const hintId = `${fieldId}-hint`;
const kitDescribedBy = computed(() =>
  [describedBy.value, fieldSpec.value.hint ? hintId : undefined]
    .filter(Boolean)
    .join(" ") || undefined
);
const choosePlaceholder = computed(
  () => props.field.placeholder ?? label("chooseOption", formLabel("choose", locale.value))
);
// Help and error both describe the control, with a rule's hint when there is one.
const describedBy = computed(() =>
  [
    props.field.description ? `${fieldId}-help` : "",
    errorMessage.value ? `${fieldId}-error` : "",
    props.describedExtra ?? "",
  ]
    .filter(Boolean)
    .join(" ") || undefined
);
const { ux } = useFormUx();
const readOnly = computed(() => fieldIsReadOnly(props.field));
const readOnlyText = computed(() => {
  const value = props.field.compute ? props.computedValue : props.modelValue;
  if (value === null || value === undefined || value === "") return "—";
  const option = Array.isArray(props.field.options)
    ? props.field.options.find((item) => Object.is(item.value, value))
    : undefined;
  if (option) return option.label;
  if (typeof value === "number") return new Intl.NumberFormat(locale.value).format(value);
  if (typeof value === "boolean") return value ? "✓" : "—";
  return Array.isArray(value) ? value.join(", ") : String(value);
});
// Select: segmented up to 4 options, a list up to 7, a search beyond (or remote, or creatable).
const choiceControl = computed(() => {
  if (props.field.type === "radio") {
    return props.field.control === "segmented" || props.field.control === "pills" || props.field.control === "cards"
      ? props.field.control
      : "radio";
  }
  if (props.field.type !== "select") return undefined;
  return resolveChoiceControl({
    type: "select",
    control: props.field.control,
    optionCount: allOptions.value.length,
    remote: Boolean(props.field.searchOptions),
    creatable: Boolean(props.field.create || props.field.createOption),
    searchable: props.field.searchable,
  });
});
const createPanel = inject(createPanelKey, undefined);
const createBinding = computed<FieldCreateBinding | undefined>(() => {
  const create = props.field.create;
  if (!create || props.context.bulkEdit) return undefined;
  return {
    create,
    context: props.context,
    fieldLabel: props.field.label,
    openForm: createPanel ? (text) => createPanel(props.field, text) : undefined,
  };
});
const linkedRecords = computed(
  () => props.field.type === "tablePicker" && props.field.tablePicker?.display !== "table"
);
const VNodeRenderer = defineComponent({
  props: {
    node: { type: null as unknown as PropType<VNodeChild>, required: true },
  },
  setup: (rendererProps) => () =>
    h("div", { class: "yayaw-custom-field" }, [rendererProps.node]),
});

watch(valueType, (next, previous) => {
  if (
    next === previous ||
    !["dynamic-value", "dynamicValue", "value-type"].includes(props.field.type)
  ) {
    return;
  }
  if (next === "boolean") {
    update(props.modelValue === true || props.modelValue === "true");
  } else if (next === "number") {
    update(props.modelValue === "" ? 0 : Number(props.modelValue));
  } else if (next === "string") {
    update(String(props.modelValue ?? ""));
  } else if (typeof props.modelValue !== "object") {
    try {
      update(JSON.parse(String(props.modelValue)));
    } catch {
      update({});
    }
  }
});
</script>

<template>
  <div
    v-if="!hidden"
    class="yayaw-form-field"
    :data-type="field.type"
    :data-field-name="field.name"
    @focusout="touch"
  >
    <label
      v-if="choiceControl !== 'segmented' && choiceControl !== 'cards'"
      :id="`${fieldId}-label`"
      :for="fieldId"
      class="yayaw-label"
    >
      {{ field.label }} <span v-if="required" aria-hidden="true">*</span>
    </label>
    <p v-if="field.description" :id="`${fieldId}-help`" class="yayaw-help">
      {{ field.description }}
    </p>
    <template v-if="field.searchOptions && !remoteCombobox">
      <input
        v-model="query"
        type="search"
        class="yayaw-input"
        :aria-label="`${field.label} ${label('searchOptions', 'search')}`"
        :disabled="disabled"
        autocomplete="off"
      />
    </template>
    <p v-if="optionsLoading && !remoteCombobox" class="yayaw-help" role="status">{{ label("loading", "Loading…") }}</p>
    <div v-if="optionsError && !remoteCombobox" class="yayaw-field-error" role="alert">
      {{ optionsError }}
      <button
        type="button"
        class="yayaw-button yayaw-button-outline"
        @click="reloadOptions"
      >
        {{ label("retry", "Retry") }}
      </button>
    </div>
    <template v-if="readOnly">
      <output :id="fieldId" class="yayaw-fx-readonly" :aria-labelledby="`${fieldId}-label`">{{ readOnlyText }}</output>
      <span class="yayaw-fx-hint">{{ ux(field.compute ? "formUx.computed" : "formUx.readOnly") }}</span>
    </template>
    <component
      :is="field.component"
      v-else-if="field.type === 'custom' && field.component"
      :model-value="modelValue"
      :field="field"
      :context="context"
      :disabled="disabled"
      :error="errorMessage"
      @update:model-value="update"
    />
    <VNodeRenderer
      v-else-if="field.type === 'custom' && customNode"
      :node="customNode"
    />
    <FieldTypeEditor
      v-else-if="kitEditor"
      :id="fieldId"
      :editor="kitEditor"
      :value="modelValue"
      :options="field.typeOptions"
      :surface="context.bulkEdit ? 'bulk' : 'form'"
      :label="field.label"
      :described-by="describedBy"
      :invalid="Boolean(errorMessage)"
      :required="required"
      :disabled="disabled"
      :row="context.row"
      :values="context.values"
      :set-field-value="setOtherField"
      :choices="allOptions"
      :multiple="field.type === 'multiSelect'"
      :locale="locale"
      :translations="context.translations as Record<string, unknown> | undefined"
      @change="update"
    />
    <textarea
      v-else-if="effectiveType === 'textarea'"
      :id="fieldId"
      class="yayaw-textarea"
      :value="inputValue as string"
      :placeholder="field.placeholder"
      :rows="field.rows ?? 4"
      :disabled="disabled"
      :required="required"
      :aria-invalid="Boolean(errorMessage)"
      :aria-required="required || undefined"
      :aria-describedby="describedBy"
      :class="{ 'yayaw-fx-json': valueType === 'json' }"
      :spellcheck="valueType === 'json' ? false : undefined"
      @input="updateInput"
    />
    <template v-else-if="tagColumn && tagCatalog && !remoteCombobox">
      <TagPicker
        :id="fieldId"
        :model-value="modelValue"
        mode="field"
        :tags="tagCatalog.tags(tagColumn.columnId)"
        :multiple="tagColumn.multiple"
        :labels="tagCatalog.labels.value"
        :label="field.label"
        :colored-tags="tagCatalog.coloredTags(tagColumn.columnId)"
        :disabled="disabled"
        :invalid="Boolean(errorMessage)"
        :described-by="describedBy"
        :placeholder="field.placeholder"
        :create="createTag"
        :load-error="tagCatalog.status(tagColumn.columnId) === 'error'"
        :retry="() => tagCatalog?.reload(tagColumn!.columnId)"
        @update:model-value="update"
      />
      <output v-if="tagCatalog.status(tagColumn.columnId) === 'loading'" class="yayaw-help">{{ tagCatalog.labels.value.loading }}</output>
    </template>
    <div
      v-else-if="field.type === 'select-with-add-new'"
      class="yayaw-add-select"
    >
      <p v-if="optionCreateError" class="yayaw-field-error" role="alert">
        {{ optionCreateError }}
      </p>
      <div v-if="addingOption" class="yayaw-inline-group">
        <input
          v-model="newOption"
          class="yayaw-input"
          :placeholder="field.placeholder ?? label('newItem', 'New item')"
          @keydown.enter.prevent="addOption"
          @keydown.esc.prevent="cancelAddingOption"
          :disabled="optionPending"
        />
        <button
          type="button"
          class="yayaw-button"
          :disabled="optionPending || disabled"
          :aria-label="label('createOption', 'Create option')"
          @click="addOption"
        >
          +
        </button>
        <button
          type="button"
          class="yayaw-button yayaw-button-outline"
          :aria-label="label('cancelNewOption', 'Cancel new option')"
          @click="cancelAddingOption"
        >
          ×
        </button>
      </div>
      <div v-else class="yayaw-inline-group">
        <FieldSelect
          :id="fieldId"
          v-model="selectionModel"
          :options="allOptions"
          :placeholder="choosePlaceholder"
          :disabled="disabled"
          :required="required"
          :invalid="Boolean(errorMessage)"
          :labelled-by="`${fieldId}-label`"
          :described-by="describedBy"
        />
        <button
          type="button"
          class="yayaw-button yayaw-button-outline"
          :disabled="disabled"
          @click="startAddingOption"
        >
          + Add
        </button>
      </div>
    </div>
    <ChoiceControl
      v-else-if="choiceControl === 'segmented' || choiceControl === 'pills' || choiceControl === 'cards'"
      :control="choiceControl"
      :label="field.label"
      :hide-label="field.hideLabel"
      :options="allOptions"
      :model-value="modelValue"
      :disabled="disabled"
      :required="required"
      :error="errorMessage"
      :described-by="describedBy"
      @update:model-value="update"
      @blur="touch"
    />
    <FieldCombobox
      v-else-if="field.type === 'multiSelect' || (field.type === 'select' && (remoteCombobox || choiceControl === 'combobox' || allOptions.length > LONG_OPTION_LIST))"
      :field-create="createBinding"
      :id="fieldId"
      v-model="selectionModel"
      :options="allOptions"
      :search="optionSearch"
      :search-scope="optionScope"
      :loading="remoteCombobox && optionsLoading"
      :load-error="remoteCombobox ? optionsError : undefined"
      :retry="reloadOptions"
      :multiple="field.type === 'multiSelect'"
      :label="field.label"
      :placeholder="choosePlaceholder"
      :locale="locale"
      :disabled="disabled"
      :required="required"
      :invalid="Boolean(errorMessage)"
      :labelled-by="`${fieldId}-label`"
      :described-by="describedBy"
    />
    <FieldSelect
      v-else-if="field.type === 'select' && choiceControl !== 'radio'"
      :id="fieldId"
      v-model="selectionModel"
      :options="allOptions"
      :placeholder="choosePlaceholder"
      :disabled="disabled"
      :required="required"
      :invalid="Boolean(errorMessage)"
      :labelled-by="`${fieldId}-label`"
      :described-by="describedBy"
    />
    <RadioGroupRoot
      v-else-if="field.type === 'radio' || choiceControl === 'radio'"
      class="yayaw-form-choices yayaw-field-choices"
      :model-value="modelValue === undefined || modelValue === null || modelValue === '' ? undefined : optionControlKey(modelValue)"
      :disabled="disabled"
      :aria-labelledby="`${fieldId}-label`"
      :aria-describedby="describedBy"
      @update:model-value="update(optionControlValue(String($event)))"
    >
      <div
        v-for="(option, index) in allOptions"
        :key="optionControlKey(option.value)"
        class="yayaw-form-choice"
      >
        <RadioGroupItem
          :id="index === 0 ? fieldId : `${fieldId}-${index}`"
          class="yayaw-radio"
          :value="optionControlKey(option.value)"
          :disabled="option.disabled"
        >
          <RadioGroupIndicator class="yayaw-radio-indicator" />
        </RadioGroupItem>
        <label class="yayaw-form-choice-label" :for="index === 0 ? fieldId : `${fieldId}-${index}`">{{ option.label }}</label>
      </div>
    </RadioGroupRoot>
    <div
      v-else-if="field.type === 'checkbox' && field.variant !== 'switch'"
      class="yayaw-form-choice yayaw-field-toggle"
    >
      <CheckboxRoot
        :id="fieldId"
        class="yayaw-checkbox"
        :model-value="Boolean(modelValue)"
        :disabled="disabled"
        :aria-labelledby="`${fieldId}-label`"
        :aria-describedby="describedBy"
        @update:model-value="update($event === true)"
      >
        <CheckboxIndicator class="yayaw-checkbox-indicator">
          <Check :size="14" aria-hidden="true" />
        </CheckboxIndicator>
      </CheckboxRoot>
      <span v-if="field.placeholder" class="yayaw-form-choice-label">{{ field.placeholder }}</span>
    </div>
    <div
      v-else-if="effectiveType === 'checkbox' || effectiveType === 'switch'"
      class="yayaw-form-choice yayaw-field-toggle"
    >
      <SwitchRoot
        :id="fieldId"
        class="yayaw-switch-root"
        :model-value="Boolean(modelValue)"
        :disabled="disabled"
        :aria-labelledby="`${fieldId}-label`"
        :aria-describedby="describedBy"
        @update:model-value="update($event === true)"
      >
        <SwitchThumb class="yayaw-switch-thumb" />
      </SwitchRoot>
      <span v-if="field.placeholder" class="yayaw-form-choice-label">{{ field.placeholder }}</span>
    </div>
    <DateInput
      v-else-if="effectiveType === 'date'"
      :id="fieldId"
      :spec="fieldSpec"
      :value="modelValue"
      :name="field.name"
      :data-date-time-field="field.withTime ? '' : undefined"
      :placeholder="field.placeholder"
      :min-day="dateLimit(field.minDate)"
      :max-day="dateLimit(field.maxDate)"
      :translations="context.translations as Record<string, unknown> | undefined"
      :disabled="disabled"
      :required="required"
      :invalid="Boolean(errorMessage)"
      :described-by="kitDescribedBy"
      @change="update($event ?? '')"
      @invalid-text="(text) => update(text)"
      @blur="touch"
    />
    <FormattedInput
      v-else-if="effectiveType === 'number'"
      :id="fieldId"
      :spec="fieldSpec"
      :value="modelValue"
      :name="field.name"
      :placeholder="field.placeholder"
      :disabled="disabled"
      :required="required"
      :invalid="Boolean(errorMessage)"
      :described-by="kitDescribedBy"
      data-number-field=""
      @change="update($event ?? '')"
      @invalid-text="(text) => update(text)"
      @blur="touch"
    />
    <LocationEditor
      v-else-if="effectiveType === 'location'"
      :input-id="fieldId"
      :value="modelValue"
      :label="field.label"
      :disabled="disabled"
      :invalid="Boolean(errorMessage)"
      :described-by="errorMessage ? `${fieldId}-error` : field.description ? `${fieldId}-help` : undefined"
      @change="update($event)"
      @invalid-draft="update($event)"
    />
    <CollectionField
      v-else-if="field.type === 'collection'"
      :field="field"
      :model-value="modelValue"
      :context="context"
      :errors="errors"
      :path="path ?? field.name"
      :disabled="disabled"
      @update:model-value="update"
    />
    <LinkedRecordsField
      v-else-if="linkedRecords"
      :id="fieldId"
      :field="field"
      :model-value="modelValue"
      :context="context"
      :disabled="disabled"
      :described-by="describedBy"
      @update:model-value="update"
      @blur="touch"
    />
    <TablePickerField
      v-else-if="field.type === 'tablePicker'"
      :id="fieldId"
      :field="field"
      :model-value="modelValue"
      :context="context"
      :disabled="disabled"
      @update:model-value="update"
    />
    <input
      v-else
      :id="fieldId"
      class="yayaw-input"
      :type="effectiveType === 'url' ? 'url' : field.inputType ?? 'text'"
      :value="inputValue as string | number"
      :placeholder="field.placeholder"
      :disabled="disabled"
      :required="required"
      :aria-invalid="Boolean(errorMessage)"
      :aria-required="required || undefined"
      :aria-describedby="describedBy"
      :autocomplete="field.autocomplete"
      :inputmode="field.inputMode"
      @input="updateInput"
    />
    <!-- After the control chain: a v-if inside it would start a new chain. -->
    <DateShortcuts
      v-if="effectiveType === 'date' && field.dateShortcuts !== false && !disabled && !readOnly && !context.bulkEdit"
      :with-time="field.withTime"
      @pick="(value) => { update(value); touch(); }"
    />
    <p
      v-if="fieldColumn && fieldSpec.hint"
      :id="hintId"
      class="yayaw-field-hint"
    >
      {{ fieldSpec.hint }}
    </p>
    <p
      v-if="errorMessage"
      :id="`${fieldId}-error`"
      class="yayaw-field-error"
      role="alert"
    >
      {{ errorMessage }}
    </p>
  </div>
</template>
