<script setup lang="ts">
import { GripVertical, Star, Trash2 } from "lucide-vue-next";
import { computed, ref, useId } from "vue";
import {
  applyCollectionTemplate,
  collectionDuplicates,
  collectionTotals,
  ensureSinglePrimary,
  moveCollectionItem,
  setPrimaryItem,
} from "../../form-experience";
import { useFormUx } from "../../composables/use-form-ux";
import { optionControlKey } from "../../table-contracts";
import type { FormFieldDefinition, TableRecord } from "../../types";
import "../../form-experience.css";

/**
 * Collection rows edited in place in a table: drag or arrows to reorder,
 * totals, duplicates, templates and a primary item.
 */
const props = defineProps<{
  field: FormFieldDefinition;
  modelValue: unknown;
  disabled?: boolean;
  locale: string;
  error?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: TableRecord[]] }>();
const { ux } = useFormUx();
const labelId = useId();
const dragging = ref<number>();
const items = computed(() =>
  Array.isArray(props.modelValue) ? (props.modelValue as TableRecord[]) : []
);
const primaryKey = computed(() => props.field.primaryKey);
const columns = computed(() =>
  (props.field.itemFields ?? []).filter((item) => item.name !== primaryKey.value)
);
const duplicates = computed(() => collectionDuplicates(items.value, props.field.unique));
const totals = computed(() => collectionTotals(items.value, props.field.totals));
const sortable = computed(() => props.field.sortable !== false);
const change = (next: TableRecord[]): void => {
  if (!props.disabled) emit("update:modelValue", next);
};
const commit = (next: TableRecord[]): void =>
  change(primaryKey.value ? ensureSinglePrimary(next, primaryKey.value) : next);
const update = (index: number, name: string, value: unknown): void =>
  change(items.value.map((item, position) => (position === index ? { ...item, [name]: value } : item)));
const add = (): void => {
  const created =
    props.field.createItem?.(items.value) ??
    Object.fromEntries(
      columns.value.map((column) => [column.name, column.defaultValue ?? ""])
    );
  commit([...items.value, created as TableRecord]);
};
const keyOf = (item: TableRecord, index: number): string =>
  String(props.field.getItemKey?.(item, index) ?? item.id ?? `row-${index}`);
const drop = (index: number): void => {
  if (dragging.value !== undefined && dragging.value !== index) {
    change(moveCollectionItem(items.value, dragging.value, index));
  }
  dragging.value = undefined;
};
const totalText = (name: string): string =>
  totals.value[name] === undefined
    ? ""
    : new Intl.NumberFormat(props.locale).format(totals.value[name] ?? 0);
