<script setup lang="ts">
import { ImageOff } from "lucide-vue-next";
import { ref } from "vue";
import { safeFileUrl } from "../../field-types/registry";
import { useFieldTypeLabel } from "./use-field-type";

/** An image preview that says so when the image does not load. The React `ImagePreview`. */
defineProps<{ url: string; alt: string; size?: number }>();
const t = useFieldTypeLabel();
const failed = ref<string>();
</script>

<template>
  <span
    v-if="failed === url || !safeFileUrl(url)"
    class="yayaw-image-preview yayaw-image-fallback"
    data-image-fallback=""
    role="img"
    :aria-label="`${alt} – ${t('types.previewUnavailable')}`"
    :style="{ width: `${size ?? 48}px`, height: `${size ?? 48}px` }"
  >
    <ImageOff :size="16" aria-hidden="true" />
  </span>
  <img
    v-else
    class="yayaw-image-preview"
    data-image-preview=""
    :src="url"
    :alt="alt"
    :width="size ?? 48"
    :height="size ?? 48"
    @error="failed = url"
  />
</template>
