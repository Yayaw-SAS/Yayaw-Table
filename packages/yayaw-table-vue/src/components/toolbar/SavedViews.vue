<script setup lang="ts">
import TableTooltip from "./TableTooltip.vue";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, ChevronRight, LayoutList, CopyPlus, ListRestart, Save, Star, Trash2, Users } from "lucide-vue-next";
import ToolbarMenu from "./ToolbarMenu.vue";
import { areViewSettingsEqual, availableDisplayModes } from "../../view-menu";
import { resolveViewTabs } from "../../view-tabs";
import TableSelect from "../controls/TableSelect.vue";
import ViewTabs from "./ViewTabs.vue";
import { displayModeIcons } from "./display-mode-icons";
import LayoutPicker from "./LayoutPicker.vue";
import { computed, ref, useId } from "vue";
import { useSavedViews } from "../../composables/use-saved-views";
import type { TableDisplayMode, TableView } from "../../types";
import FormDialog from "../forms/FormDialog.vue";

const props = defineProps<{ initialViews: TableView[]; enabled?: boolean; compact?: boolean }>();
const {
  context, views, orderedViews, moves, move, moveAnnouncement, active, dirty, editable, deletable, busy, loading, loadError, error,
  dialogError, dialogOpen, name, shared, newViewMode, label, select, load, openSave, closeSave, save, update, remove,
  favorite, favoriteViewId, toggleFavorite,
} = useSavedViews(() => props.initialViews, () => props.enabled !== false);
const menuOpen = ref(false);
const trigger = ref<HTMLButtonElement>();
const nameInput = ref<HTMLInputElement>();
const returnFocus = ref<HTMLElement>();
const viewEnabled = computed(() => props.enabled !== false);
const resetDisabled = computed(() => busy.value || (active.value ? !dirty.value : areViewSettingsEqual(context.state.resolveView(context.state.snapshot.value), context.state.resolveView(context.state.defaultView()))));
const resetView = () => {
  if (resetDisabled.value) return;
  if (active.value) context.state.applyView(active.value.config, active.value.id, { history: "push" });
  else context.state.reset({ history: "push" });
};
const tabSettings = computed(() => resolveViewTabs(context.config.table.viewTabs));
// Tabs name the views on wide screens; the trigger then only opens the settings.
const showTabs = computed(() => viewEnabled.value && !props.compact && Boolean(tabSettings.value));
// Views listed before the menu offers a name filter.
const VIEW_FILTER_THRESHOLD = 7;
const viewFilter = ref("");
const listedViews = computed(() => {
  const needle = viewFilter.value.trim().toLocaleLowerCase();
  return needle ? orderedViews.value.filter((view) => view.name.toLocaleLowerCase().includes(needle)) : orderedViews.value;
});
// Left and right next to tabs; up and down where the menu lists the views (phones, tabs off).
const moveActions = computed(() => showTabs.value
  ? [
      { direction: "previous" as const, icon: ArrowLeft, text: label("views.moveLeft", "moveViewLeft") },
      { direction: "next" as const, icon: ArrowRight, text: label("views.moveRight", "moveViewRight") },
    ]
  : [
      { direction: "previous" as const, icon: ArrowUp, text: label("views.moveUp", "moveViewUp") },
      { direction: "next" as const, icon: ArrowDown, text: label("views.moveDown", "moveViewDown") },
    ]);
