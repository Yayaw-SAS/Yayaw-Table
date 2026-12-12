<script setup lang="ts">
import { computed, nextTick, ref, useId } from "vue";
import { Plus, X } from "lucide-vue-next";
import { ListboxContent, ListboxFilter, ListboxItem, ListboxRoot, PopoverContent, PopoverRoot, PopoverTrigger } from "reka-ui";
import { bulkConditionMessages } from "../../bulk-editor";
import {
  type BulkOperationField,
  type BulkOperationId,
  bulkAmountLabel,
  bulkOperationIsAmount,
  bulkOperationLabel,
  fillBulkWords,
} from "../../bulk-operations";
import type { BulkWords } from "../../bulk-words";
import { useTableContext } from "../../context";
import type { FormFieldDefinition } from "../../types";

/** One field of the draft: what it holds now, the operation, and its value. */
export interface BulkDraftField {
  field: FormFieldDefinition;
  shape: BulkOperationField;
  operations: BulkOperationId[];
  op: BulkOperationId;
  amount: string;
  summary: string;
  missing: boolean;
  mixed: { id: string; label: string }[];
}

const props = defineProps<{
  drafts: BulkDraftField[];
  available: FormFieldDefinition[];
  words: BulkWords;
  disabled: boolean;
  /** Fields held back by a rule that reads values differing across the selection. */
  blocked?: { field: FormFieldDefinition; mixed: string[]; mixedIds: string[] }[];
}>();
const emit = defineEmits<{
  add: [name: string];
  remove: [name: string];
  operation: [name: string, op: BulkOperationId];
  amount: [name: string, value: string];
}>();
const table = useTableContext();
const groupId = useId();
const conditionWords = computed(() => bulkConditionMessages(table.locale));
const open = ref(false);
const search = ref("");
const trigger = ref<HTMLButtonElement>();
const matches = (field: FormFieldDefinition) => field.label.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase());
const options = computed(() => props.available.filter(matches));
const blockedOptions = computed(() => (props.blocked ?? []).filter(({ field }) => matches(field)));
const canAdd = (id: string): boolean => props.available.some(field => field.name === id);
const add = (name: unknown): void => {
  if (props.disabled || typeof name !== "string") return;
  if (name.startsWith("blocked:")) {
    // "Choose Category first": the dependency joins the draft.
    const item = props.blocked?.find(entry => entry.field.name === name.slice(8));
    const first = item?.mixedIds.find(canAdd);
    if (first) emit("add", first);
    open.value = false;
    return;
  }
  if (!canAdd(name)) return;
  emit("add", name);
  open.value = false;
};
const remove = async (name: string): Promise<void> => {
  emit("remove", name);
  await nextTick();
  trigger.value?.focus();
};
</script>

