<script setup lang="ts">
import { computed } from "vue";
import type { FormSession } from "../../composables/use-form-session";
import { useFormUx } from "../../composables/use-form-ux";
import "../../form-experience.css";

/** The footer: state, Create another, Cancel or Close, steps, and the main action with its shortcut. */
const props = defineProps<{
  session: FormSession;
  mode: "create" | "edit";
  disabled: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  allowCreateAnother: boolean;
}>();
const emit = defineEmits<{ submit: [] }>();
const { ux } = useFormUx();
const footer = computed(() => props.session.footer.value);
const showSteps = computed(() => props.session.steps.value.length > 1);
const explicit = computed(() => footer.value.showPrimary && !props.session.autoMode.value);
const primaryDisabled = computed(
  () =>
    props.disabled ||
    footer.value.primaryDisabled ||
    props.session.uncertain.value !== undefined
);
const statusText = computed(() => {
  const step = showSteps.value
    ? `${ux.value("formUx.stepOf", {
        current: props.session.step.value + 1,
        total: props.session.steps.value.length,
      })} · `
    : "";
  return `${step}${ux.value(footer.value.status, footer.value.statusParams)}`;
});
// An explicit Cancel is a deliberate discard; Escape, the close button and outside clicks go through the guard.
const cancel = (): void => {
  if (explicit.value) props.session.discard();
  else props.session.requestClose();
};
</script>

<template>
  <footer class="yayaw-record-footer yayaw-fx-footer" data-form-footer="">
    <output aria-live="polite" class="yayaw-fx-footer-status" :data-form-status="session.status.value">
      {{ statusText }}
    </output>
    <slot name="extra" />
    <label v-if="allowCreateAnother && mode === 'create' && session.lastStep.value" :title="ux('formUx.createAnotherHint')">
      <input
        v-model="session.createAnother.value"
        type="checkbox"
        data-create-another=""
      />
      {{ ux("formUx.createAnother") }}
    </label>
    <button
      type="button"
      class="yayaw-button yayaw-button-outline yayaw-fx-button"
      :disabled="disabled && !session.autoMode.value"
      @click="cancel"
    >
      {{ explicit ? cancelLabel ?? ux("formUx.cancel") : ux("formUx.close") }}
    </button>
    <button
      v-if="showSteps && session.step.value > 0"
      type="button"
      class="yayaw-button yayaw-button-outline yayaw-fx-button"
      @click="session.previousStep"
    >
      {{ ux("formUx.previous") }}
    </button>
    <button
      v-if="showSteps && !session.lastStep.value"
      type="button"
      class="yayaw-button yayaw-fx-button"
      data-variant="primary"
      :disabled="disabled"
      @click="session.nextStep"
    >
      {{ ux("formUx.next") }}
    </button>
    <button
      v-if="explicit && session.lastStep.value"
      type="submit"
      class="yayaw-button yayaw-fx-button"
      data-form-submit=""
      data-variant="primary"
      :data-shortcut="footer.shortcut"
      :aria-keyshortcuts="footer.shortcutAria"
      :disabled="primaryDisabled"
      @click.prevent="emit('submit')"
    >
      {{ submitLabel ?? ux(footer.primary) }}
    </button>
  </footer>
</template>
