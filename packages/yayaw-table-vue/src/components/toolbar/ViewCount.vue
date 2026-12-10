<script setup lang="ts">
import { ref, watch } from "vue";
import type { TableView } from "../../types";
import { loadViewTabCount } from "../../view-tabs";

const props = defineProps<{ count?: TableView["count"] }>();
const value = ref<number>();
watch(() => props.count, async (count, _, onCleanup) => {
  value.value = typeof count === "number" ? count : undefined;
  if (typeof count !== "function") return;

  let active = true;
  onCleanup(() => { active = false; });
  const result = await loadViewTabCount(count);
  if (active) value.value = result;
}, { immediate: true });
</script>

<template>
  <span v-if="Number.isFinite(value)" class="yayaw-view-count" data-view-count>{{ value }}</span>
</template>