<template>
  <div class="yayaw-bulk-fields">
    <p v-if="!drafts.length" class="yayaw-help yayaw-bulk-empty">{{ words.empty }}</p>
    <section v-for="draft in drafts" :key="draft.field.name" class="yayaw-bulk-field" :data-bulk-field="draft.field.name" :aria-labelledby="`${groupId}-${draft.field.name}`">
      <div class="yayaw-bulk-field-head">
        <div>
          <h3 :id="`${groupId}-${draft.field.name}`" class="yayaw-bulk-section-title">{{ draft.field.label }}</h3>
          <p class="yayaw-help" :data-bulk-summary="draft.field.name">{{ draft.summary }}</p>
        </div>
        <button type="button" class="yayaw-icon-button yayaw-bulk-remove" :aria-label="words.removeField.replace('{field}', draft.field.label)" :disabled="disabled" @click="remove(draft.field.name)"><X :size="16" aria-hidden="true" /></button>
      </div>
      <fieldset class="yayaw-bulk-ops" :data-bulk-ops="draft.field.name">
        <legend class="yayaw-sr-only">{{ fillBulkWords(words.operationLabel, { field: draft.field.label }) }}</legend>
        <label v-for="op in draft.operations" :key="op" class="yayaw-bulk-op" :data-bulk-op="op" :data-checked="draft.op === op || undefined">
          <input type="radio" class="yayaw-sr-only" :name="`${groupId}-${draft.field.name}-op`" :value="op" :checked="draft.op === op" :disabled="disabled" @change="emit('operation', draft.field.name, op)" />
          {{ bulkOperationLabel(draft.shape, op, words) }}
        </label>
      </fieldset>
      <p v-if="draft.op === 'keep'" class="yayaw-help">{{ words.keepHint }}</p>
      <p v-else-if="draft.op === 'clear'" class="yayaw-help yayaw-bulk-danger">{{ words.clearHint }}</p>
      <div v-else-if="bulkOperationIsAmount(draft.op)" class="yayaw-field">
        <label class="yayaw-label" :for="`${groupId}-${draft.field.name}-amount`">{{ bulkAmountLabel(draft.op, words) }}</label>
        <input :id="`${groupId}-${draft.field.name}-amount`" class="yayaw-input yayaw-bulk-amount" inputmode="decimal" :data-bulk-amount="draft.field.name" :value="draft.amount" :disabled="disabled" :aria-invalid="draft.missing || undefined" @input="emit('amount', draft.field.name, ($event.target as HTMLInputElement).value)" />
      </div>
      <slot v-else name="field" :field="draft.field" />
      <p v-if="draft.missing" class="yayaw-help yayaw-bulk-danger" :data-bulk-missing="draft.field.name">{{ words.valueRequired }}</p>
      <div v-if="draft.mixed.length" class="yayaw-help yayaw-bulk-mixed" :data-bulk-mixed="draft.field.name">
        <p>{{ conditionWords.mixedNote.replaceAll("{fields}", draft.mixed.map(item => item.label).join(", ")) }}</p>
        <p class="yayaw-bulk-links">
          <button v-for="item in draft.mixed.filter(entry => canAdd(entry.id))" :key="item.id" type="button" class="yayaw-bulk-link" :data-bulk-choose="item.id" @click="emit('add', item.id)">{{ fillBulkWords(words.chooseFirst, { field: item.label }) }}</button>
        </p>
      </div>
    </section>
    <PopoverRoot :open="open && !disabled" @update:open="open = $event; search = ''">
      <PopoverTrigger as-child>
        <button ref="trigger" type="button" class="yayaw-button yayaw-button-outline" :disabled="disabled || !(available.length || blocked?.length)"><Plus :size="16" aria-hidden="true" />{{ words.addField }}</button>
      </PopoverTrigger>
      <PopoverContent class="yayaw-bulk-picker" align="start" :side-offset="4" :collision-padding="16" :aria-label="words.addField">
        <ListboxRoot @update:model-value="add">
          <ListboxFilter v-model="search" class="yayaw-input" :aria-label="words.searchFields" :placeholder="words.searchFields" auto-focus />
          <ListboxContent class="yayaw-bulk-picker-list" :aria-label="words.addField">
            <ListboxItem v-for="field in options" :key="field.name" :value="field.name" :data-bulk-option="field.name" class="yayaw-bulk-picker-option">{{ field.label }}</ListboxItem>
            <ListboxItem v-for="item in blockedOptions" :key="item.field.name" :value="`blocked:${item.field.name}`" :data-bulk-blocked="item.field.name" class="yayaw-bulk-picker-option yayaw-bulk-picker-blocked">
              <span>{{ item.field.label }}</span>
              <span class="yayaw-help">{{ conditionWords.mixedBlocked.replaceAll("{fields}", item.mixed.join(", ")) }}</span>
            </ListboxItem>
            <p v-if="!options.length && !blockedOptions.length" class="yayaw-help" role="status">{{ words.noFields }}</p>
          </ListboxContent>
        </ListboxRoot>
      </PopoverContent>
    </PopoverRoot>
  </div>
</template>
