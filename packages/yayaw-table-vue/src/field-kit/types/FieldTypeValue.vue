<script setup lang="ts">
import { FileIcon } from "lucide-vue-next";
import { computed } from "vue";
import "./field-types.css";
import { translationLookup } from "../../field-kit";
import { fileValues, isImageFile } from "../../field-types/collections";
import {
  colorCss,
  type FieldKitEditorId,
  type FieldTypeOptions,
  fieldTypeText,
  isFieldType,
  safeFileUrl,
} from "../../field-types/registry";
import { richTextHtml, richTextPlain } from "../../field-types/rich-text";
import ImagePreview from "./ImagePreview.vue";
import RichOptionLabel from "./RichOptionLabel.vue";
import { provideFieldTypeLanguage } from "./use-field-type";

/**
 * A field type's value in a cell, a card or a detail: color dots, file
 * names and thumbnails, rich options with the primary one marked, and the
 * other types as their text in the reader's language. The React
 * `FieldTypeValue`.
 */
const props = defineProps<{
  editor: FieldKitEditorId;
  value: unknown;
  options?: FieldTypeOptions;
  row?: Readonly<Record<string, unknown>>;
  choices?: readonly unknown[];
  locale?: string;
  translations?: Readonly<Record<string, unknown>>;
}>();
const language = provideFieldTypeLanguage(() => ({
  locale: props.locale,
  translations: props.translations,
}));
const options = computed(() => props.options ?? {});
const items = computed(() =>
  (Array.isArray(props.value) ? props.value : [props.value]).filter(
    (item) => item !== null && item !== undefined && item !== ""
  )
);
const choiceOf = (item: unknown): unknown =>
  props.choices?.find((choice) =>
    Object.is((choice as { value?: unknown } | undefined)?.value, item)
  );
const text = computed(() =>
  isFieldType(props.editor)
    ? fieldTypeText(props.editor, props.value, options.value, {
        locale: language.value.locale,
        translate: translationLookup(language.value.translations),
        row: props.row,
      })
    : ""
);
const files = computed(() => fileValues(props.value));
const NUMERIC = ["money", "range", "priceOrPercent", "measure"];
</script>

<template>
  <span v-if="editor === 'choices'" class="yayaw-field-type-value-choices" data-field-type-value="choices">
    <RichOptionLabel
      v-for="(item, index) in items"
      :key="`${typeof item}:${String(item)}`"
      :option="choiceOf(item)"
      :value="item"
      :primary="options.primary === true && index === 0 && items.length > 1"
    />
  </span>
  <span v-else-if="editor === 'inferUrl' || !isFieldType(editor)" class="yayaw-truncate">{{ value == null ? "" : String(value) }}</span>
  <span v-else-if="!text" class="yayaw-help">—</span>
  <span v-else-if="editor === 'color'" class="yayaw-field-type-value-color" data-field-type-value="color">
    <span aria-hidden="true" class="yayaw-field-type-value-dot" :style="{ background: colorCss(value) }" />
    <span>{{ text }}</span>
  </span>
  <span v-else-if="editor === 'file' || editor === 'image'" class="yayaw-field-type-value-files" :data-field-type-value="editor">
    <template v-for="file in files.slice(0, 3)" :key="file.url">
      <ImagePreview v-if="editor === 'image' || isImageFile(file)" :url="file.url" :alt="file.name" :size="28" />
      <a
        v-else
        class="yayaw-field-type-value-file"
        :href="safeFileUrl(file.url) ? file.url : undefined"
        target="_blank"
        rel="noopener noreferrer"
        @click.stop
      >
        <FileIcon :size="14" aria-hidden="true" />
        <span>{{ file.name }}</span>
      </a>
    </template>
    <span v-if="files.length > 3" class="yayaw-help">+{{ files.length - 3 }}</span>
  </span>
  <span v-else-if="editor === 'richText'" class="yayaw-field-type-value-clamp" data-field-type-value="richText">
    {{ richTextPlain(richTextHtml(value, options.format)) }}
  </span>
  <span v-else :class="NUMERIC.includes(editor) ? 'yayaw-tabular' : 'yayaw-truncate'" :data-field-type-value="editor">{{ text }}</span>
</template>
