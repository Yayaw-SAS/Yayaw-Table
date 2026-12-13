<script setup lang="ts">
import { computed } from "vue";
import { richOptionParts } from "../../field-types/collections";
import { safeFileUrl } from "../../field-types/registry";
import { optionIconStyle } from "../../option-icon";
import { tagColorValue } from "../../tag-colors";
import { useFieldTypeLabel } from "./use-field-type";

/**
 * An option with its flag, avatar, color dot, monochrome icon and detail
 * line, the primary one marked. The React `RichOptionLabel`.
 */
const props = defineProps<{ option: unknown; value: unknown; primary?: boolean }>();
const t = useFieldTypeLabel();
const parts = computed(() => richOptionParts(props.option, props.value));
const color = computed(() => tagColorValue(parts.value.color));
</script>

<template>
  <span class="yayaw-rich-option" data-rich-option="">
    <span v-if="parts.flag" aria-hidden="true" class="yayaw-rich-option-flag">{{ parts.flag }}</span>
    <img v-if="parts.avatar && safeFileUrl(parts.avatar)" class="yayaw-rich-option-avatar" :src="parts.avatar" alt="" width="20" height="20" />
    <span v-if="color && !parts.iconUrl" aria-hidden="true" class="yayaw-rich-option-dot" :style="{ background: color }" />
    <span
      v-if="parts.iconUrl"
      aria-hidden="true"
      class="yayaw-rich-option-icon"
      :style="{ ...optionIconStyle(parts.iconUrl), color }"
    />
    <span class="yayaw-rich-option-text">
      <span class="yayaw-rich-option-label">{{ parts.label }}</span>
      <span v-if="parts.description" class="yayaw-rich-option-description">{{ parts.description }}</span>
    </span>
    <span v-if="primary" class="yayaw-rich-option-primary" data-primary-badge="">{{ t("types.primary") }}</span>
  </span>
</template>
