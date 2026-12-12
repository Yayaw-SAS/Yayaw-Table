<script setup lang="ts">
import { computed } from "vue";
import "./field-types.css";
import ChoicesEditor from "./ChoicesEditor.vue";
import DateTypeEditor from "./DateTypeEditor.vue";
import FileEditor from "./FileEditor.vue";
import InferUrlEditor from "./InferUrlEditor.vue";
import NumberTypeEditor from "./NumberTypeEditor.vue";
import RichTextEditor from "./RichTextEditor.vue";
import TextTypeEditor from "./TextTypeEditor.vue";
import {
  type FieldTypeEditorProps,
  provideFieldTypeLanguage,
} from "./use-field-type";

/**
 * The kit's editor of a field type, the same on every surface: forms,
 * inline cells, bulk editing. Each type's value, checks and texts come from
 * `field-types/`. The React `FieldTypeEditor`.
 */
const props = defineProps<FieldTypeEditorProps>();
const emit = defineEmits<{ change: [value: unknown] }>();
provideFieldTypeLanguage(() => ({
  locale: props.locale,
  translations: props.translations,
}));
const NUMBER_TYPES = ["money", "range", "priceOrPercent", "measure", "time"];
const DATE_TYPES = ["dateRange", "zonedDateTime", "timeZone"];
const TEXT_TYPES = ["color", "templateText", "pastedList", "keyValue"];
const shared = computed(() => ({
  value: props.value,
  options: props.options ?? {},
  surface: props.surface ?? "form",
  label: props.label,
  id: props.id,
  describedBy: props.describedBy,
  invalid: props.invalid,
  required: props.required,
  disabled: props.disabled,
  row: props.row,
  values: props.values,
  setFieldValue: props.setFieldValue,
}));
const onChange = (value: unknown): void => emit("change", value);
</script>

<template>
  <NumberTypeEditor
    v-if="NUMBER_TYPES.includes(editor)"
    v-bind="shared"
    :type="editor as 'money'"
    @change="onChange"
  />
  <DateTypeEditor
    v-else-if="DATE_TYPES.includes(editor)"
    v-bind="shared"
    :type="editor as 'dateRange'"
    @change="onChange"
  />
  <TextTypeEditor
    v-else-if="TEXT_TYPES.includes(editor)"
    v-bind="shared"
    :type="editor as 'color'"
    @change="onChange"
  />
  <FileEditor v-else-if="editor === 'file' || editor === 'image'" v-bind="shared" :image="editor === 'image'" @change="onChange" />
  <RichTextEditor v-else-if="editor === 'richText'" v-bind="shared" @change="onChange" />
  <ChoicesEditor
    v-else-if="editor === 'choices'"
    v-bind="shared"
    :choices="choices ?? []"
    :multiple="multiple === true"
    @change="onChange"
  />
  <InferUrlEditor v-else-if="editor === 'inferUrl'" v-bind="shared" @change="onChange" />
</template>
