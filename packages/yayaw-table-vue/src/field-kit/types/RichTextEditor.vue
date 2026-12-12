<script setup lang="ts">
import { Bold, Italic, Link2, List, ListOrdered, Underline } from "lucide-vue-next";
import { computed, onMounted, useTemplateRef, watch } from "vue";
import {
  escapeHtml,
  richTextHtml,
  richTextPlain,
  richTextValue,
  safeLinkHref,
  sanitizeRichText,
} from "../../field-types/rich-text";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

/**
 * A light rich text editor: bold, italic, underline, lists and links with
 * the toolbar or the usual shortcuts. Pastes and output are sanitized; the
 * value is HTML or Markdown (`typeOptions.format`). The React `RichTextEditor`.
 */
const props = defineProps<FieldTypeEditorBaseProps>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const editor = useTemplateRef<HTMLDivElement>("editor");
const format = computed(() => props.options?.format);
const TOOLBAR = [
  { command: "bold", key: "b", icon: Bold, label: "types.bold" },
  { command: "italic", key: "i", icon: Italic, label: "types.italic" },
  { command: "underline", key: "u", icon: Underline, label: "types.underline" },
  { command: "insertUnorderedList", key: "", icon: List, label: "types.bulletList" },
  { command: "insertOrderedList", key: "", icon: ListOrdered, label: "types.numberedList" },
] as const;
let lastValue: unknown;
const render = (): void => {
  const node = editor.value;
  if (!node || Object.is(props.value, lastValue)) {
    return;
  }
  lastValue = props.value;
  const html = richTextHtml(props.value, format.value);
  if (sanitizeRichText(node.innerHTML) !== html) {
    // The HTML was sanitized by `richTextHtml` (allow-list of tags and links).
    node.innerHTML = html;
  }
};
onMounted(render);
watch(() => [props.value, format.value], render);
const emitValue = (): void => {
  const node = editor.value;
  if (!node) {
    return;
  }
  const next = richTextValue(node.innerHTML, format.value);
  const stored = richTextPlain(richTextHtml(next, format.value)) ? next : null;
  lastValue = stored;
  emit("change", stored);
};
const run = (command: string, argument?: string): void => {
  editor.value?.focus();
  document.execCommand(command, false, argument);
  emitValue();
};
const addLink = (): void => {
  const href = safeLinkHref(
    window.prompt(t("types.linkPrompt"), "https://") ?? ""
  );
  if (href) {
    run("createLink", href);
  }
};
const onKeydown = (event: KeyboardEvent): void => {
  if (!(event.metaKey || event.ctrlKey)) {
    return;
  }
  const key = event.key.toLowerCase();
  const tool = TOOLBAR.find((item) => item.key && item.key === key);
  if (tool) {
    event.preventDefault();
    run(tool.command);
  } else if (key === "k") {
    event.preventDefault();
    addLink();
  }
};
const onPaste = (event: ClipboardEvent): void => {
  event.preventDefault();
  const html = event.clipboardData?.getData("text/html") ?? "";
  const text = event.clipboardData?.getData("text/plain") ?? "";
  const safe = html
    ? sanitizeRichText(html)
    : escapeHtml(text).replaceAll("\n", "<br>");
  document.execCommand("insertHTML", false, safe);
  emitValue();
};
const length = computed(
  () => richTextPlain(richTextHtml(props.value, format.value)).length
);
</script>

<template>
  <div class="yayaw-field-type yayaw-rich-text" data-field-type="richText" data-slot="field-type-editor">
    <div class="yayaw-rich-text-toolbar" role="toolbar" :aria-label="`${label} – ${t('types.formatting')}`">
      <button
        v-for="tool in TOOLBAR"
        :key="tool.command"
        type="button"
        class="yayaw-button yayaw-button-ghost yayaw-field-type-icon"
        :data-rich-command="tool.command"
        :aria-label="t(tool.label)"
        :disabled="disabled"
        @mousedown.prevent
        @click="run(tool.command)"
      >
        <component :is="tool.icon" :size="16" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="yayaw-button yayaw-button-ghost yayaw-field-type-icon"
        :aria-label="t('types.link')"
        :disabled="disabled"
        @mousedown.prevent
        @click="addLink"
      >
        <Link2 :size="16" aria-hidden="true" />
      </button>
    </div>
    <div
      :id="id"
      ref="editor"
      class="yayaw-rich-text-input"
      role="textbox"
      tabindex="0"
      data-rich-text-input=""
      aria-multiline="true"
      :aria-label="label"
      :aria-describedby="describedBy"
      :aria-invalid="invalid ? true : undefined"
      :aria-required="required ? true : undefined"
      :contenteditable="!disabled"
      @input="emitValue"
      @blur="emitValue"
      @keydown="onKeydown"
      @paste="onPaste"
    />
    <p v-if="options?.maxLength !== undefined" class="yayaw-rich-text-count" :data-over="length > options.maxLength ? '' : undefined">
      {{ length }} / {{ options.maxLength }}
    </p>
  </div>
</template>
