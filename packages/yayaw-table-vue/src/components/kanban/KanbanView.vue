<script setup lang="ts">
import KanbanLanePicker from "./KanbanLanePicker.vue";
import KanbanLaneTitle from "./KanbanLaneTitle.vue";
import { kanbanLaneAttributes } from "../../kanban-colors";
import ServerKanbanView from "./ServerKanbanView.vue";
import { canMoveKanbanRows, isKanbanDragControl, kanbanKeyboardDirection, kanbanMovePatch } from "../../kanban-move";
import { GripVertical } from "lucide-vue-next";
import TableEmptyState from "../table/TableEmptyState.vue";
import { computed, ref, watch } from "vue";
import { useKanbanSettings } from "../../composables/use-kanban-settings";
import { useKanbanMoveHistory } from "../../composables/use-kanban-move-history";
import { displayCellValue, imageSource } from "../../core";
import type { ColumnDefinition, TableRecord } from "../../types";
import { useCardRows } from "../../composables/use-card-rows";
import TableCheckbox from "../controls/TableCheckbox.vue";
import CellRenderer from "../table/CellRenderer.vue";
import { isBlankCardValue } from "../../value-format";
import { emptyGroupLabel, fieldText, groupValueKey } from "../../table-contracts";
import RowActions from "../table/RowActions.vue";
import InitialsAvatar from "../controls/InitialsAvatar.vue";
import { resolveAvatarConfig } from "../../initials-avatar";
import {
  arrangeKanbanLanes,
  kanbanLaneSettings,
  limitKanbanLanes,
  mergeKanbanLanes,
} from "../../kanban-lanes";

const { context, translate, titleColumn, propertyIds, showLabels, groupBy, laneColorOf } = useKanbanSettings();
const dragged = ref<TableRecord>();
const pending = ref<string>();
const rows = useCardRows();
// Lane titles read the grouped value as the table shows it; `value` stays raw.
const laneLabel = (raw: unknown, fallback: string): string =>
  (fallback && fieldText(raw, column(groupBy.value), context.locale)) ||
  fallback ||
  emptyGroupLabel(context.locale);
const rawGroups = computed(() => {
  const configured = groupBy.value === context.config.table.kanban?.groupBy ? context.config.table.kanban?.groups ?? [] : [];
  const values = new Map<string, unknown>();
  for (const row of rows.value) {
    const raw = value(row, groupBy.value);
    const key = groupValueKey(raw);
    if (!values.has(key)) {
      values.set(key, raw);
    }
  }
  const groups = configured.map((group) => ({
    value: group.value,
    label: group.label ?? laneLabel(group.value, group.value),
  }));
  for (const [key, raw] of values) {
    if (!groups.some((group) => group.value === key)) {
      groups.push({ value: key, label: laneLabel(raw, key) });
    }
  }
  return groups;
});
// A view's lanes replace the default's column by column; hidden lanes hide their cards.
const lanes = computed(() =>
  arrangeKanbanLanes(
    rawGroups.value,
    kanbanLaneSettings(
      mergeKanbanLanes(
        context.config.table.kanban?.lanes,
        context.state.kanban.value.lanes
      ),
      groupBy.value
    )
  )
);
const limits = computed(() => ({...context.config.table.kanban, ...context.state.kanban.value}));
const selectedLane = ref<string>();
const laneWindow = computed(() => limitKanbanLanes(lanes.value.visible, limits.value.maxVisibleLanes, selectedLane.value));
const groups = computed(() => laneWindow.value.visible);
const laneCardLimits = ref(new Map<string, number>());
watch([groupBy, () => limits.value.maxVisibleLanes, () => limits.value.cardsPerLane], () => {
  laneCardLimits.value.clear();
  selectedLane.value = undefined;
});
const cardLimit = (group: string) => limits.value.cardsPerLane ? (laneCardLimits.value.get(group) ?? limits.value.cardsPerLane) : undefined;
const showMoreCards = (group: string) => {
  laneCardLimits.value.set(group, (cardLimit(group) ?? 0) + (limits.value.cardsPerLane ?? 0));
};
const avatarConfig = computed(() =>
  resolveAvatarConfig(
    context.state.kanban.value.avatar ?? context.config.table.kanban?.avatar
  )
);
/** The avatar's name as the table shows it, like the title. */
const avatarName = (row: TableRecord): string => {
  const id = avatarConfig.value?.nameColumn ?? titleColumn.value;
  return fieldText(value(row, id), column(id), context.locale, row);
};
const avatarSource = (row: TableRecord): string | undefined =>
  avatarConfig.value?.imageColumn
    ? imageSource(value(row, avatarConfig.value.imageColumn))
    : undefined;
/** The card's title as read aloud: option labels, number and date formats. */
const titleText = (row: TableRecord): string =>
  fieldText(value(row, titleColumn.value), column(titleColumn.value), context.locale, row);
