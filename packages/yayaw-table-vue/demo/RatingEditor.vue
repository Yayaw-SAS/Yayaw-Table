<script setup lang="ts">
/** A custom type edited in the cell's panel with the column's own editor. */
defineProps<{ modelValue?: unknown; label: string }>();
const emit = defineEmits<{
  "update:modelValue": [value: number];
  commit: [value: number];
  cancel: [];
}>();
const ratings = [1, 2, 3, 4, 5];
const choose = (rating: number): void => {
  emit("update:modelValue", rating);
  emit("commit", rating);
};
</script>

<template>
  <fieldset class="demo-rating">
    <legend class="demo-rating-legend">{{ label }}</legend>
    <button
      v-for="rating in ratings"
      :key="rating"
      type="button"
      class="yayaw-button yayaw-button-outline"
      :aria-pressed="modelValue === rating"
      @click="choose(rating)"
    >{{ "★".repeat(rating) }}</button>
  </fieldset>
</template>

<style scoped>
.demo-rating { display: flex; gap: 4px; margin: 0; padding: 0; border: 0; }
.demo-rating-legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.demo-rating [aria-pressed="true"] { background: var(--yayaw-primary); color: var(--yayaw-primary-foreground); }
</style>
