<script setup lang="ts">
import { computed, ref } from "vue";
import { useTableContext } from "../../context";

const props = defineProps<{
  lanes: readonly { label: string; value: string }[];
  selected?: string;
}>();
const emit = defineEmits<{ change: [value: string] }>();
const context = useTableContext();
const query = ref("");
const searchLabel = computed(() => String(context.translations.value.kanbanSearchLanes ?? "Find a lane"));
const choices = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase(context.locale);
  return props.lanes.filter((lane) => lane.value === props.selected || lane.label.toLocaleLowerCase(context.locale).includes(needle));
});
const change = (event: Event) => {
  emit("change", (event.target as HTMLSelectElement).value);
  query.value = "";
};
</script>

<template>
  <div v-if="lanes.length" class="yayaw-card-display-option">
    <input v-model="query" type="search" :aria-label="searchLabel" :placeholder="searchLabel" />
    <label>
      {{ String(context.translations.value.kanbanMoreLanes ?? "Additional lanes") }} ({{ lanes.length - 1 }})
      <select :value="selected" @change="change">
        <option v-for="lane in choices" :key="lane.value" :value="lane.value">{{ lane.label }}</option>
      </select>
    </label>
  </div>
</template>