const rowsByGroup = computed(() => {
  const groups = new Map<string, TableRecord[]>();
  for (const row of rows.value) {
    const key = groupValueKey(value(row, groupBy.value));
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
});
const rowsFor = (group: string): TableRecord[] => rowsByGroup.value.get(group) ?? [];
const column = (id: string): ColumnDefinition | undefined =>
  context.config.columns.definitions.find((item) => item.id === id);
const value = (row: TableRecord, id: string): unknown => {
  const definition = column(id);
  return definition?.accessorFn
    ? definition.accessorFn(row)
    : row[definition?.accessorKey ?? id];
};
const canDrag = computed(() => canMoveKanbanRows(context.config.table, column(groupBy.value), groupBy.value, Boolean(context.actions.value?.update)));
const canEditRow = (row: TableRecord): boolean =>
  context.config.table.canEditRow?.(row) !== false;
const canDragRow = (row: TableRecord): boolean =>
  Boolean(canDrag.value) && canEditRow(row);
const dragFromCard = computed(
  () => context.config.table.kanban?.dragFromCard === true
);
/** Row whose grip handle the current press started on. */
const pressedHandle = ref<string>();
const pressedControl = ref(false);
// A native drag moves the whole card, so without dragFromCard the card is
// draggable only when the press started on its handle.
const isDraggable = (row: TableRecord): boolean =>
  canDragRow(row) && !pressedControl.value &&
  (dragFromCard.value || pressedHandle.value === context.getRowId(row));
const press = (row: TableRecord, event: PointerEvent): void => {
  pressedControl.value = isKanbanDragControl(event.target);
  pressedHandle.value =
    event.target instanceof Element &&
    event.target.closest(".yayaw-kanban-drag-handle")
      ? context.getRowId(row)
      : undefined;
};
const startDrag = (row: TableRecord, event: DragEvent): void => {
  if (!isDraggable(row) || isKanbanDragControl(event.target)) { event.preventDefault(); return; }
  dragged.value = row;
};
/** Writes a card into a lane; resolves whether the move was saved. */
const writeMove = async (
  row: TableRecord | undefined,
  target: string
): Promise<boolean> => {
  if (
    !canDrag.value || pending.value ||
    !(row && groupBy.value) ||
    groupValueKey(value(row, groupBy.value)) === target ||
    !context.actions.value?.update ||
    context.config.table.canEditRow?.(row) === false
  ) {
    return false;
  }
  const id = context.getRowId(row);
  pending.value = id;
  try {
    await writeRow(row, target);
    await context.refresh();
    return true;
  } catch (cause) {
    context.status.value = {
      type: "error",
      message: cause instanceof Error ? cause.message : String(cause),
    };
    return false;
  } finally {
    dragged.value = undefined;
    pending.value = undefined;
  }
};
const board = ref<HTMLElement>();
const recordMove = useKanbanMoveHistory({
  root: board,
  enabled: () => Boolean(canDrag.value),
  resetKey: () => groupBy.value,
  apply: (id, target) =>
    writeMove(rows.value.find(row => context.getRowId(row) === id), target),
});
const moveRow = async (
  row: TableRecord | undefined,
  target: string
): Promise<void> => {
  const from = row && groupBy.value ? groupValueKey(value(row, groupBy.value)) : undefined;
  if (row && from !== undefined && await writeMove(row, target)) {
    recordMove({ rowId: context.getRowId(row), from, to: target });
  }
};
const writeRow = async (row: TableRecord, target: string): Promise<void> => {
  const definition = column(groupBy.value);
  if (!canDragRow(row) || !definition || !context.actions.value?.update) throw new Error("Move not allowed");
  const result = await context.actions.value.update(context.config.table.kanban?.server?.getRowId?.(row) ?? context.getRowId(row), kanbanMovePatch(definition, groupBy.value, target), { row });
  if (!result.success) throw new Error(result.error ?? "Move failed");
};
const drop = async (target: string): Promise<void> => {
  await moveRow(dragged.value, target);
};
const adjacentGroup = (
  row: TableRecord,
  offset: -1 | 1
): { label: string; value: string } | undefined => {
  const currentValue = groupValueKey(value(row, groupBy.value));
  const currentIndex = groups.value.findIndex(
    (group) => group.value === currentValue
  );
  return currentIndex < 0 ? undefined : groups.value[currentIndex + offset];
};
const keyboardMove = (row: TableRecord, event: KeyboardEvent): void => {
  const direction = kanbanKeyboardDirection(event);
  if (!direction) return;
  const target = adjacentGroup(row, direction);
  if (!target || !canDragRow(row)) return;
  event.preventDefault();
  moveRow(row, target.value);
};
const activate = (
  row: TableRecord,
  event: MouseEvent | KeyboardEvent
): void => {
  if (event instanceof KeyboardEvent && (event.target !== event.currentTarget || !["Enter", " "].includes(event.key))) {
    return;
  }
  if (event.target instanceof Element && event.target.closest("button,a,input,select,textarea,label")) return;
  if (event instanceof KeyboardEvent) event.preventDefault();
  context.activateRow(row, event as MouseEvent);
};
const toggleSelection = (row: TableRecord, checked: boolean): void => {
  if (context.config.table.canSelectRow?.(row) === false) {
    return;
  }
  if (!context.config.table.enableMultiRowSelection) {
    context.clearSelection();
  }
  context.selection.value[context.getRowId(row)] = checked;
};
</script>

<template>
  <ServerKanbanView v-if="context.config.table.kanban?.server" :source="context.config.table.kanban.server" :title-column="titleColumn" :property-ids="propertyIds" :group-by="groupBy" :can-move-row="canDragRow" :on-move-row="writeRow" :drag-from-card="dragFromCard" />
  <TableEmptyState
    v-else-if="!rows.length && !context.data.isLoading.value && !context.data.error.value && context.config.table.emptyState?.show !== false"
    class="yayaw-card-empty"
  />
  <div v-else class="yayaw-card-view-shell">

    <KanbanLanePicker :lanes="laneWindow.choices" :selected="laneWindow.selected" @change="selectedLane = $event" />
    <div ref="board" class="yayaw-kanban" data-kanban-board="">
      <section v-for="group in groups" :key="group.value" class="yayaw-kanban-lane" :data-kanban-lane="group.value" v-bind="kanbanLaneAttributes(laneColorOf(group.value))" @dragover.prevent @drop="drop(group.value)">
        <header><KanbanLaneTitle :color="laneColorOf(group.value)" :label="group.label" /><span class="yayaw-count yayaw-kanban-lane-count">{{ rowsFor(group.value).length }}</span></header>
        <div class="yayaw-kanban-cards">
          <article
            v-for="row in rowsFor(group.value).slice(0, cardLimit(group.value))"
            :key="context.getRowId(row)"
            class="yayaw-card yayaw-kanban-card yayaw-kanban-card-surface"
            :class="{ pending: pending === context.getRowId(row), 'drag-from-card': dragFromCard && canDragRow(row) }"
            :data-row-id="context.getRowId(row)"
            :draggable="isDraggable(row)"
            tabindex="0"
            @pointerdown="press(row, $event)"
            @dragstart="startDrag(row, $event)"
            @click="activate(row, $event)"
            :aria-keyshortcuts="canDragRow(row) ? 'Alt+Shift+ArrowLeft Alt+Shift+ArrowRight' : undefined" @keydown="keyboardMove(row, $event); activate(row, $event)"
          >
            <div class="yayaw-card-header">
              <span v-if="context.config.table.enableRowSelection" class="yayaw-card-select" @click.stop>
                <TableCheckbox :label="translate('selectRow', 'Select') + ' ' + titleText(row)" :model-value="Boolean(context.selection.value[context.getRowId(row)])" :disabled="context.config.table.canSelectRow?.(row) === false" @update:model-value="toggleSelection(row, $event)" />
              </span>
              <InitialsAvatar v-if="avatarConfig" class="yayaw-card-avatar" decorative :name="avatarName(row)" :source="avatarSource(row)" :shape="avatarConfig.shape" />
              <strong>{{ displayCellValue(value(row, titleColumn), column(titleColumn) ?? { id: titleColumn, header: titleColumn }, context.locale) }}</strong>
              <RowActions :row="row" />
              <!-- Keyboard card movement remains available without visible controls. -->
              <span v-if="canDragRow(row) && !dragFromCard" class="yayaw-kanban-drag-handle" aria-hidden="true" @click.stop>
                <GripVertical :size="16" />
              </span>
            </div>
            <dl class="yayaw-card-properties" :class="{ labeled: showLabels }">
              <template v-for="id in propertyIds.filter((item) => item !== titleColumn && item !== groupBy && (showLabels || !isBlankCardValue(value(row, item)))).slice(0, limits.maxProperties || undefined)" :key="id">
                <dt v-if="showLabels">{{ column(id)?.header ?? id }}</dt>
                <dd :data-type="column(id)?.type"><CellRenderer :value="value(row, id)" :row="row" :column="column(id) ?? { id, header: id }" /></dd>
              </template>
            </dl>
          </article>
          <button v-if="rowsFor(group.value).length > (cardLimit(group.value) ?? Infinity)" class="yayaw-button" type="button" @click="showMoreCards(group.value)">
            {{ translate('kanbanLoadMore', 'Load more') }}
          </button>
        </div>
      </section>
    </div>
    <p v-if="lanes.hidden.length" class="yayaw-kanban-hidden-lanes" data-kanban-hidden-lanes="">{{ translate('kanbanHiddenLanes', 'Hidden lanes') }}: {{ lanes.hidden.map((lane) => lane.label).join(', ') }}</p>
  </div>
</template>