const cellText = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value);
const numberFrom = (text: string): unknown => {
  if (text === "") return null;
  const parsed = Number(text.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(parsed) ? parsed : text;
};
const optionFrom = (column: FormFieldDefinition, key: string): unknown =>
  (Array.isArray(column.options) ? column.options : []).find(
    (option) => optionControlKey(option.value) === key
  )?.value ?? null;
const columnOptions = (column: FormFieldDefinition) =>
  Array.isArray(column.options) ? column.options : [];
</script>

<template>
  <div class="yayaw-fx-collection-field" data-collection-inline="">
    <div v-if="field.templates?.length" class="yayaw-fx-actions">
      <span class="yayaw-fx-hint">{{ ux("formUx.fromTemplate") }}</span>
      <button
        v-for="template in field.templates"
        :key="template.id"
        type="button"
        class="yayaw-fx-button"
        :disabled="disabled"
        @click="commit(applyCollectionTemplate(items, template))"
      >
        {{ template.label }}
      </button>
    </div>
    <span :id="labelId" class="yayaw-sr-only">{{ field.label }}</span>
    <div class="yayaw-fx-collection-wrap">
      <table class="yayaw-fx-collection" :aria-labelledby="labelId">
        <thead>
          <tr>
            <th v-if="sortable"><span class="yayaw-sr-only">{{ ux("formUx.drag") }}</span></th>
            <th v-if="primaryKey" scope="col">{{ ux("formUx.primary") }}</th>
            <th v-for="column in columns" :key="column.name" scope="col">{{ column.label }}</th>
            <th><span class="yayaw-sr-only">{{ ux("formUx.deleteRow", { index: "" }) }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, index) in items"
            :key="keyOf(item, index)"
            :data-dragging="dragging === index ? '' : undefined"
            :data-duplicate="duplicates.has(index) ? '' : undefined"
            @dragover.prevent
            @drop.prevent="drop(index)"
          >
            <td v-if="sortable">
              <button
                type="button"
                class="yayaw-fx-handle yayaw-fx-icon-button"
                tabindex="-1"
                :aria-label="`${ux('formUx.drag')} ${index + 1}`"
                :disabled="disabled"
                :draggable="!disabled"
                @dragstart="dragging = index"
                @dragend="dragging = undefined"
              >
                <GripVertical :size="14" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="yayaw-fx-icon-button"
                :aria-label="`${ux('formUx.moveUp')} ${index + 1}`"
                :disabled="disabled || index === 0"
                @click="change(moveCollectionItem(items, index, index - 1))"
              >
                ↑
              </button>
              <button
                type="button"
                class="yayaw-fx-icon-button"
                :aria-label="`${ux('formUx.moveDown')} ${index + 1}`"
                :disabled="disabled || index === items.length - 1"
                @click="change(moveCollectionItem(items, index, index + 1))"
              >
                ↓
              </button>
            </td>
            <td v-if="primaryKey">
              <button
                type="button"
                class="yayaw-fx-icon-button"
                :aria-label="ux('formUx.makePrimary', { label: String(index + 1) })"
                :aria-pressed="item[primaryKey] === true"
                :disabled="disabled"
                @click="change(setPrimaryItem(items, index, primaryKey))"
              >
                <Star :size="14" aria-hidden="true" :fill="item[primaryKey] === true ? 'currentColor' : 'none'" />
              </button>
            </td>
            <td v-for="column in columns" :key="column.name">
              <input
                v-if="column.type === 'checkbox' || column.type === 'switch'"
                type="checkbox"
                :aria-label="`${column.label} ${index + 1}`"
                :checked="item[column.name] === true"
                :disabled="disabled"
                @change="update(index, column.name, ($event.target as HTMLInputElement).checked)"
              />
              <select
                v-else-if="column.type === 'select' && columnOptions(column).length"
                class="yayaw-fx-button"
                :aria-label="`${column.label} ${index + 1}`"
                :disabled="disabled"
                :value="item[column.name] === null || item[column.name] === undefined ? '' : optionControlKey(item[column.name])"
                @change="update(index, column.name, optionFrom(column, ($event.target as HTMLSelectElement).value))"
              >
                <option value="" />
                <option v-for="option in columnOptions(column)" :key="optionControlKey(option.value)" :value="optionControlKey(option.value)">
                  {{ option.label }}
                </option>
              </select>
              <input
                v-else
                type="text"
                :aria-label="`${column.label} ${index + 1}`"
                :inputmode="column.type === 'number' ? 'decimal' : undefined"
                :disabled="disabled"
                :value="cellText(item[column.name])"
                @input="update(index, column.name, column.type === 'number' ? numberFrom(($event.target as HTMLInputElement).value) : ($event.target as HTMLInputElement).value)"
              />
              <p v-if="duplicates.has(index) && Array.isArray(field.unique) && field.unique.includes(column.name)" class="yayaw-fx-error">
                {{ ux("formUx.duplicate") }}
              </p>
            </td>
            <td>
              <button
                type="button"
                class="yayaw-fx-icon-button"
                :aria-label="ux('formUx.deleteRow', { index: index + 1 })"
                :disabled="disabled"
                @click="commit(items.filter((_item, position) => position !== index))"
              >
                <Trash2 :size="14" aria-hidden="true" />
              </button>
            </td>
          </tr>
        </tbody>
        <tfoot v-if="field.totals && items.length">
          <tr>
            <td v-if="sortable">{{ ux("formUx.total") }}</td>
            <td v-if="primaryKey" />
            <td v-for="(column, position) in columns" :key="column.name" :data-total="column.name">
              {{ totalText(column.name) || (!sortable && position === 0 ? ux("formUx.total") : "") }}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
    <div>
      <button type="button" class="yayaw-fx-button" :disabled="disabled" @click="add">
        {{ field.addLabel ?? ux("formUx.addRow") }}
      </button>
    </div>
  </div>
</template>
