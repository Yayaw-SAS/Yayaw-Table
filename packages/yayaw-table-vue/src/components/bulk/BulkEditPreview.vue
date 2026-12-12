<script setup lang="ts">
import { computed, useId } from "vue";
import { ArrowRight } from "lucide-vue-next";
import { type BulkConfirmReason, type BulkEditPlan, fillBulkWords } from "../../bulk-operations";
import type { BulkWords } from "../../bulk-words";

/** The preview of a bulk edit, row by row (before → after), with the strong confirmation when needed. */
const props = defineProps<{
  plan: BulkEditPlan;
  reasons: BulkConfirmReason[];
  confirmed: boolean;
  format: (field: string, value: unknown) => string;
  words: BulkWords;
}>();
const emit = defineEmits<{ "update:confirmed": [value: boolean] }>();
const confirmId = useId();
const visible = computed(() => props.plan.rows.filter(row => row.status !== "same"));
const count = computed(() =>
  [
    fillBulkWords(props.words.previewCount, { changed: props.plan.changed, total: props.plan.total }),
    props.plan.unchanged ? fillBulkWords(props.words.previewUnchangedCount, { count: props.plan.unchanged }) : "",
    props.plan.blocked ? fillBulkWords(props.words.previewBlockedCount, { count: props.plan.blocked }) : "",
  ].filter(Boolean).join(" · ")
);
</script>

<template>
  <section class="yayaw-bulk-preview" data-bulk-preview="" aria-labelledby="bulk-preview-title">
    <div>
      <h3 id="bulk-preview-title" class="yayaw-bulk-section-title">{{ words.previewTitle }}</h3>
      <p class="yayaw-help" aria-live="polite" data-bulk-preview-count="">{{ count }}</p>
    </div>
    <p v-if="plan.changed === 0" role="status">{{ words.nothingChanges }}</p>
    <div v-if="visible.length" class="yayaw-bulk-preview-table">
      <table>
        <thead>
          <tr><th scope="col">{{ words.previewRow }}</th><th scope="col">{{ words.previewChange }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in visible" :key="row.id" :data-bulk-preview-row="row.id" :data-status="row.status">
            <th scope="row">{{ row.label }}</th>
            <td>
              <span v-if="row.status === 'blocked'" class="yayaw-bulk-danger">{{ row.reason }}</span>
              <ul v-else>
                <li v-for="change in row.changes" :key="change.field">
                  <span class="yayaw-help">{{ change.label }} :</span>
                  <span class="yayaw-sr-only">{{ words.previewBefore }}</span>
                  <s>{{ format(change.field, change.before) }}</s>
                  <ArrowRight :size="14" aria-hidden="true" />
                  <span class="yayaw-sr-only">{{ words.previewAfter }}</span>
                  <strong>{{ format(change.field, change.after) }}</strong>
                </li>
              </ul>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="reasons.length && plan.changed" class="yayaw-bulk-confirm" data-bulk-confirm="">
      <p class="yayaw-bulk-danger"><strong>{{ words.confirmTitle }}</strong></p>
      <ul>
        <li v-if="reasons.includes('clear')">{{ fillBulkWords(words.confirmClear, { fields: plan.clears.join(", ") }) }}</li>
        <li v-if="reasons.includes('many')">{{ fillBulkWords(words.confirmMany, { count: plan.changed }) }}</li>
        <li v-if="reasons.includes('irreversible')">{{ words.confirmIrreversible }}</li>
      </ul>
      <label :for="confirmId" class="yayaw-bulk-confirm-check">
        <input :id="confirmId" type="checkbox" :checked="confirmed" @change="emit('update:confirmed', ($event.target as HTMLInputElement).checked)" />
        {{ fillBulkWords(words.confirmCheck, { count: plan.changed }) }}
      </label>
    </div>
  </section>
</template>
