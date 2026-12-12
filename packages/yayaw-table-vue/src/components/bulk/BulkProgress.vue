<script setup lang="ts">
import { computed } from "vue";
import { fillBulkWords } from "../../bulk-operations";
import type { BulkWords } from "../../bulk-words";

const props = defineProps<{ done: number; total: number; words: BulkWords }>();
const text = computed(() => fillBulkWords(props.words.progress, { done: props.done, total: props.total }));
</script>

<template>
  <div class="yayaw-bulk-progress" data-bulk-progress="">
    <div class="yayaw-bulk-progress-track" role="progressbar" :aria-label="text" :aria-valuemin="0" :aria-valuemax="total" :aria-valuenow="done">
      <div class="yayaw-bulk-progress-bar" :style="{ width: `${total ? (done / total) * 100 : 0}%` }" />
    </div>
    <p class="yayaw-help" aria-live="polite">{{ text }}</p>
  </div>
</template>
