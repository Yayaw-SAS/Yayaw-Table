<script setup lang="ts">
import { useId } from "vue";
import { optionControlKey } from "../../table-contracts";
import type { SelectOption } from "../../types";

/**
 * Up to 4 options as one row of segments (`control: "segmented"`) or options
 * as cards with a detail (`control: "cards"`): native radios in a fieldset,
 * so arrow keys move the choice.
 */
const props = defineProps<{
  control: "segmented" | "cards";
  label: string;
  options: readonly SelectOption[];
  modelValue: unknown;
  description?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  describedBy?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: unknown]; blur: [] }>();
const name = useId();
const detail = (option: SelectOption): string | undefined =>
  (option as SelectOption & { description?: string }).description;
const checked = (option: SelectOption): boolean => Object.is(option.value, props.modelValue);
</script>

<template>
  <fieldset
    class="yayaw-fx-choice"
    :data-segmented-field="control === 'segmented' ? '' : undefined"
    :data-cards-field="control === 'cards' ? '' : undefined"
    :disabled="disabled"
    :aria-describedby="describedBy"
  >
    <legend class="yayaw-label">{{ label }}</legend>
    <p v-if="description" class="yayaw-fx-hint">{{ description }}</p>
    <div :class="control === 'cards' ? 'yayaw-fx-cards' : 'yayaw-fx-segmented'">
      <label
        v-for="option in options"
        :key="optionControlKey(option.value)"
        :class="control === 'cards' ? 'yayaw-fx-card' : undefined"
      >
        <input
          type="radio"
          :name="name"
          :checked="checked(option)"
          :disabled="option.disabled"
          :required="required"
          :aria-invalid="Boolean(error) || undefined"
          @change="emit('update:modelValue', option.value)"
          @blur="emit('blur')"
        />
        <span>
          {{ option.label }}
          <small v-if="control === 'cards' && detail(option)">{{ detail(option) }}</small>
        </span>
      </label>
    </div>
  </fieldset>
</template>
