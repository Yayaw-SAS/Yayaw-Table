<script setup lang="ts">
import { X } from "lucide-vue-next";
import { computed, nextTick, ref, useId } from "vue";
import { useFormUx } from "../../composables/use-form-ux";
import type {
  FormFieldContext,
  FormFieldDefinition,
  TableActions,
  TableRecord,
} from "../../types";
import FormDialog from "./FormDialog.vue";
import TablePickerField from "./TablePickerField.vue";
import "../../form-experience.css";

/**
 * A table picker drawn as linked records: chips of the chosen rows and a
 * Browse button opening the table in a stacked drawer.
 */
const props = defineProps<{
  id: string;
  field: FormFieldDefinition;
  modelValue: unknown;
  context: FormFieldContext;
  disabled?: boolean;
  describedBy?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: unknown]; blur: [] }>();
const { ux } = useFormUx();
const labelId = useId();
const open = ref(false);
const browse = ref<HTMLButtonElement>();
const picker = computed(() => props.field.tablePicker);
const multiple = computed(() => picker.value?.multiple !== false);
const rowLabel = (row: TableRecord, id: string): string => {
  const own = picker.value?.getLabel?.(row as never);
  if (own) return own;
  for (const key of ["name", "title", "label"]) {
    if (typeof row[key] === "string" && row[key]) return row[key] as string;
  }
  return id;
};
const rowId = (row: TableRecord): string =>
  String(picker.value?.getRowId?.(row as never) ?? row.id ?? row._id ?? "");
const seen = ref<Record<string, string>>({});
const remember = (rows: readonly TableRecord[]): void => {
  const next = { ...seen.value };
  for (const row of rows) next[rowId(row)] = rowLabel(row, rowId(row));
  seen.value = next;
};
const labels = computed(() => {
  const source = picker.value?.data;
  const rows = typeof source === "function" ? source(props.context) : (source ?? []);
  const known: Record<string, string> = {};
  for (const row of rows) known[rowId(row)] = rowLabel(row, rowId(row));
  return { ...known, ...seen.value };
});
const selected = computed(() => {
  const current = props.modelValue;
  const listed = Array.isArray(current) ? current : [];
  return (multiple.value ? listed : [current]).filter(
    (value) => value !== null && value !== undefined && value !== ""
  );
});
const labelOf = (value: unknown): string => labels.value[String(value)] ?? String(value);
const remove = (value: unknown): void =>
  emit(
    "update:modelValue",
    multiple.value ? selected.value.filter((item) => !Object.is(item, value)) : null
  );
// The drawer shows the table; rows it lists name the chips.
const browsed = computed<FormFieldDefinition>(() => {
  const config = picker.value;
  if (!config) return props.field;
  const actions = config.actions;
  const wrap = (resolved: TableActions | undefined): TableActions | undefined =>
    resolved?.list
      ? {
          ...resolved,
          list: async (params) => {
            const result = await resolved.list?.(params);
            if (result) remember(result.data as TableRecord[]);
            return result as never;
          },
        }
      : resolved;
  return {
    ...props.field,
    tablePicker: {
      ...config,
      display: "table",
      actions:
        typeof actions === "function"
          ? (context: FormFieldContext) => wrap(actions(context) as TableActions)
          : wrap(actions as TableActions | undefined),
    } as never,
  };
});
const close = async (): Promise<void> => {
  open.value = false;
  emit("blur");
  await nextTick();
  browse.value?.focus();
};
</script>

<template>
  <div class="yayaw-fx-linked-field" data-linked-records="">
    <fieldset class="yayaw-fx-linked" :aria-labelledby="labelId" :aria-describedby="describedBy">
      <span :id="labelId" class="yayaw-sr-only">{{ field.label }}</span>
      <ul v-if="selected.length">
        <li v-for="value in selected" :key="String(value)" class="yayaw-fx-chip">
          {{ labelOf(value) }}
          <button
            type="button"
            :aria-label="ux('formUx.remove', { label: labelOf(value) })"
            :disabled="disabled"
            @click="remove(value)"
          >
            <X :size="12" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <span v-else class="yayaw-fx-linked-empty">{{ ux("formUx.linkedEmpty") }}</span>
      <button
        :id="id"
        ref="browse"
        type="button"
        class="yayaw-fx-button"
        :disabled="disabled"
        @click="open = true"
      >
        {{ ux("formUx.browse") }}
      </button>
    </fieldset>
    <FormDialog
      v-if="open"
      :open="true"
      :title="field.label"
      :description="ux('formUx.linkedCount', { count: selected.length })"
      presentation="drawer"
      width="56rem"
      :close-label="ux('formUx.close')"
      @close="close"
    >
      <div class="yayaw-record-body" data-linked-browser="">
        <TablePickerField
          :id="`${id}-browser`"
          :field="browsed"
          :model-value="modelValue"
          :context="context"
          :disabled="disabled"
          @update:model-value="emit('update:modelValue', $event)"
        />
      </div>
      <footer class="yayaw-record-footer">
        <button type="button" class="yayaw-button yayaw-fx-button" data-variant="primary" @click="close">
          {{ ux("formUx.done") }}
        </button>
      </footer>
    </FormDialog>
  </div>
</template>
