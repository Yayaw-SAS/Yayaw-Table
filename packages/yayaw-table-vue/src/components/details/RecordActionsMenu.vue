<script setup lang="ts">
import { Ellipsis, Pencil, Trash2 } from "lucide-vue-next";
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from "reka-ui";
import { type Component, ref } from "vue";
import { useLayerTarget } from "../../composables/use-layer";
import type { DetailHeaderAction, DetailLabels } from "../../record-details";

/** The ⋯ menu of a record: "Edit all" (with its shortcut), the host's actions, then "Delete…". */
defineProps<{
  labels: DetailLabels;
  actions?: readonly DetailHeaderAction[];
  busy: boolean;
  /** A host action is running. */
  pending: boolean;
  canEdit: boolean;
  canDelete: boolean;
}>();
defineEmits<{ edit: []; remove: []; run: [action: DetailHeaderAction] }>();
const layerTarget = useLayerTarget();
const trigger = ref<HTMLButtonElement>();
defineExpose({ trigger });
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
</script>

<template>
  <DropdownMenuRoot :modal="false">
    <DropdownMenuTrigger as-child>
      <button ref="trigger" type="button" class="yayaw-icon-button" :aria-label="labels.headerActions" :data-record-edit="canEdit ? '' : undefined" :disabled="busy">
        <Ellipsis :size="16" aria-hidden="true" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal :to="layerTarget">
      <DropdownMenuContent class="yayaw-column-menu" align="end" :side-offset="4">
        <DropdownMenuItem v-if="canEdit" class="yayaw-column-menu-item yayaw-detail-menu-item" data-record-edit-all="" @select="$emit('edit')">
          <Pencil :size="15" aria-hidden="true" />{{ labels.editAll }}<kbd class="yayaw-detail-kbd">{{ isMac ? "⌘E" : "Ctrl+E" }}</kbd>
        </DropdownMenuItem>
        <DropdownMenuItem v-for="action in actions" :key="action.id" class="yayaw-column-menu-item"
          :disabled="pending" :class="{ 'yayaw-detail-action-danger': action.variant === 'destructive' }" @select="$emit('run', action)">
          <component v-if="action.icon" :is="action.icon as Component" :size="16" aria-hidden="true" />
          {{ action.label }}
        </DropdownMenuItem>
        <DropdownMenuItem v-if="canDelete" class="yayaw-column-menu-item yayaw-detail-action-danger" data-record-delete="" @select="$emit('remove')">
          <Trash2 :size="15" aria-hidden="true" />{{ labels.deleteMenu }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
