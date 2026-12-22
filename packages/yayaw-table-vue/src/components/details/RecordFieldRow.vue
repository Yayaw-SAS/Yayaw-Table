<script setup lang="ts">
import { Pencil } from "lucide-vue-next";
import { computed } from "vue";
import type { RecordEditSource } from "../../composables/record-field-form";
import { detailDisplay, detailEmptyAction, detailValue, type DetailField, type DetailLabels, type DetailRecord, type RecordDetailsConfig } from "../../record-details";
import DetailValue from "./DetailValue.vue";
import RecordFieldEditor from "./RecordFieldEditor.vue";

/** One value of a record: read, or edited in place (a pencil opens the field's own control). The slot renders it for the host; rendering nothing keeps the standard value. */
const props = defineProps<{
  field: DetailField;
  row: DetailRecord;
  config: RecordDetailsConfig;
  labels: DetailLabels;
  locale: string;
  source?: RecordEditSource;
  editable: boolean;
  editing: boolean;
  /** Another value is being edited, or the record is busy. */
  busy: boolean;
}>();
defineEmits<{ edit: []; done: [] }>();
const value = computed(() => detailValue(props.row, props.field));
const empty = computed(() => detailDisplay(props.field, value.value, props.row, props.locale, props.labels).kind === "empty");
const emptyAction = computed(() => detailEmptyAction(props.config, props.field, value.value));
</script>

<template>
  <div class="yayaw-detail-field" :data-editable="editable ? '' : undefined" :data-editing="editable && editing ? '' : undefined" :data-label-hidden="field.hideLabel ? '' : undefined">
    <dt :id="`yayaw-detail-label-${field.id}`">{{ field.label }}</dt>
    <dd>
      <RecordFieldEditor v-if="editable && editing" :field="field" :row="row" :labels="labels" :source="source" @done="$emit('done')" />
      <template v-else-if="editable">
        <span class="yayaw-detail-value"><span v-if="empty" class="yayaw-detail-add">{{ labels.addValue }}</span><slot v-else :value="value"><DetailValue :field="field" :value="value" :row="row" :locale="locale" :labels="labels" /></slot></span>
        <button type="button" class="yayaw-detail-edit-trigger" :data-edit-field="field.id" :aria-label="labels.editField.replaceAll('{field}', field.label)" :aria-describedby="`yayaw-detail-label-${field.id}`" :disabled="busy" @click="$emit('edit')"><Pencil :size="14" aria-hidden="true" /></button>
      </template>
      <slot v-else :value="value">
        <button v-if="emptyAction" type="button" class="yayaw-detail-empty-action" :aria-label="`${emptyAction.label} : ${field.label}`" @click="emptyAction.onClick({ field, row })">{{ emptyAction.label }}</button>
        <DetailValue v-else :field="field" :value="value" :row="row" :locale="locale" :labels="labels" />
      </slot>
    </dd>
  </div>
</template>