const defaultMode = computed(() => context.config.table.defaultDisplayMode ?? "table");
const tabItems = computed(() => {
  const counts = new Map(props.initialViews.map((view) => [view.id, view.count]));
  return orderedViews.value.map((view) => ({
    id: view.id,
    name: view.name,
    displayMode: view.config.displayMode ?? defaultMode.value,
    count: counts.get(view.id) ?? view.count,
  }));
});
const offeredModes = computed(() => availableDisplayModes(context.config.table.displayModes, {
  columns: context.config.columns.definitions,
  planning: Boolean(context.planning),
  renderers: Object.keys(context.displayModeRenderers ?? {}),
}));
const layoutOptions = computed(() => offeredModes.value.map((mode) => ({ value: mode, label: label(`views.display.${mode}`, `display.${mode}`) })));
// The current view's display mode, changed in place like any other setting: "Save changes" keeps it.
const displayMode = computed({
  get: () => context.state.displayMode.value,
  set: (mode: TableDisplayMode) => { context.state.displayMode.value = mode; },
});
const selectTab = (id: string | null): void => selectView(views.value.find((view) => view.id === id));
const nameId = useId();
const nameErrorId = useId();
const favoriteLabel = computed(() => {
  if (!favorite.value) return label("views.setFavorite", "setFavoriteView");
  return active.value
    ? label("views.removeFavorite", "removeFavoriteView")
    : label("views.favorite", "favoriteView");
});
const currentLabel = computed(() => active.value?.name ?? (context.state.activeViewId.value
  ? label("views.temporary_view", "temporaryView")
  : label("views.defaultView", "defaultView")));
const openDialog = (): void => {
  returnFocus.value = trigger.value;
  menuChanged(false);
  openSave();
};
// Like Notion, the layout tiles open from a row of the menu, in their own screen.
const layoutOpen = ref(false);
const menuChanged = (open: boolean): void => { menuOpen.value = open; if (!open) layoutOpen.value = false; };
// A user's choice: Back returns to the state it replaced.
const selectView = (view?: TableView) => { select(view, { history: "push" }); menuChanged(false); };
const focusName = (event: Event): void => {
  event.preventDefault();
  nameInput.value?.focus();
};
// The active saved view names export files.
defineExpose({ activeName: computed(() => active.value?.name), resetView, resetDisabled });
</script>

