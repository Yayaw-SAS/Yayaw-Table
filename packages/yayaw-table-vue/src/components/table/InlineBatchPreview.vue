<script setup lang="ts">
import { ArrowRight } from "lucide-vue-next";
import { computed, nextTick, onMounted, ref } from "vue";
import {
  INLINE_PREVIEW_ROWS,
  type InlineBatchItem,
  inlineBatchHeadline,
  type InlineTranslate,
  inlineLabel,
  summarizeInlineBatch,
} from "../../inline-edit";

const props = defineProps<{
  title: string;
  items: readonly InlineBatchItem[];
  /** How many values were pasted (more than the rows below means some are ignored). */
  valueCount?: number;
  locale?: string;
  translate?: InlineTranslate;
  busy?: boolean;
}>();
const emit = defineEmits<{ apply: []; cancel: [] }>();
const summary = computed(() => summarizeInlineBatch(props.items, props.valueCount ?? props.items.length));
const listed = computed(() => props.items.filter((item) => item.changed || item.error).slice(0, INLINE_PREVIEW_ROWS));
const hidden = computed(() => Math.max(0, summary.value.changing + summary.value.rejected - listed.value.length));
const label = (key: Parameters<typeof inlineLabel>[0], params?: Record<string, number>) =>
  inlineLabel(key, props.locale, props.translate, params);
const shown = (text: string) => (text === "" ? "—" : text);
const applyButton = ref<HTMLButtonElement>();
onMounted(async () => {
  await nextTick();
  applyButton.value?.focus();
});
</script>

<template>
  <div class="yayaw-inline-batch" data-inline-batch="">
    <div>
      <p class="yayaw-inline-batch-title">{{ title }}</p>
      <p class="yayaw-inline-batch-headline" data-inline-batch-headline="">{{ inlineBatchHeadline(summary, locale, translate) }}</p>
    </div>
    <ul v-if="listed.length" class="yayaw-inline-batch-list">
      <li v-for="item in listed" :key="item.key" :data-inline-batch-item="item.error ? 'rejected' : 'change'">
        <span class="yayaw-inline-batch-before">{{ shown(item.before) }}</span>
        <ArrowRight :size="12" aria-hidden="true" />
        <span class="yayaw-inline-batch-after">{{ shown(item.after) }}</span>
        <span v-if="item.error" class="yayaw-inline-batch-error">{{ item.error }}</span>
      </li>
    </ul>
    <p v-if="hidden" class="yayaw-inline-batch-note">{{ label("inline.batch_more", { count: hidden }) }}</p>
    <p v-if="summary.rejected" class="yayaw-inline-batch-error" role="alert">{{ label("inline.batch_rejected", { count: summary.rejected }) }}</p>
    <p v-if="summary.skipped" class="yayaw-inline-batch-note">{{ label("inline.batch_skipped", { count: summary.skipped }) }}</p>
    <div class="yayaw-inline-batch-actions">
      <button type="button" class="yayaw-button yayaw-button-outline" :disabled="busy" @click="emit('cancel')">{{ label("inline.cancel") }}</button>
      <button ref="applyButton" type="button" class="yayaw-button yayaw-button-primary" :disabled="busy || summary.changing === 0" @click="emit('apply')">{{ label("inline.apply") }}</button>
    </div>
  </div>
</template>
