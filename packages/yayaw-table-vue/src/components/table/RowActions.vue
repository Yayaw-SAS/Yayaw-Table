<script setup lang="ts">
import TableTooltip from "../toolbar/TableTooltip.vue";
import { Copy, Eye, Link, Info, MoreHorizontal, Pencil, Trash2 } from "lucide-vue-next";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "reka-ui";
import { mediaViewerLabels, openMediaViewer } from "../../media-viewer";
import { resolveGalleryMedia } from "../../media-contract";
import { computed, nextTick, ref, onBeforeUnmount } from "vue";
import { useTableContext } from "../../context";
import type { RowActionItem, TableRecord } from "../../types";
import FormDialog from "../forms/FormDialog.vue";
import TypedConfirmation from "../details/TypedConfirmation.vue";
import { deleteConfirmationMatches, deleteConfirmationValue, detailLabels, detailTitle } from "../../record-details";
import { useLayerTarget } from "../../composables/use-layer";
import { bulkWords } from "../../bulk-words";
import ActionRunDialog, { type ActionRunOutcome } from "../bulk/ActionRunDialog.vue";

const layerTarget = useLayerTarget();

const props = defineProps<{ row: TableRecord }>();
const context = useTableContext();
const root = ref<HTMLElement>();
const trigger = ref<HTMLElement>();
const menuOpen = ref(false);
const openingDetails = ref(false);
const openingPreview = ref(false);
const mediaLabels = computed(() => mediaViewerLabels(context.locale));
const hasMedia = computed(() => context.config.table.gallery?.media?.enabled === true);
const mediaSource = computed(() => resolveGalleryMedia(props.row, context.config.table.gallery?.media, context.config.table.gallery?.imageColumn));
const customActions = computed(() => context.rowActions?.value ?? []);
const appearance = computed(() => context.config.table.rowActionAppearance);
const deleteLabel = computed(() => appearance.value?.delete?.label ?? translate("delete", "Delete"));
let viewer: ReturnType<typeof openMediaViewer> | undefined;
onBeforeUnmount(() => viewer?.destroy());
const openPreview = () => {
  viewer?.destroy();
  const rows = context.data.rows.value;
  viewer = openMediaViewer({ items: rows.map(row => ({ id: context.getRowId(row), title: String(row[context.config.table.gallery?.titleColumn ?? "name"] ?? row.id ?? ""), source: resolveGalleryMedia(row, context.config.table.gallery?.media, context.config.table.gallery?.imageColumn) })),
    index: rows.findIndex(row => context.getRowId(row) === context.getRowId(props.row)), labels: mediaLabels.value, returnFocus: trigger.value,
    onInfo: context.openDetails ? id => { const row = rows.find(row => context.getRowId(row) === id); if (row) context.openDetails?.(row); } : undefined,
  });
};
const copyLink = async () => {
  if (!mediaSource.value) return;
  try { await navigator.clipboard.writeText(mediaSource.value.url); context.status.value = { type: "success", message: mediaLabels.value.linkCopied }; }
  catch (error) { context.status.value = { type: "error", message: error instanceof Error ? error.message : String(error) }; }
};
const actionDisabled = (action: RowActionItem) => Boolean(pending.value || (typeof action.disabled === "function" ? action.disabled(props.row) : action.disabled));
// A row action with `confirm` or `params` asks first.
const asking = ref<RowActionItem>();
const askWords = computed(() => bulkWords(context.locale, context.translations.value));
const askConfirm = computed(() => (typeof asking.value?.confirm === "object" ? asking.value.confirm : undefined));
const askParams = computed(() => {
  const params = asking.value?.params;
  if (!params) return;
  const defaults = typeof params.defaultValues === "function" ? params.defaultValues(props.row) : params.defaultValues;
  return { ...params, defaultValues: defaults };
});
const runAsked = async (params: TableRecord | undefined): Promise<ActionRunOutcome | undefined> => {
  const action = asking.value;
  if (!action) return;
  try {
    await action.onClick?.(props.row, params);
    if (action.type !== "view") await context.refresh();
    return;
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
};
const runCustom = async (action: RowActionItem) => {
  if (actionDisabled(action)) return;
  if (action.confirm || action.params) {
    asking.value = action;
    return;
  }
  pending.value = action.label;
  try { await action.onClick?.(props.row); if (action.type !== "view") await context.refresh(); }
  catch (error) { context.status.value = { type: "error", message: error instanceof Error ? error.message : String(error) }; }
  finally { pending.value = undefined; }
};
const pending = ref<string>();
const confirmingDelete = ref(false);
const deleteError = ref("");
// Typed confirmation (`table.deleteConfirmation`): the record's title, a column's value or a fixed word.
const typedLabels = computed(() => detailLabels(context.locale));
const deleteTitle = computed(() => detailTitle(context.recordDetails?.value, props.row, typedLabels.value.record));
const deleteExpected = computed(() => deleteConfirmationValue(context.config.table.deleteConfirmation, { row: props.row, title: deleteTitle.value }, typedLabels.value));
const typedDelete = ref("");
const typedField = ref<InstanceType<typeof TypedConfirmation>>();
const deleteConfirmed = computed(() => deleteConfirmationMatches(deleteExpected.value, typedDelete.value, context.config.table.deleteConfirmation));
const focusTypedDelete = (event: Event): void => {
  if (deleteExpected.value === undefined) return;
  event.preventDefault();
  typedField.value?.focus();
};
const menuTheme = ref<Record<string, string>>({});
const closeMenuFocus = (event: Event): void => {
  if (confirmingDelete.value || context.form.value.open || openingDetails.value) event.preventDefault();
  if (openingPreview.value) { event.preventDefault(); openingPreview.value = false; nextTick(openPreview); return; }
  if (!openingDetails.value) return;
  openingDetails.value = false;
  // Open the record after the menu focus scope has finished unmounting.
  nextTick(() => { trigger.value?.focus(); context.openDetails?.(props.row); });
};

const includeEdit = computed(
  () => context.config.table.allowEdit && Boolean(context.actions.value?.update)
);
const includeDuplicate = computed(
  () =>
    context.config.table.allowDuplicate &&
    Boolean(context.actions.value?.duplicate)
);
const includeDelete = computed(
  () =>
    context.config.table.allowDelete && Boolean(context.actions.value?.delete)
);
const canEdit = computed(
  () =>
    includeEdit.value && context.config.table.canEditRow?.(props.row) !== false
);
const canDuplicate = computed(
  () =>
    includeDuplicate.value &&
    context.config.table.canDuplicateRow?.(props.row) !== false
);
const canDelete = computed(
  () =>
    includeDelete.value &&
    context.config.table.canDeleteRow?.(props.row) !== false
);
const hasActions = computed(
  () => Boolean(context.openDetails) || hasMedia.value || customActions.value.length > 0 || includeEdit.value || includeDuplicate.value || includeDelete.value
);
const translate = (key: string, fallback: string): string =>
  String(context.translations.value[key] ?? fallback);
const menuChanged = (open: boolean): void => {
  menuOpen.value = open;
  if (open) openingDetails.value = false;
  if (!open || !root.value) return;
  const style = getComputedStyle(root.value);
  menuTheme.value = Object.fromEntries(
    [
      "background",
      "foreground",
      "muted",
      "muted-foreground",
      "border",
      "primary",
      "primary-foreground",
      "danger",
      "radius",
      "shadow",
    ].map((token) => [
      `--yayaw-${token}`,
      style.getPropertyValue(`--yayaw-${token}`),
    ])
  );
};
const run = async (kind: "delete" | "duplicate" | "edit"): Promise<boolean> => {
  if (pending.value) return false;
  menuOpen.value = false;
  if (kind === "edit") {
    if (!canEdit.value) {
      return false;
    }
    trigger.value?.focus();
    context.openEdit(props.row);
    return true;
  }
  if (
    (kind === "duplicate" && !canDuplicate.value) ||
    (kind === "delete" && !canDelete.value)
  ) {
    return false;
  }
  const id = context.getRowId(props.row);
  pending.value = kind;
  try {
    const action =
      kind === "delete"
        ? context.actions.value?.delete
        : context.actions.value?.duplicate;
    if (!action) {
      return false;
    }
    const result = kind === "delete" && context.actions.value?.delete
      ? await context.actions.value.delete(id, { row: { ...props.row } })
      : await action(id);
    if (!result.success) {
      throw new Error(result.error ?? `${kind} failed`);
    }
    context.status.value = {
      type: "success",
      message:
        kind === "delete"
          ? translate("rowDeleted", "Row deleted")
          : translate("rowDuplicated", "Row duplicated"),
    };
    await context.refresh();
    return true;
  } catch (cause) {
    if (kind === "delete")
      deleteError.value =
        cause instanceof Error ? cause.message : String(cause);
    context.status.value = {
      type: "error",
      message: cause instanceof Error ? cause.message : String(cause),
    };
    return false;
  } finally {
    pending.value = undefined;
  }
};
const requestDelete = (): void => {
  if (!canDelete.value) {
    return;
  }
  menuOpen.value = false;
  deleteError.value = "";
  typedDelete.value = "";
  confirmingDelete.value = true;
};
const confirmDelete = async (): Promise<void> => {
  if (!deleteConfirmed.value) return;
  deleteError.value = "";
  if (await run("delete")) confirmingDelete.value = false;
};
</script>

<template>
  <div v-if="hasActions" ref="root" class="yayaw-row-actions" @click.stop @keydown.stop>
    <DropdownMenuRoot :open="menuOpen" :modal="false" @update:open="menuChanged">
      <TableTooltip :label="translate('actions', 'Actions')">
        <DropdownMenuTrigger as-child>
          <button
            ref="trigger"
            type="button"
            class="yayaw-icon-button"
            :disabled="Boolean(pending)"
            :aria-label="translate('openActions', 'Open actions menu')"
          >
            <MoreHorizontal :size="16" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
      </TableTooltip>
      <DropdownMenuPortal :to="layerTarget">
        <DropdownMenuContent :reference="trigger" class="yayaw-row-actions-menu" :style="menuTheme" align="end" :side-offset="4" :collision-padding="8"
          :aria-label="translate('actions', 'Actions')" @click.stop
          @close-auto-focus="closeMenuFocus">
          <DropdownMenuItem v-if="context.openDetails" as-child @select="() => { openingDetails = true; menuOpen = false; }">
            <button type="button" class="yayaw-row-action-item" :class="{ 'yayaw-row-action-danger': appearance?.view?.variant === 'destructive' }" :style="{ color: appearance?.view?.color }"><component :is="appearance?.view?.icon ?? Info" :size="16" aria-hidden="true" />{{ appearance?.view?.label ?? translate("view", context.locale.startsWith('fr') ? 'Infos' : 'Info') }}</button>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="hasMedia" as-child @select="() => { openingPreview = true; menuOpen = false; }">
            <button type="button" class="yayaw-row-action-item"><Eye :size="16" aria-hidden="true" />{{ mediaLabels.preview }}</button>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="hasMedia" as-child :disabled="!mediaSource" @select="copyLink">
            <button type="button" class="yayaw-row-action-item" :disabled="!mediaSource"><Link :size="16" aria-hidden="true" />{{ mediaLabels.copyLink }}</button>
          </DropdownMenuItem>
          <DropdownMenuItem v-for="action in customActions" :key="action.label" as-child :disabled="actionDisabled(action)" @select="runCustom(action)">
            <button type="button" class="yayaw-row-action-item" :class="[action.className, { 'yayaw-row-action-danger': action.type === 'delete' }]" :style="{ color: action.color }" :disabled="actionDisabled(action)"><component :is="action.icon" v-if="action.icon" :size="16" aria-hidden="true" />{{ action.label }}</button>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="includeEdit" as-child :disabled="!canEdit" @select="run('edit')">
            <button type="button" class="yayaw-row-action-item" :class="{ 'yayaw-row-action-danger': appearance?.edit?.variant === 'destructive' }" :style="{ color: appearance?.edit?.color }" :disabled="!canEdit"><component :is="appearance?.edit?.icon ?? Pencil" :size="16" aria-hidden="true" />{{ appearance?.edit?.label ?? translate("edit", "Edit") }}</button>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="includeDuplicate" as-child :disabled="!canDuplicate" @select="run('duplicate')">
            <button type="button" class="yayaw-row-action-item" :class="{ 'yayaw-row-action-danger': appearance?.duplicate?.variant === 'destructive' }" :style="{ color: appearance?.duplicate?.color }" :disabled="!canDuplicate"><component :is="appearance?.duplicate?.icon ?? Copy" :size="16" aria-hidden="true" />{{ appearance?.duplicate?.label ?? translate("duplicate", "Duplicate") }}</button>
          </DropdownMenuItem>
          <DropdownMenuSeparator v-if="includeDelete && (includeEdit || includeDuplicate)" class="yayaw-row-actions-divider" />
          <DropdownMenuItem v-if="includeDelete" as-child :disabled="!canDelete" @select="requestDelete">
            <button type="button" class="yayaw-row-action-item" :class="{ 'yayaw-row-action-danger': appearance?.delete?.variant !== 'default' }" :style="{ color: appearance?.delete?.color }" :disabled="!canDelete"><component :is="appearance?.delete?.icon ?? Trash2" :size="16" aria-hidden="true" />{{ deleteLabel }}</button>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenuPortal>
    </DropdownMenuRoot>
    <FormDialog v-if="confirmingDelete" :open="confirmingDelete" role="alertdialog" presentation="modal" width="min(460px, 94vw)"
      :title="appearance?.delete?.confirmTitle ?? translate('deleteRow', 'Delete row?')" :description="appearance?.delete?.confirmDescription ?? translate('deleteRowDescription', 'This action cannot be undone.')"
      :close-label="translate('close', 'Close')" :return-focus="trigger" :busy="Boolean(pending)" @close="confirmingDelete = false" @open-auto-focus="focusTypedDelete">
      <div class="yayaw-confirm-body">
        <template v-if="deleteExpected !== undefined"><strong>{{ deleteTitle }}</strong><TypedConfirmation ref="typedField" v-model="typedDelete" :expected="deleteExpected" :labels="typedLabels" :confirmation="context.config.table.deleteConfirmation" :disabled="Boolean(pending)" @submit="confirmDelete" /></template>
        <p v-if="deleteError" class="yayaw-error" role="alert">{{ deleteError }}</p>
        <button type="button" class="yayaw-button yayaw-button-outline" :disabled="Boolean(pending)" @click="confirmingDelete = false">{{ translate("cancel", "Cancel") }}</button>
        <button type="button" class="yayaw-button"
          :class="{ 'yayaw-button-danger': !appearance?.delete?.color && appearance?.delete?.variant !== 'default', 'yayaw-button-outline': appearance?.delete?.color }"
          :style="{ color: appearance?.delete?.color }" :disabled="Boolean(pending) || !deleteConfirmed" @click="confirmDelete">{{ appearance?.delete?.confirmLabel ?? deleteLabel }}</button>
      </div>
    </FormDialog>
    <ActionRunDialog
      v-if="asking"
      :title="askConfirm?.title ?? asking.params?.title ?? `${asking.label}?`"
      :description="askConfirm?.description"
      :confirm-label="askConfirm?.confirmLabel"
      :cancel-label="askConfirm?.cancelLabel"
      :destructive="asking.variant === 'destructive'"
      :params="askParams"
      :locale="context.locale"
      :words="askWords"
      :run="runAsked"
      :return-focus="trigger"
      @close="asking = undefined"
    />
  </div>
</template>