<template>
  <div v-if="viewEnabled" class="yayaw-view-manager">
    <div class="yayaw-view-manager-row">
    <ViewTabs v-if="showTabs && tabSettings" :active-id="context.state.activeViewId.value ?? null"
      :can-create="Boolean(context.config.table.allowViewSave)" :dirty="dirty" :disabled="busy" :max-visible="tabSettings.maxVisible"
      :default-tab="{ id: null, name: label('views.defaultView', 'defaultView'), displayMode: defaultMode }"
      :views="tabItems"
      :labels="{ tabs: label('views.tabs', 'viewTabs'), more: label('views.more', 'moreViews'), newView: label('views.newView', 'newView'), modified: label('views.modified', 'viewModified') }"
      @select="selectTab" @create="openDialog" />
    <ToolbarMenu :open="menuOpen" :compact="compact" :title="layoutOpen ? label('views.display.title', 'displayMode') : showTabs ? currentLabel : label('views.tabs', 'viewTabs')"
      :back="layoutOpen" :back-label="label('back', 'back')" :close-label="label('views.close', 'close')" @back="layoutOpen = false" @update:open="menuChanged">
      <template #trigger>
        <TableTooltip v-if="showTabs" :label="label('views.viewActions', 'viewActions')">
          <button ref="trigger" type="button" class="yayaw-button yayaw-button-ghost yayaw-icon-only yayaw-view-actions" :id="`table-views-${context.config.id}`"
            :aria-label="label('views.viewActions', 'viewActions')" :disabled="loading || busy">
            <ChevronDown :size="16" aria-hidden="true" />
          </button>
        </TableTooltip>
        <TableTooltip v-else :label="compact ? `${label('views.current', 'currentView')}: ${currentLabel}` : undefined">
          <button ref="trigger" type="button" class="yayaw-button yayaw-button-outline yayaw-view-trigger" :class="{ 'yayaw-icon-only': compact }" :id="`table-views-${context.config.id}`"
            :aria-label="`${label('views.current', 'currentView')}: ${currentLabel}`" :disabled="loading || busy">
            <LayoutList :size="16" aria-hidden="true" /><span v-if="!compact" class="yayaw-view-name">{{ currentLabel }}</span>
            <span v-if="dirty" class="yayaw-view-dirty" role="status" :aria-label="label('views.modified', 'viewModified')" />
            <ChevronDown v-if="!compact" :size="12" aria-hidden="true" />
          </button>
        </TableTooltip>
      </template>
        <LayoutPicker v-if="layoutOpen" v-model="displayMode" :label="label('views.display.title', 'displayMode')" :modes="layoutOptions" :disabled="busy" />
        <template v-else>
        <div v-if="!showTabs" class="yayaw-view-selection">
          <input v-if="views.length > VIEW_FILTER_THRESHOLD" v-model="viewFilter" type="search" class="yayaw-input yayaw-view-filter"
            :placeholder="label('views.filterViews', 'filterViews')" :aria-label="label('views.filterViews', 'filterViews')" />
          <button type="button" class="yayaw-view-menu-item" :aria-current="!context.state.activeViewId.value ? 'true' : undefined" :disabled="busy" @click="selectView()">
            <Check :size="16" aria-hidden="true" :class="{ 'yayaw-view-check-hidden': context.state.activeViewId.value }" />
            <span class="yayaw-view-name">{{ label('views.defaultView', 'defaultView') }}</span>
            <Star v-if="favoriteViewId === null" :size="14" fill="currentColor" role="img" :aria-label="label('views.favorite', 'favoriteView')" />
          </button>
          <button v-for="view in listedViews" :key="view.id" type="button" class="yayaw-view-menu-item" :aria-current="context.state.activeViewId.value === view.id ? 'true' : undefined" :disabled="busy" @click="selectView(view)">
            <Check :size="16" aria-hidden="true" :class="{ 'yayaw-view-check-hidden': context.state.activeViewId.value !== view.id }" />
            <span class="yayaw-view-name" :title="view.name">{{ view.name }}</span>
            <Star v-if="view.id === favoriteViewId" :size="14" fill="currentColor" role="img" :aria-label="label('views.favorite', 'favoriteView')" />
            <Users v-if="view.isGlobal" :size="14" :aria-label="label('views.dialog.save.global', 'shareView')" />
          </button>
        </div>
        <div class="yayaw-view-write-actions">
          <button v-if="layoutOptions.length > 1" type="button" class="yayaw-view-menu-item yayaw-layout-row" :disabled="busy" @click="layoutOpen = true">
            <component :is="displayModeIcons[displayMode]" :size="16" aria-hidden="true" />
            <span>{{ label('views.display.title', 'displayMode') }}</span>
            <span class="yayaw-layout-row-value">{{ layoutOptions.find((option) => option.value === displayMode)?.label }}</span>
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
          <TableTooltip v-if="viewEnabled && active && context.config.table.allowViewSave" :label="!editable ? label('views.readOnly', 'views.readOnly') : !dirty ? label('views.upToDate', 'views.upToDate') : label('views.saveChangesTooltip', 'updateViewTooltip')">
            <button type="button" class="yayaw-view-menu-item" :aria-label="label('views.saveChanges', 'updateView')" :aria-disabled="busy || !editable || !dirty" @click="!busy && editable && dirty && update()">
              <Save :size="16" aria-hidden="true" /><span>{{ label('views.saveChanges', 'updateView') }}
                <small v-if="compact && (!editable || !dirty)">{{ label(!editable ? 'views.readOnly' : 'views.upToDate', !editable ? 'views.readOnly' : 'views.upToDate') }}</small>
              </span>
            </button>
          </TableTooltip>
          <button v-if="viewEnabled && context.config.table.allowViewSave" type="button" class="yayaw-view-menu-item" :aria-label="active ? label('views.saveAs', 'saveViewAs') : label('views.saveCurrent', 'saveView')" :disabled="busy" @click="openDialog">
            <CopyPlus :size="16" aria-hidden="true" />{{ active ? label('views.saveAs', 'saveViewAs') : label('views.saveCurrent', 'saveView') }}
          </button>
          <button v-if="viewEnabled && (active || !context.state.activeViewId.value)" type="button" class="yayaw-view-menu-item" :disabled="busy || loading" :aria-label="favoriteLabel" :aria-pressed="favorite" @click="toggleFavorite">
            <Star :size="16" aria-hidden="true" />{{ favoriteLabel }}
          </button>
          <template v-if="viewEnabled && moves">
            <!-- At an end the action stays focusable, so the focus stays on it after a move. -->
            <button v-for="action in moveActions" :key="action.direction" type="button" class="yayaw-view-menu-item"
              :aria-label="action.text" :aria-disabled="busy || !moves[action.direction]" @click="!busy && moves[action.direction] && move(action.direction)">
              <component :is="action.icon" :size="16" aria-hidden="true" />{{ action.text }}
            </button>
          </template>
          <TableTooltip :label="label(active ? 'views.resetSavedDescription' : 'views.resetDefaultDescription', 'reset')">
            <button type="button" class="yayaw-view-menu-item" :aria-label="label('views.reset', 'reset')" :aria-disabled="resetDisabled" @click="resetView">
              <ListRestart :size="16" aria-hidden="true" /><span>{{ label('views.reset', 'reset') }}<small v-if="compact">{{ label(active ? 'views.resetSavedDescription' : 'views.resetDefaultDescription', 'reset') }}</small></span>
            </button>
          </TableTooltip>
          <button v-if="viewEnabled && deletable" type="button" class="yayaw-view-menu-item yayaw-view-menu-danger" :disabled="busy" @click="remove"><Trash2 :size="16" aria-hidden="true" />{{ label('views.delete', 'deleteView') }}</button>
        </div>
        </template>
    </ToolbarMenu>
    </div>
    <div v-if="loadError" class="yayaw-view-error" role="alert">
      {{ loadError }}
      <button type="button" class="yayaw-button yayaw-button-ghost" :disabled="loading" @click="load">{{ label('views.retry', 'retry') }}</button>
    </div>
    <p v-if="error" class="yayaw-view-error" role="alert">{{ error }}</p>
    <output class="yayaw-sr-only" aria-live="polite">{{ moveAnnouncement }}</output>
    <FormDialog v-if="dialogOpen" :open="dialogOpen" presentation="modal" width="min(512px, 94vw)"
      :title="label('views.dialog.save.title', 'saveView')" :description="label('views.dialog.save.description', 'saveViewDescription')"
      :close-label="label('views.close', 'close')" :busy="busy" :return-focus="returnFocus"
      @open-auto-focus="focusName" @close="closeSave">
      <form class="yayaw-view-form" @submit.prevent="save">
        <div class="yayaw-view-field">
          <label :for="nameId">{{ label('views.dialog.save.name', 'viewName') }}</label>
          <input :id="nameId" ref="nameInput" v-model="name" class="yayaw-input" :disabled="busy"
            :placeholder="label('views.dialog.save.namePlaceholder', 'viewNamePlaceholder')"
            :aria-invalid="Boolean(dialogError)" :aria-describedby="dialogError ? nameErrorId : undefined" />
          <p v-if="dialogError" :id="nameErrorId" class="yayaw-view-error" role="alert">{{ dialogError }}</p>
        </div>
        <TableSelect v-if="layoutOptions.length > 1 && newViewMode" v-model="newViewMode"
          :label="label('views.dialog.save.layout', 'viewLayout')" :options="layoutOptions" :disabled="busy" />
        <label v-if="context.config.table.allowViewSharing" class="yayaw-view-share">
          <input v-model="shared" type="checkbox" :disabled="busy" />{{ label('views.dialog.save.global', 'shareView') }}
        </label>
        <footer class="yayaw-view-form-footer">
          <button type="button" class="yayaw-button yayaw-button-outline" :disabled="busy" @click="closeSave">{{ label('actions.cancel', 'cancel') }}</button>
          <button type="submit" class="yayaw-button" :disabled="busy">{{ busy ? label('views.dialog.save.saving', 'savingView') : label('views.dialog.save.save', 'save') }}</button>
        </footer>
      </form>
    </FormDialog>
  </div>
</template>
