<script setup lang="ts">
import { computed, inject, provide } from "vue";
import { type TableContextValue, tableContextKey } from "../../context";
import type {
  ColumnDefinition,
  InlineEditFieldSaveResult,
  TableInlineEditConfig,
  TableRecord,
} from "../../types";
import CellRenderer from "./CellRenderer.vue";

const props = defineProps<{
  /** The column declaration, as in the table (type, options, formats, `inlineEdit`). */
  column: ColumnDefinition;
  /** The record the value belongs to. */
  row: TableRecord;
  /** The value (defaults to the row's value for the column). */
  value?: unknown;
  /** Saves a value; resolve `false` or `{ success: false, error }` to keep the editor open with the message. */
  onSave: (
    value: unknown,
    row: TableRecord
  ) => InlineEditFieldSaveResult | Promise<InlineEditFieldSaveResult>;
  /** Table-level behavior: panel or cell, hint, save mode, undo. */
  inlineEdit?: TableInlineEditConfig;
  /** Language of the labels (the surrounding table's, else "en"). */
  locale?: string;
  /** Labels overriding the built-in ones (flat keys, as the table's). */
  translations?: Record<string, unknown>;
}>();

const parent = inject(tableContextKey, undefined);
const fieldName = computed(() => {
  const inline = typeof props.column.inlineEdit === "object" ? props.column.inlineEdit : {};
  return inline.formField ?? props.column.accessorKey ?? props.column.id;
});
const current = computed(() =>
  props.value === undefined ? props.row[fieldName.value] : props.value
);
const column = computed<ColumnDefinition>(() => ({
  ...props.column,
  inlineEdit: {
    ...(typeof props.column.inlineEdit === "object" ? props.column.inlineEdit : {}),
    enabled: true,
  },
}));
const update = async (_id: string, patch: TableRecord) => {
  const field = fieldName.value;
  const result = await props.onSave(patch[field], props.row);
  if (result === true) return { success: true };
  if (result === false) return { success: false };
  return result.success
    ? { success: true }
    : { success: false, error: result.fieldErrors?.[field] ?? result.error, fieldErrors: result.fieldErrors };
};
/**
 * The table's inline editor outside a table (a record sheet, a card): the
 * cell reads the few parts of a table context it needs, given here.
 */
const context = {
  config: {
    id: `inline-field-${props.column.id}`,
    columns: { definitions: [column.value], visible: [props.column.id], order: [props.column.id], mandatory: [] },
    table: {
      ...(parent?.config.table ?? {}),
      allowInlineEdit: true,
      allowEdit: true,
      canEditRow: undefined,
      inlineEdit: { ...(parent?.config.table.inlineEdit ?? {}), ...props.inlineEdit, enabled: true },
    },
  },
  tableType: props.column.id,
  actions: computed(() => ({ update })),
  translations: computed(() => ({
    ...(parent?.translations.value ?? {}),
    ...(props.translations ?? {}),
  })),
  locale: props.locale ?? parent?.locale ?? "en",
  getRowId: (row: TableRecord) => String(row.id ?? ""),
  refresh: async () => undefined,
  tags: parent?.tags,
} as unknown as TableContextValue;
provide(tableContextKey, context);
</script>

<template>
  <div class="yayaw-inline-field" data-slot="inline-edit-field">
    <CellRenderer :value="current" :row="row" :column="column" />
  </div>
</template>
