<script setup lang="ts">
import { dateShortcuts } from "../../form-experience";
import { todayDay } from "../../field-kit";
import { useFormUx } from "../../composables/use-form-ux";

/** Today, +7 days, end of month: one click under a date field. */
const props = defineProps<{ withTime?: boolean; disabled?: boolean }>();
const emit = defineEmits<{ pick: [value: string] }>();
const { ux } = useFormUx();
const pick = (day: string): void =>
  emit("pick", props.withTime ? new Date(`${day}T00:00:00`).toISOString() : day);
</script>

<template>
  <div class="yayaw-fx-shortcuts" data-date-shortcuts="">
    <button
      v-for="shortcut in dateShortcuts(todayDay())"
      :key="shortcut.id"
      type="button"
      :disabled="disabled"
      @click="pick(shortcut.day)"
    >
      {{ ux(shortcut.label) }}
    </button>
  </div>
</template>
