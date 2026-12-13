<script setup lang="ts">
import { ref, watch } from "vue";
import type { FieldEditorSpec } from "../field-kit";

/**
 * A number, time or duration typed as people write it in their language
 * ("12 500,5", "1 h 30"), read with the column's format. The prefix and
 * suffix (currency, unit, %) sit inside the field; the text is reformatted
 * when the field loses focus. The React `FormattedInput`.
 */
const props = defineProps<{
  spec: FieldEditorSpec;
  value: unknown;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  placeholder?: string;
  inputClass?: string;
  /** Accessible name of the input when no `<label for>` names it. */
  label?: string;
}>();
const emit = defineEmits<{
  /** A valid value (a number, a time, `null`). */
  change: [value: unknown];
  /** Text that does not read as a value yet, with its translated message. */
  invalidText: [text: string, message: string];
  blur: [event: FocusEvent];
  keydown: [event: KeyboardEvent];
}>();
const input = ref<HTMLInputElement | null>(null);
const text = ref(props.spec.toText(props.value));
let editing = false;
let lastEmitted: unknown = props.value;
watch(
  () => [props.value, props.spec] as const,
  ([value]) => {
    if (!(editing || Object.is(value, lastEmitted))) {
      lastEmitted = value;
      text.value = props.spec.toText(value);
    }
  }
);
const onFocus = (): void => {
  editing = true;
};
const onInput = (event: Event): void => {
  editing = true;
  const next = (event.target as HTMLInputElement).value;
  text.value = next;
  const result = props.spec.parse(next);
  if (result.ok) {
    lastEmitted = result.value;
    emit("change", result.value);
  } else {
    emit("invalidText", next, result.message);
  }
};
const onBlur = (event: FocusEvent): void => {
  editing = false;
  const result = props.spec.parse(text.value);
  if (result.ok) {
    text.value = props.spec.toText(result.value);
  }
  emit("blur", event);
};
defineExpose({ focus: () => input.value?.focus(), input });
</script>

<template>
  <span class="yayaw-formatted-input" data-slot="formatted-input">
    <span v-if="spec.prefix" class="yayaw-formatted-input-prefix" aria-hidden="true">{{ spec.prefix }}</span>
    <input
      :id="id"
      ref="input"
      class="yayaw-input"
      :class="[inputClass, { 'yayaw-formatted-input-number': spec.kind === 'number' }]"
      type="text"
      autocomplete="off"
      :inputmode="spec.inputMode"
      :data-field-kind="spec.kind"
      :data-has-prefix="spec.prefix ? '' : undefined"
      :data-has-suffix="spec.suffix ? '' : undefined"
      :name="name"
      :value="text"
      :placeholder="placeholder ?? spec.placeholder"
      :disabled="disabled"
      :required="required"
      :aria-invalid="invalid ? true : undefined"
      :aria-describedby="describedBy"
      :aria-label="label"
      :aria-required="required ? true : undefined"
      @focus="onFocus"
      @input="onInput"
      @blur="onBlur"
      @keydown="emit('keydown', $event)"
    />
    <span v-if="spec.suffix" class="yayaw-formatted-input-suffix" aria-hidden="true">{{ spec.suffix }}</span>
  </span>
</template>
