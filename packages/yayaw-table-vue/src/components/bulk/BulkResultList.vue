<script setup lang="ts">
import { computed, useId } from "vue";
import { CircleAlert, CircleCheck } from "lucide-vue-next";
import { type BulkRowResult, fillBulkWords } from "../../bulk-operations";
import { type BulkWords, revealBulkRow } from "../../bulk-words";

/** The result of a bulk run, row by row: refused rows are named with their reason, a "Show row" link and a retry. */
const props = defineProps<{
  results: readonly BulkRowResult[];
  labels: Record<string, string>;
  words: BulkWords;
  busy?: boolean;
  retry?: boolean;
  onShowRow?: (id: string) => void;
}>();
const emit = defineEmits<{ retry: [] }>();
const titleId = `yayaw-bulk-result-${useId()}`;
const failed = computed(() => props.results.filter(result => !result.success));
const done = computed(() => props.results.length - failed.value.length);
const reason = (result: BulkRowResult): string =>
  result.error || Object.values(result.fieldErrors ?? {})[0] || props.words.rowFailed;
const show = (id: string): void => (props.onShowRow ?? revealBulkRow)(id);
</script>

<template>
  <section class="yayaw-bulk-result" data-bulk-result="" :aria-labelledby="titleId">
    <h3 :id="titleId" class="yayaw-bulk-section-title">{{ words.resultTitle }}</h3>
    <p class="yayaw-bulk-result-counts" role="status" aria-live="polite">
      <span><CircleCheck :size="16" aria-hidden="true" />{{ fillBulkWords(words.resultDone, { count: done }) }}</span>
      <span v-if="failed.length" class="yayaw-bulk-danger"><CircleAlert :size="16" aria-hidden="true" />{{ fillBulkWords(words.resultFailed, { count: failed.length }) }}</span>
    </p>
    <ul v-if="failed.length" class="yayaw-bulk-failed-list" data-bulk-failed-list="">
      <li v-for="result in failed" :key="result.id" :data-bulk-failed="result.id">
        <span><strong>{{ labels[result.id] ?? result.id }}</strong><span class="yayaw-help">{{ reason(result) }}</span></span>
        <button type="button" class="yayaw-bulk-link" @click="show(result.id)">{{ words.viewRow }}</button>
      </li>
    </ul>
    <button v-if="failed.length && retry" type="button" class="yayaw-button yayaw-button-outline" :disabled="busy" @click="emit('retry')">{{ words.retryFailed }}</button>
  </section>
</template>
