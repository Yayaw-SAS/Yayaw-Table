<script setup lang="ts">
import { ArrowDown, ArrowUp } from "lucide-vue-next";
import { useId } from "vue";
import {
  type KanbanLaneSettings,
  moveKanbanLane,
  setKanbanLaneColor,
  setKanbanLaneHidden,
} from "../../kanban-lanes";
import { tagLabels } from "../../tag-catalog";
import { isTagColorName, TAG_COLOR_NAMES, type TagColorName } from "../../tag-colors";
import "../../kanban-colors.css";
import "../../tag-colors.css";
import TableCheckbox from "../controls/TableCheckbox.vue";

/**
 * Lane order and visibility of the grouping column: a checkbox shows or
 * hides each lane, and move buttons reorder them. At an end, a move stays
 * focusable but inactive, as the view order's moves do.
 */
const props = defineProps<{
  /** Every lane, in the current order, hidden ones included. */
  lanes: { value: string; label: string }[];
  settings: KanbanLaneSettings;
  /** The view changes the lanes: Reset lanes restores the default ones. */
  resettable: boolean;
  translate: (key: string, fallback: string) => string;
  /** Lanes tinted by their values (`kanban.laneColors`); omitted hides the color settings. */
  laneColors?: boolean;
  /** A lane's color as the board draws it, for its swatch. */
  colorOf?: (lane: string) => string | undefined;
  locale?: string;
}>();
const emit = defineEmits<{
  change: [settings: KanbanLaneSettings | undefined];
  "update:laneColors": [enabled: boolean];
}>();
const COLOR_LABEL_KEYS: Record<TagColorName, keyof ReturnType<typeof tagLabels>> = {
  gray: "colorGray",
  brown: "colorBrown",
  orange: "colorOrange",
  yellow: "colorYellow",
  green: "colorGreen",
  blue: "colorBlue",
  purple: "colorPurple",
  pink: "colorPink",
  red: "colorRed",
};
const colorName = (name: TagColorName): string =>
  tagLabels(props.locale)[COLOR_LABEL_KEYS[name]] as string;
const choose = (value: string, color: string): void => {
  emit(
    "change",
    setKanbanLaneColor(props.settings, value, isTagColorName(color) ? color : undefined)
  );
};
const id = useId();
const text = (key: string, fallback: string, lane: string): string =>
  props.translate(key, fallback).replaceAll("{lane}", lane);
const hidden = (value: string): boolean =>
  (props.settings.hidden ?? []).includes(value);
const move = (value: string, offset: number): void => {
  emit(
    "change",
    moveKanbanLane(
      props.settings,
      props.lanes.map((lane) => lane.value),
      value,
      offset
    )
  );
};
const show = (value: string, checked: boolean): void => {
  emit("change", setKanbanLaneHidden(props.settings, value, !checked));
};
</script>

<template>
  <fieldset v-if="lanes.length" class="yayaw-kanban-lane-settings" data-kanban-lane-settings="">
    <legend>{{ translate("kanbanLanes", "Lanes") }}</legend>
    <div v-if="laneColors !== undefined" class="yayaw-settings-choice yayaw-kanban-lane-colors-toggle">
      <TableCheckbox
        :id="`${id}-lane-colors`"
        :label="translate('kanbanLaneColors', 'Color lanes')"
        :model-value="laneColors"
        @update:model-value="emit('update:laneColors', $event === true)"
      />
      <label :for="`${id}-lane-colors`">{{ translate("kanbanLaneColors", "Color lanes") }}</label>
    </div>
    <ul>
      <li
        v-for="(lane, index) in lanes"
        :key="lane.value"
        class="yayaw-settings-choice"
        :data-kanban-lane-setting="lane.value"
      >
        <TableCheckbox
          :id="`${id}-lane-${index}`"
          :label="text('kanbanShowLane', 'Show {lane}', lane.label)"
          :model-value="!hidden(lane.value)"
          @update:model-value="show(lane.value, $event)"
        />
        <span
          v-if="laneColors"
          aria-hidden="true"
          class="yayaw-tag-swatch"
          :style="{ '--yayaw-tag-color': colorOf?.(lane.value) ?? 'var(--yayaw-muted-foreground)' }"
        />
        <label :for="`${id}-lane-${index}`">{{ lane.label }}</label>
        <span v-if="laneColors" class="yayaw-kanban-lane-color">
          <select
            :aria-label="text('kanbanLaneColor', 'Color of {lane}', lane.label)"
            :value="settings.colors?.[lane.value] ?? ''"
            @change="choose(lane.value, ($event.target as HTMLSelectElement).value)"
          >
            <option value="">{{ translate("kanbanLaneColorAutomatic", "Automatic") }}</option>
            <option v-for="name in TAG_COLOR_NAMES" :key="name" :value="name">{{ colorName(name) }}</option>
          </select>
        </span>
        <button
          type="button"
          class="yayaw-icon-button"
          :aria-label="text('kanbanMoveLaneUp', 'Move {lane} up', lane.label)"
          :aria-disabled="index === 0 || undefined"
          @click="index > 0 && move(lane.value, -1)"
        >
          <ArrowUp :size="14" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="yayaw-icon-button"
          :aria-label="text('kanbanMoveLaneDown', 'Move {lane} down', lane.label)"
          :aria-disabled="index === lanes.length - 1 || undefined"
          @click="index < lanes.length - 1 && move(lane.value, 1)"
        >
          <ArrowDown :size="14" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <button
      type="button"
      class="yayaw-button yayaw-button-ghost"
      :disabled="!resettable"
      @click="emit('change', undefined)"
    >
      {{ translate("kanbanResetLanes", "Reset lanes") }}
    </button>
  </fieldset>
</template>
