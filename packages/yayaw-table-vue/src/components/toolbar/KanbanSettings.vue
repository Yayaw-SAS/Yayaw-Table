<script setup lang="ts">
import { viewLimitOptions } from "../../table-contracts";
import { useKanbanSettings } from "../../composables/use-kanban-settings";
import ViewSettingsPanel from "../controls/ViewSettingsPanel.vue";
import KanbanLaneSettings from "./KanbanLaneSettings.vue";
const {
  context,
  laneSettings,
  lanes,
  lanesResettable,
  setLanes,
  translate,
  columnOptions,
  titleColumn,
  propertyIds,
  showLabels,
  groupBy,
  laneColors,
  laneColorOf,
} = useKanbanSettings();
const limitFields = [
  { id: "maxVisibleLanes", label: translate("kanbanMaxVisibleLanes", "Visible lanes"), choices: [0, 4, 6, 8, 12, 16] },
  { id: "cardsPerLane", label: translate("kanbanCardsPerLane", "Cards per lane"), choices: [0, 10, 20, 50] },
  { id: "maxProperties", label: translate("kanbanMaxProperties", "Fields per card"), choices: [0, 3, 5, 8] },
] as const;
const displayLimitFields = () => limitFields.map(({ id, label, choices }) => {
  const count = context.state.kanban.value[id] ?? context.config.table.kanban?.[id] ?? 0;
  return {
    id,
    label,
    value: String(count),
    options: viewLimitOptions(choices, count, translate("kanbanAll", "All")),
    onChange: (value: string) => {
      context.state.kanban.value = { ...context.state.kanban.value, [id]: Number(value) };
    },
  };
});
</script>
<template>
  <ViewSettingsPanel
    :fields="[
      {
        id: 'title',
        label: translate('cardTitle', 'Title'),
        value: titleColumn,
        options: columnOptions.filter((option) => option.value !== groupBy),
        onChange: (value) => (titleColumn = value),
      },
      ...displayLimitFields(),
    ]"
    :properties="{
      label: translate('properties', 'Properties'),
      options: columnOptions.filter(
        (option) => ![groupBy, titleColumn].includes(option.value),
      ),
      value: propertyIds,
      onChange: (value) => (propertyIds = value),
      showLabels,
      showLabelsLabel: translate('cardShowLabels', 'Show labels'),
      onShowLabelsChange: (value) => (showLabels = value),
    }"
  >
    <KanbanLaneSettings
      :lanes="lanes"
      :settings="laneSettings"
      :resettable="lanesResettable"
      :translate="translate"
      :lane-colors="laneColors"
      :color-of="laneColorOf"
      :locale="context.locale"
      @change="setLanes"
      @update:lane-colors="laneColors = $event"
    />
  </ViewSettingsPanel>
</template>
