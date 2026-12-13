<script setup lang="ts">
import { useFormUx } from "../../composables/use-form-ux";

/** Anchors (from three sections) or tabs, each with its error count. */
defineProps<{
  mode: "anchors" | "tabs";
  sections: { id: string; domId: string; title?: string }[];
  errors: Record<string, number>;
  active?: string;
}>();
const emit = defineEmits<{ select: [id: string] }>();
const { ux } = useFormUx();
</script>

<template>
  <div v-if="mode === 'tabs'" class="yayaw-fx-nav" role="tablist" :aria-label="ux('formUx.sections')">
    <button
      v-for="section in sections"
      :key="section.id"
      type="button"
      role="tab"
      :aria-selected="active === section.id"
      :aria-controls="section.domId"
      @click="emit('select', section.id)"
    >
      {{ section.title ?? ux("formUx.other") }}
      <template v-if="errors[section.id]">
        <span aria-hidden="true" class="yayaw-fx-badge">{{ errors[section.id] }}</span>
        <span class="yayaw-sr-only">{{ ux("formUx.sectionErrors", { count: errors[section.id] }) }}</span>
      </template>
    </button>
  </div>
  <nav v-else class="yayaw-fx-nav" :aria-label="ux('formUx.sections')">
    <a
      v-for="section in sections"
      :key="section.id"
      :href="`#${section.domId}`"
      :aria-current="active === section.id ? 'true' : undefined"
      @click.prevent="emit('select', section.id)"
    >
      {{ section.title ?? ux("formUx.other") }}
      <template v-if="errors[section.id]">
        <span aria-hidden="true" class="yayaw-fx-badge">{{ errors[section.id] }}</span>
        <span class="yayaw-sr-only">{{ ux("formUx.sectionErrors", { count: errors[section.id] }) }}</span>
      </template>
    </a>
  </nav>
</template>
