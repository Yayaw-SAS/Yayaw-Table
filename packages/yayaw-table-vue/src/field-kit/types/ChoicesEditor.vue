<script setup lang="ts">
import { GripVertical, Star, X } from "lucide-vue-next";
import { computed, nextTick, ref, useId } from "vue";
import { makePrimary, moveItem } from "../../field-types/collections";
import RichOptionLabel from "./RichOptionLabel.vue";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

interface Choice {
  value: boolean | number | string;
  label: string;
  description?: string;
  disabled?: boolean;
}

/**
 * Rich choices: one value picked in a list, or several kept in an order
 * set by dragging (or Alt + arrows), the first one primary when the field
 * asks for it. The React `ChoicesEditor`.
 */
const props = defineProps<
  FieldTypeEditorBaseProps & { choices: readonly unknown[]; multiple?: boolean }
>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const groupName = `yayaw-choices-${useId()}`;
const SEARCH_ABOVE = 7;
const COMBINING_MARKS = /[̀-ͯ]/g;
const options = computed(() => props.options ?? {});
const query = ref("");
const handles = ref<HTMLButtonElement[]>([]);
let dragged: number | undefined;
const list = computed(() => props.choices as readonly Choice[]);
const selected = computed<unknown[]>(() => {
  if (props.multiple) {
    return Array.isArray(props.value) ? props.value : [];
  }
  return [props.value].filter(
    (item) => item !== null && item !== undefined && item !== ""
  );
});
const optionOf = (item: unknown): Choice | undefined =>
  list.value.find((choice) => Object.is(choice.value, item));
const nameOf = (item: unknown): string => optionOf(item)?.label ?? String(item);
const fold = (text: string): string =>
  text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();
const searching = computed(() => list.value.length > SEARCH_ABOVE);
const visible = computed(() => {
  const needle = fold(query.value.trim());
  return list.value.filter(
    (choice) =>
      !(
        props.multiple &&
        selected.value.some((item) => Object.is(item, choice.value))
      ) &&
      (!needle ||
        fold(`${choice.label} ${choice.description ?? ""}`).includes(needle))
  );
});
const move = async (from: number, to: number): Promise<void> => {
  if (to < 0 || to >= selected.value.length) {
    return;
  }
  emit("change", moveItem(selected.value, from, to));
  await nextTick();
  handles.value[to]?.focus();
};
const onHandleKey = async (event: KeyboardEvent, index: number): Promise<void> => {
  if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
    event.preventDefault();
    event.stopPropagation();
    await move(index, index + (event.key === "ArrowUp" ? -1 : 1));
  }
};
const onDragStart = (event: DragEvent, index: number): void => {
  dragged = index;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }
};
const onDrop = async (index: number): Promise<void> => {
  if (dragged !== undefined) {
    await move(dragged, index);
  }
  dragged = undefined;
};
const setHandle = (node: unknown, index: number): void => {
  if (node instanceof HTMLButtonElement) {
    handles.value[index] = node;
  }
};
</script>

<template>
  <fieldset
    v-if="!multiple"
    class="yayaw-field-type yayaw-field-type-fieldset"
    data-field-type="choices"
    data-slot="field-type-editor"
    :aria-describedby="describedBy"
  >
    <legend class="yayaw-sr-only">{{ label }}</legend>
    <input
      v-if="searching"
      v-model="query"
      type="search"
      class="yayaw-input"
      :aria-label="`${label} – ${t('types.addChoice')}`"
      :placeholder="t('types.addChoice')"
      :disabled="disabled"
    />
    <div class="yayaw-choice-list">
      <label
        v-for="choice in (query.trim() ? visible : list)"
        :key="String(choice.value)"
        class="yayaw-choice"
        :data-choice="String(choice.value)"
        :data-checked="Object.is(value, choice.value) ? '' : undefined"
      >
        <input
          type="radio"
          class="yayaw-sr-only"
          :name="groupName"
          :checked="Object.is(value, choice.value)"
          :disabled="disabled || choice.disabled"
          @change="emit('change', choice.value)"
        />
        <RichOptionLabel :option="choice" :value="choice.value" />
      </label>
    </div>
  </fieldset>
  <div v-else class="yayaw-field-type" data-field-type="choices" data-slot="field-type-editor">
    <ol v-if="selected.length" class="yayaw-choice-order" :aria-label="label" :aria-describedby="describedBy">
      <li
        v-for="(item, index) in selected"
        :key="`${typeof item}:${String(item)}`"
        class="yayaw-choice-item"
        :data-selected-choice="String(item)"
        :draggable="options.ordered === true && !disabled"
        @dragstart="onDragStart($event, index)"
        @dragover.prevent
        @drop.prevent="onDrop(index)"
      >
        <button
          v-if="options.ordered"
          :ref="(node) => setHandle(node, index)"
          type="button"
          class="yayaw-button yayaw-button-ghost yayaw-field-type-icon yayaw-drag-handle"
          data-drag-handle=""
          :aria-label="t('types.dragHandle', { item: nameOf(item) })"
          :title="t('types.reorderHint')"
          :disabled="disabled"
          @keydown="onHandleKey($event, index)"
        >
          <GripVertical :size="16" aria-hidden="true" />
        </button>
        <span class="yayaw-field-type-grow">
          <RichOptionLabel :option="optionOf(item)" :value="item" :primary="options.primary === true && index === 0" />
        </span>
        <button
          v-if="options.primary"
          type="button"
          class="yayaw-button yayaw-button-ghost yayaw-field-type-icon"
          data-make-primary=""
          :aria-label="t('types.makePrimary', { item: nameOf(item) })"
          :aria-pressed="index === 0"
          :disabled="disabled"
          @click="emit('change', makePrimary(selected, item))"
        >
          <Star :size="16" aria-hidden="true" :fill="index === 0 ? 'currentColor' : 'none'" />
        </button>
        <button
          type="button"
          class="yayaw-button yayaw-button-ghost yayaw-field-type-icon"
          :aria-label="t('types.removeItem', { item: nameOf(item) })"
          :disabled="disabled"
          @click="emit('change', selected.filter((_, position) => position !== index))"
        >
          <X :size="16" aria-hidden="true" />
        </button>
      </li>
    </ol>
    <p v-else class="yayaw-help">{{ t("types.noChoices") }}</p>
    <p v-if="options.ordered && selected.length > 1" class="yayaw-help">{{ t("types.reorderHint") }}</p>
    <input
      v-if="searching"
      v-model="query"
      type="search"
      class="yayaw-input"
      :aria-label="`${label} – ${t('types.addChoice')}`"
      :placeholder="t('types.addChoice')"
      :disabled="disabled"
    />
    <ul v-if="visible.length" class="yayaw-choice-list" :aria-label="t('types.addChoice')">
      <li v-for="choice in visible" :key="String(choice.value)">
        <button
          type="button"
          class="yayaw-choice"
          :data-add-choice="String(choice.value)"
          :disabled="disabled || choice.disabled"
          @click="emit('change', [...selected, choice.value])"
        >
          <RichOptionLabel :option="choice" :value="choice.value" />
        </button>
      </li>
    </ul>
  </div>
</template>
