<script setup lang="ts">
import { X } from "lucide-vue-next";
import { computed, ref } from "vue";
import { resolveTableNotice, type TableNoticeConfig } from "../../table-notice";
import "../../table-notice.css";

/** `table.notice`: one line above the records, with its action and dismissal. */
const props = defineProps<{ config?: TableNoticeConfig }>();
const dismissedId = ref<string>();
const notice = computed(() => resolveTableNotice(props.config, dismissedId.value));
function dismiss() {
  dismissedId.value = notice.value?.id;
  props.config?.onDismiss?.();
}
</script>

<template>
  <output v-if="notice" class="yayaw-notice" data-table-notice="">
    <span class="yayaw-notice-text">{{ notice.text }}</span>
    <span class="yayaw-notice-actions">
      <button v-if="notice.action" type="button" class="yayaw-notice-action" @click="notice.action.onClick()">
        {{ notice.action.label }}
      </button>
      <button v-if="notice.dismissible" type="button" class="yayaw-notice-dismiss" :aria-label="notice.dismissLabel" @click="dismiss">
        <X :size="16" aria-hidden="true" />
      </button>
    </span>
  </output>
</template>
