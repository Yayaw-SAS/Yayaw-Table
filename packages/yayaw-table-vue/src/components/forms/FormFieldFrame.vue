<script setup lang="ts">
import { computed } from "vue";
import { useFormUx } from "../../composables/use-form-ux";

/** A field's cell in the 6-column grid: width, required marker, rule hint, prefill note and Revert. */
const props = defineProps<{
  name: string;
  label: string;
  span: number;
  marker?: "optional" | "required";
  changed?: boolean;
  hint?: string;
  hintId: string;
  note?: string;
}>();
const emit = defineEmits<{ revert: [] }>();
const { ux } = useFormUx();
const fieldStyle = computed(() =>
  props.marker === "optional"
    ? { "--fx-optional-label": JSON.stringify(ux.value("formUx.optional")) }
    : undefined
);
</script>

<template>
  <div class="yayaw-fx-cell" :data-fx-field="name" :style="{ '--fx-span': span }">
    <div
      class="yayaw-fx-field"
      :data-changed="changed ? '' : undefined"
      :data-required-marker="marker"
      :style="fieldStyle"
    >
      <slot />
      <div v-if="hint || note || changed" class="yayaw-fx-field-meta">
        <p v-if="hint" :id="hintId" class="yayaw-fx-hint">{{ hint }}</p>
        <span v-if="note">{{ note }}</span>
        <template v-if="changed">
          <span>{{ ux("formUx.changed") }}</span>
          <button
            type="button"
            class="yayaw-fx-revert"
            :aria-label="ux('formUx.revertField', { label })"
            @click="emit('revert')"
          >
            {{ ux("formUx.revert") }}
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
