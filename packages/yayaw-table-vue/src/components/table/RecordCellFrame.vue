<script setup lang="ts">
import type { RecordCell } from "../../record-cell";
import InitialsAvatar from "../controls/InitialsAvatar.vue";
import "../../record-cell.css";

defineProps<{ record?: RecordCell }>();
</script>

<template>
  <span v-if="record" class="yayaw-record-cell" data-record-cell>
    <InitialsAvatar
      v-if="record.avatar"
      decorative
      :name="record.avatar.name"
      :source="record.avatar.source"
      :shape="record.avatar.shape"
    />
    <span class="yayaw-record-cell-text">
      <span class="yayaw-record-cell-title"><slot /></span>
      <span v-if="record.subtitle" class="yayaw-record-cell-subtitle" :data-tone="record.subtitleTone">
        {{ record.subtitle }}
      </span>
    </span>
  </span>
  <slot v-else />
</template>
