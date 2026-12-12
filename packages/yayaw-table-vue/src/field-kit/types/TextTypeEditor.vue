<script setup lang="ts">
import { Braces, Plus, Trash2 } from "lucide-vue-next";
import {
  computed,
  nextTick,
  ref,
  toRaw,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import {
  insertAtCursor,
  KEY_VALUE_KINDS,
  type KeyValueEntry,
  type KeyValueKind,
  keyValueEntries,
  keyValueRecord,
  newKeyValueEntry,
  parsePastedList,
  renderTemplate,
  templateToken,
} from "../../field-types/collections";
import {
  colorCss,
  colorName,
  colorSwatches,
  normalizeHexColor,
} from "../../field-types/registry";
import {
  describedByIds,
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

/**
 * Text-like field types: a theme or hex color (`color`), a text with the
 * host's variables (`templateText`), a pasted list (`pastedList`) and free
 * keys with typed values (`keyValue`). The React `ColorEditor`,
 * `TemplateTextEditor`, `PastedListEditor` and `KeyValueEditor`.
 */
const props = defineProps<
  FieldTypeEditorBaseProps & {
    type: "color" | "keyValue" | "pastedList" | "templateText";
  }
>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const options = computed(() => props.options ?? {});
const baseId = `yayaw-type-${useId()}`;

// color
const currentColor = computed(() =>
  typeof props.value === "string" ? props.value : ""
);
const hex = ref(normalizeHexColor(currentColor.value) ?? "");
watch(currentColor, (next) => {
  const normalized = normalizeHexColor(next);
  if (normalized) {
    hex.value = normalized;
  }
});
const validHex = computed(() => normalizeHexColor(hex.value));
const onHex = (event: Event): void => {
  const text = (event.target as HTMLInputElement).value.trim();
  hex.value = text;
  const next = normalizeHexColor(text.startsWith("#") ? text : `#${text}`);
  if (next) {
    emit("change", next);
  } else if (!text) {
    emit("change", null);
  }
};
const onPicker = (event: Event): void => {
  const next = (event.target as HTMLInputElement).value;
  hex.value = next;
  emit("change", next);
};

// templateText
const area = useTemplateRef<HTMLTextAreaElement>("area");
const templateText = computed(() =>
  typeof props.value === "string" ? props.value : ""
);
const variables = computed(() => options.value.variables ?? []);
const templateParts = computed(() =>
  renderTemplate(templateText.value, variables.value, {
    ...props.row,
    ...props.values,
  })
);
const insertVariable = async (key: string): Promise<void> => {
  const node = area.value;
  const text = templateText.value;
  const result = insertAtCursor(
    text,
    templateToken(key),
    node?.selectionStart ?? text.length,
    node?.selectionEnd ?? text.length
  );
  emit("change", result.text);
  await nextTick();
  node?.focus();
  node?.setSelectionRange(result.caret, result.caret);
};

// pastedList
const listText = (value: unknown): string => {
  if (Array.isArray(value)) {
    return value.join("\n");
  }
  return typeof value === "string" ? value : "";
};
const pasted = ref(listText(props.value));
const removed = ref(0);
let lastList: unknown = props.value;
const pastedResult = computed(() =>
  parsePastedList(pasted.value, options.value)
);
const updateList = (event: Event): void => {
  const next = (event.target as HTMLTextAreaElement).value;
  pasted.value = next;
  const parsed = parsePastedList(next, options.value);
  removed.value = parsed.duplicates;
  lastList = parsed.items.length ? parsed.items : null;
  emit("change", lastList);
};
const countText = computed(() => {
  const count = pastedResult.value.items.length;
  const parts = [
    count === 1 ? t("types.itemCountOne") : t("types.itemCount", { count }),
  ];
  if (removed.value > 0) {
    parts.push(t("types.duplicatesRemoved", { count: removed.value }));
  }
  return parts.join(" · ");
});

// keyValue
const entries = ref<KeyValueEntry[]>(keyValueEntries(props.value));
let lastRecord: unknown = props.value;
const kinds = computed(() => options.value.kinds ?? KEY_VALUE_KINDS);
const problems = computed(() => keyValueRecord(entries.value));
const updateEntries = (next: KeyValueEntry[]): void => {
  entries.value = next;
  const result = keyValueRecord(next);
  lastRecord = Object.keys(result.value).length ? result.value : null;
  emit("change", lastRecord);
};
const changeEntry = (id: string, patch: Partial<KeyValueEntry>): void =>
  updateEntries(
    entries.value.map((entry) =>
      entry.id === id ? { ...entry, ...patch } : entry
    )
  );
const changeKind = (id: string, kind: string): void =>
  changeEntry(id, {
    kind: kind as KeyValueKind,
    value: kind === "boolean" ? false : "",
  });
const kindLabel = (kind: KeyValueKind): string =>
  t(`types.kind.${kind}` as const);
const entryText = (entry: KeyValueEntry): string =>
  entry.value === null || entry.value === undefined ? "" : String(entry.value);

watch(
  () => props.value,
  (next) => {
    // A parent's reactive copy of what was emitted is the same value.
    const value = toRaw(next);
    if (props.type === "pastedList" && !Object.is(value, lastList)) {
      lastList = value;
      pasted.value = listText(value);
    }
    if (props.type === "keyValue" && !Object.is(value, lastRecord)) {
      lastRecord = value;
      entries.value = keyValueEntries(value);
    }
  }
);
</script>

<template>
  <div class="yayaw-field-type" :data-field-type="type" data-slot="field-type-editor">
    <template v-if="type === 'color'">
      <fieldset class="yayaw-field-type-swatches yayaw-field-type-fieldset" :aria-describedby="describedBy">
        <legend class="yayaw-sr-only">{{ label }} – {{ t("types.themeColors") }}</legend>
        <button
          v-for="swatch in colorSwatches(options)"
          :key="swatch"
          type="button"
          class="yayaw-field-type-swatch"
          :data-color-swatch="swatch"
          :aria-label="colorName(swatch, t)"
          :aria-pressed="currentColor === swatch"
          :disabled="disabled"
          :style="{ background: colorCss(swatch) }"
          @click="emit('change', currentColor === swatch ? null : swatch)"
        />
      </fieldset>
      <div v-if="options.allowCustom !== false" class="yayaw-field-type-row">
        <input
          :key="validHex ? 'picked' : 'empty'"
          type="color"
          class="yayaw-field-type-color-input"
          :aria-label="`${label} – ${t('types.customColor')}`"
          :disabled="disabled"
          :value="validHex"
          @input="onPicker"
        />
        <input
          :id="id"
          class="yayaw-input yayaw-field-type-hex"
          :aria-label="`${label} – ${t('types.hex')}`"
          :aria-describedby="describedBy"
          :aria-invalid="invalid || (hex !== '' && !validHex) ? true : undefined"
          :disabled="disabled"
          placeholder="#RRGGBB"
          :value="hex"
          @input="onHex"
        />
      </div>
    </template>
    <template v-else-if="type === 'templateText'">
      <div v-if="variables.length" class="yayaw-field-type-wrap yayaw-field-type-row" role="toolbar" :aria-label="t('types.insertVariable')">
        <button
          v-for="variable in variables"
          :key="variable.key"
          type="button"
          class="yayaw-button yayaw-button-outline yayaw-field-type-chip"
          :data-template-variable="variable.key"
          :disabled="disabled"
          @mousedown.prevent
          @click="insertVariable(variable.key)"
        >
          <Braces :size="12" aria-hidden="true" />
          {{ variable.label }}
        </button>
      </div>
      <textarea
        :id="id"
        ref="area"
        class="yayaw-textarea"
        rows="4"
        :aria-label="label"
        :aria-describedby="describedByIds(describedBy, `${baseId}-preview`)"
        :aria-invalid="invalid ? true : undefined"
        :aria-required="required ? true : undefined"
        :disabled="disabled"
        :value="templateText"
        @input="emit('change', ($event.target as HTMLTextAreaElement).value || null)"
      />
      <div :id="`${baseId}-preview`" class="yayaw-field-type-preview" data-template-preview="">
        <p class="yayaw-help">{{ t("types.preview") }}</p>
        <p class="yayaw-field-type-preview-text">
          <template v-for="(part, index) in templateParts" :key="`${part.kind}-${index}`">
            <template v-if="part.kind === 'text'">{{ part.text }}</template>
            <mark v-else class="yayaw-field-type-variable" :data-known="part.known ? '' : undefined">{{ part.text }}</mark>
          </template>
        </p>
      </div>
    </template>
    <template v-else-if="type === 'pastedList'">
      <textarea
        :id="id"
        class="yayaw-textarea yayaw-field-type-mono"
        rows="5"
        :aria-label="label"
        :aria-describedby="describedByIds(describedBy, `${baseId}-count`)"
        :aria-invalid="invalid || pastedResult.invalid.length > 0 ? true : undefined"
        :aria-required="required ? true : undefined"
        :placeholder="t('types.pasteHint')"
        :disabled="disabled"
        :value="pasted"
        @input="updateList"
        @blur="pasted = pastedResult.items.join('\n')"
      />
      <p :id="`${baseId}-count`" class="yayaw-help" aria-live="polite" :data-pasted-count="pastedResult.items.length">
        {{ countText }}
        <span v-if="pastedResult.invalid.length" class="yayaw-field-error"> · {{ t("types.invalidItems", { items: pastedResult.invalid.slice(0, 3).join(", ") }) }}</span>
      </p>
    </template>
    <template v-else>
      <datalist v-if="options.keys?.length" :id="`${baseId}-keys`">
        <option v-for="key in options.keys" :key="key" :value="key" />
      </datalist>
      <fieldset
        v-for="entry in entries"
        :key="entry.id"
        class="yayaw-field-type-row yayaw-field-type-fieldset yayaw-field-type-wrap"
        data-key-value-entry=""
      >
        <legend class="yayaw-sr-only">{{ entry.key || t("types.key") }}</legend>
        <input
          class="yayaw-input yayaw-field-type-key"
          :aria-label="t('types.key')"
          :aria-invalid="problems.duplicates.includes(entry.key.trim()) ? true : undefined"
          :placeholder="t('types.key')"
          :list="options.keys?.length ? `${baseId}-keys` : undefined"
          :disabled="disabled"
          :value="entry.key"
          @input="changeEntry(entry.id, { key: ($event.target as HTMLInputElement).value })"
        />
        <select
          class="yayaw-select yayaw-field-type-side"
          :aria-label="t('types.type')"
          :disabled="disabled"
          :value="entry.kind"
          @change="changeKind(entry.id, ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="kind in kinds" :key="kind" :value="kind">{{ kindLabel(kind) }}</option>
        </select>
        <label v-if="entry.kind === 'boolean'" class="yayaw-field-type-choice">
          <input
            type="checkbox"
            :checked="entry.value === true"
            :disabled="disabled"
            @change="changeEntry(entry.id, { value: ($event.target as HTMLInputElement).checked })"
          />
          {{ t("types.yes") }}
        </label>
        <input
          v-else
          class="yayaw-input yayaw-field-type-grow"
          :type="entry.kind === 'url' ? 'url' : 'text'"
          :inputmode="entry.kind === 'number' ? 'decimal' : undefined"
          :aria-label="`${entry.key || t('types.key')} – ${t('types.value')}`"
          :aria-invalid="problems.invalid.includes(entry.key.trim()) ? true : undefined"
          :placeholder="entry.kind === 'date' ? '2027-03-15' : undefined"
          :disabled="disabled"
          :value="entryText(entry)"
          @input="changeEntry(entry.id, { value: ($event.target as HTMLInputElement).value })"
        />
        <button
          type="button"
          class="yayaw-button yayaw-button-ghost yayaw-field-type-icon"
          :aria-label="t('types.removeItem', { item: entry.key || t('types.key') })"
          :disabled="disabled"
          @click="updateEntries(entries.filter((item) => item.id !== entry.id))"
        >
          <Trash2 :size="16" aria-hidden="true" />
        </button>
      </fieldset>
      <div>
        <button
          type="button"
          class="yayaw-button yayaw-button-outline"
          data-key-value-add=""
          :disabled="disabled"
          @click="updateEntries([...entries, newKeyValueEntry(kinds[0])])"
        >
          <Plus :size="16" aria-hidden="true" />
          {{ t("types.addEntry") }}
        </button>
      </div>
      <p v-if="problems.duplicates.length" class="yayaw-field-error" role="alert">
        {{ t("types.duplicateKey", { key: problems.duplicates[0] }) }}
      </p>
    </template>
  </div>
</template>
