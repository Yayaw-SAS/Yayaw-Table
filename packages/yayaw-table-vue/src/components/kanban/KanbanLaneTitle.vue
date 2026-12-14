<script setup lang="ts">
import "../../tag-colors.css";
import "../../kanban-colors.css";

/** A lane's title: a pill in its color, or plain text for a neutral lane. */
defineProps<{ color?: string; label: string }>();
</script>

<template>
  <strong v-if="!color">{{ label }}</strong>
  <strong v-else class="yayaw-kanban-lane-heading">
    <span
      class="yayaw-tag yayaw-tag-tinted yayaw-kanban-lane-title"
      data-colored="true"
      :style="{ '--yayaw-tag-color': color }"
    >
      <span aria-hidden="true" class="yayaw-tag-swatch" />
      <span>{{ label }}</span>
    </span>
  </strong>
</template>
