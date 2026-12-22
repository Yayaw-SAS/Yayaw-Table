<script setup lang="ts">
import TableTooltip from "../toolbar/TableTooltip.vue";
import {
  BadgeMinus,
  BadgePlus,
  CheckCheck,
  Copy,
  Download,
  LoaderCircle,
  Pencil,
  Trash2,
  X,
} from "lucide-vue-next";
import BulkTagsDialog from "../tags/BulkTagsDialog.vue";
import TypedConfirmation from "../details/TypedConfirmation.vue";
import { computed, nextTick, ref, watch } from "vue";
import { deleteConfirmationMatches, deleteConfirmationValue, detailLabels } from "../../record-details";
import {
  parseBulkEditPatch,
  resolveBulkActionResult,
} from "../../bulk-actions";
import {
  bulkFeedbackMessages,
  countedBulkFeedback,
  formatBulkFeedback,
  resolveBulkFeedbackMessages,
} from "../../bulk-feedback";
import { commonBulkValues } from "../../bulk-form";
import { bulkActionRowResults, bulkPrecheck, bulkRowLabel, fillBulkWords } from "../../bulk-operations";
import { bulkWords } from "../../bulk-words";
import ActionRunDialog, { type ActionRunOutcome } from "../bulk/ActionRunDialog.vue";
import { cloneFormValue } from "../../form-runtime";
import { useTableContext } from "../../context";
import { BULK_ACTION_TOOLTIP_DELAY_MS, isSelectAllLimited } from "../../table-contracts";
import { downloadCsv, exportColumns } from "../../core";
import type {
  BulkAction,
  BulkActionContext,
  BulkActionHandlerResult,
  BulkActionResult,
  TableRecord,
} from "../../types";

const context = useTableContext();
const appearance = computed(() => context.config.table.bulkActionAppearance);
const isTopPosition = computed(
  () => context.config.table.bulkActionsPosition === "top"
);
// The bar always floats over the page, at the viewport's bottom or top, never under the table.
const positionMode = computed<"fixed" | "top">(() =>
  isTopPosition.value ? "top" : "fixed"
);
const wrapperStyle = computed(() => {
  const offset = context.config.table.bulkActionsTopOffset;
  return isTopPosition.value && offset !== undefined
    ? { top: `${offset}px` }
    : undefined;
});
const pending = ref<string>();
const dismissedSelectionKey = ref<string>();
const isBusy = computed(
  () =>
    Boolean(pending.value) ||
    context.isSelectingAll.value ||
    context.form.value.open
);
const confirmation = ref<{
  title: string;
  description?: string;
  confirmLabel?: string;
  color?: string;
  destructive?: boolean;
  /** The value to type first (`table.deleteConfirmation`). */
  expected?: string;
  execute: () => Promise<void>;
}>();
const typedLabels = computed(() => detailLabels(context.locale));
const typedValue = ref("");
const typedField = ref<InstanceType<typeof TypedConfirmation>>();
const typedConfirmed = computed(() => deleteConfirmationMatches(confirmation.value?.expected, typedValue.value, context.config.table.deleteConfirmation));
const editOpen = ref(false);
const editValue = ref("{}");
const editError = ref<string>();
const ids = computed(() =>
  Object.keys(context.selection.value).filter(
    (id) => context.selection.value[id]
  )
);
const selectionKey = computed(() => JSON.stringify([...ids.value].sort()));
watch(selectionKey, () => {
  dismissedSelectionKey.value = undefined;
});
const actionContext = computed<BulkActionContext>(() => ({
  selectedRows: context.selectedRows.value,
  selectedIds: ids.value,
  count: context.selectedRows.value.length,
  clearSelection: context.clearSelection,
  refresh: context.refresh,
}));
const canBulkEdit = computed(
  () =>
    context.config.table.allowBulkEdit &&
    context.selectedRows.value.every(
      (row) => context.config.table.canEditRow?.(row) !== false
    ) &&
    Boolean(
      context.onBulkEdit ||
        context.actions.value?.bulkUpdate ||
        context.actions.value?.onBulkUpdate
    )
);
const canBulkDelete = computed(
  () =>
    context.config.table.allowBulkDelete &&
    Boolean(
      context.onBulkDelete ||
        context.actions.value?.bulkDelete ||
        context.actions.value?.delete
    )
);
const canBulkCopy = computed(() =>
  Boolean(context.onBulkCopy || context.actions.value?.bulkCopy)
);
// Bulk "Add tags" and "Remove tags" on tags columns holding lists.
const canBulkTag = computed(
  () =>
    Boolean(context.tags?.columns.some((column) => column.multiple)) &&
    context.config.table.allowBulkEdit !== false &&
    Boolean(context.actions.value?.bulkUpdate || context.actions.value?.update) &&
    context.selectedRows.value.every(
      (row) => context.config.table.canEditRow?.(row) !== false
    )
);
const tagMode = ref<"add" | "remove" | null>(null);
const tagRows = ref<TableRecord[]>([]);
const openBulkTags = (mode: "add" | "remove"): void => {
  if (isBusy.value || !canBulkTag.value) {
    return;
  }
  tagRows.value = [...context.selectedRows.value];
  tagMode.value = mode;
};
const closeBulkTags = (): void => {
  tagMode.value = null;
};
const translate = (key: string, fallback: string): string =>
  String(context.translations.value[key] ?? fallback);
// Past `selectAllMaxRows`, Select all stays visible, disabled, and asks to narrow the filters.
const selectAllLimited = computed(() =>
  isSelectAllLimited(context.matchingRowCount.value, context.config.table.selectAllMaxRows)
);
// A search or filter narrows the rows: "Select the N matching the filter".
const filtered = computed(
  () =>
    context.state.search.value.trim().length > 0 ||
    context.state.filters.value.length > 0 ||
    context.state.advancedFilters.value.filters.length > 0
);
const words = computed(() => bulkWords(context.locale, context.translations.value));
const selectAllLabel = computed(() => {
  if (appearance.value?.selectAll?.label) return appearance.value.selectAll.label;
  if (selectAllLimited.value) return selectAllLimitLabel.value;
  return filtered.value
    ? fillBulkWords(words.value.selectFiltered, { count: context.matchingRowCount.value })
    : `${translate("selectAll", "Select all")} ${context.matchingRowCount.value}`;
});
const selectAllLimitLabel = computed(() =>
  translate("selectAllLimit", "Narrow the filters to select all ({max} rows at most)").replace(
    "{max}",
    String(context.config.table.selectAllMaxRows)
  )
);
const feedback = computed(() => {
  const overrides: Record<string, unknown> = {};
  for (const key of Object.keys(bulkFeedbackMessages())) {
    overrides[key] = context.translations.value[`bulk.feedback.${key}`];
  }
  return resolveBulkFeedbackMessages(context.locale, overrides);
});
const customActionDisabled = (action: BulkAction): boolean => {
  const disabled =
    typeof action.disabled === "function"
      ? action.disabled(actionContext.value)
      : action.disabled;
  return Boolean(disabled || isBusy.value);
};
const clearSelectedIds = (selectedIds: string[]): void => {
  const completed = new Set(selectedIds);
  context.selection.value = Object.fromEntries(
    Object.entries(context.selection.value).filter(
      ([id, selected]) => selected && !completed.has(id)
    )
  );
};
const applyResult = (
  result: BulkActionHandlerResult,
  fallback: string,
  selectedIds: string[],
  defaults = { clearSelection: false, closeMenu: true },
  successMessage?: string
): boolean => {
  const resolved = resolveBulkActionResult(
    result || undefined,
    fallback,
    defaults
  );
  // Library-run actions say what they did, as React does; host handlers keep their own words.
  const message =
    resolved.message ?? (resolved.success ? successMessage : undefined);
  if (message) {
    context.status.value = {
      type: resolved.success ? "success" : "error",
      message,
    };
  } else if (resolved.success) {
    context.status.value = undefined;
  }
  if (resolved.closeMenu) {
    dismissedSelectionKey.value = JSON.stringify([...selectedIds].sort());
  }
  if (resolved.clearSelection) {
    clearSelectedIds(selectedIds);
  }
  return resolved.success;
};
const reportError = (cause: unknown): void => {
  context.status.value = {
    type: "error",
    message: cause instanceof Error ? cause.message : String(cause),
  };
};
const executeCustom = async (id: string): Promise<void> => {
  const action = context.customBulkActions.value.find((item) => item.id === id);
  if (!action || customActionDisabled(action)) {
    return;
  }
  pending.value = id;
  const selectedIds = [...ids.value];
  try {
    const result = await action.handler(actionContext.value);
    applyResult(
      result,
      formatBulkFeedback(feedback.value.actionError, { action: action.label }),
      selectedIds
    );
  } finally {
    pending.value = undefined;
  }
};
// A bulk action with `params` or `check` opens the run dialog.
const runAction = ref<BulkAction>();
const runRows = ref<TableRecord[]>([]);
const rowIdOf = (row: TableRecord): string => context.getRowId(row);
const runPrecheck = computed(() =>
  runAction.value
    ? bulkPrecheck(runRows.value.map((row) => ({ id: rowIdOf(row), row })), runAction.value.check, bulkRowLabel)
    : undefined
);
const runDefaults = computed(() => {
  const defaults = runAction.value?.params?.defaultValues;
  return typeof defaults === "function" ? defaults(runRows.value) : defaults;
});
const runTitle = computed(() => {
  const action = runAction.value;
  if (!action) return "";
  const count = runRows.value.length;
  return action.confirm?.title ?? action.params?.title ?? fillBulkWords(count === 1 ? words.value.actionTitleOne : words.value.actionTitle, { action: action.label, count });
});
const runSelectedAction = async (params: TableRecord | undefined, only?: string[]): Promise<ActionRunOutcome | undefined> => {
  const action = runAction.value;
  const precheck = runPrecheck.value;
  if (!(action && precheck)) return;
  const readyIds = precheck.ready.map((row) => row.id).filter((id) => !only || only.includes(id));
  const readyRows = runRows.value.filter((row) => readyIds.includes(rowIdOf(row)));
  const selectedIds = runRows.value.map(rowIdOf);
  const result = await action.handler({ ...actionContext.value, params, readyIds, readyRows });
  const results = bulkActionRowResults(readyIds, result);
  if (results?.some((entry) => !entry.success)) return { results };
  if (result && typeof result === "object" && result.success === false) {
    return { error: result.message ?? words.value.actionFailed };
  }
  applyResult(result, formatBulkFeedback(feedback.value.actionError, { action: action.label }), selectedIds);
  return;
};
const runCustom = (id: string): void => {
  const action = context.customBulkActions.value.find((item) => item.id === id);
  if (!action || customActionDisabled(action)) {
    return;
  }
  if (action.params || action.check) {
    runRows.value = [...context.selectedRows.value];
    runAction.value = action;
    return;
  }
  if (action.confirm) {
    confirmation.value = {
      ...action.confirm,
      color: action.color,
      execute: () => executeCustom(id),
    };
    return;
  }
  executeCustom(id).catch(reportError);
};
/** `closeOnError`: a failed delete clears the selection and closes the bar, unless its result says otherwise. */
const closeAfterError = (
  selectedIds: string[],
  result?: Pick<BulkActionResult, "clearSelection" | "closeMenu">
): void => {
  if (!context.closeOnError) return;
  if (result?.closeMenu !== false) dismissedSelectionKey.value = JSON.stringify([...selectedIds].sort());
  if ((result?.clearSelection ?? result?.closeMenu) !== false) clearSelectedIds(selectedIds);
};
const executeBulkDelete = async (
  selectedIds: string[],
  selectedRows: TableRecord[]
): Promise<void> => {
  if (isBusy.value || !canBulkDelete.value) {
    return;
  }
  pending.value = "delete";
  let shouldRefresh = true;
  try {
    if (context.onBulkDelete) {
      const result = await context.onBulkDelete(selectedRows);
      const counted = countedBulkFeedback(feedback.value.deletedOne, feedback.value.deletedMany, selectedIds.length);
      const done = Boolean(result) || context.showDefaultToastsForCustomHandlers === true;
      shouldRefresh = result !== undefined || done;
      const succeeded = applyResult(result, feedback.value.deleteError, selectedIds, {
        clearSelection: done,
        closeMenu: done,
      }, context.showDefaultToastsForCustomHandlers ? counted : undefined);
      if (!succeeded) closeAfterError(selectedIds, result || undefined);
    } else if (context.actions.value?.bulkDelete) {
      const result = await context.actions.value.bulkDelete(selectedIds);
      const succeeded = applyResult(
        result,
        feedback.value.deleteError,
        selectedIds,
        { clearSelection: true, closeMenu: true },
        countedBulkFeedback(
          feedback.value.deletedOne,
          feedback.value.deletedMany,
          selectedIds.length
        )
      );
      if (!succeeded) closeAfterError(selectedIds);
    } else if (context.actions.value?.delete) {
      const deleteRow = context.actions.value.delete;
      // Wait for every request before refreshing; a rejected request must not hide later successes.
      const results = await Promise.allSettled(
        selectedIds.map(async (id) => ({ id, result: await deleteRow(id, { row: { ...selectedRows.find(row => context.getRowId(row) === id) } }) }))
      );
      const completedIds: string[] = [];
      for (const result of results) {
        if (result.status === "fulfilled" && result.value.result.success) {
          completedIds.push(result.value.id);
        }
      }
      clearSelectedIds(completedIds);
      const failedCount = selectedIds.length - completedIds.length;
      if (failedCount) {
        throw new Error(
          formatBulkFeedback(feedback.value.notDeleted, {
            failed: failedCount,
            total: selectedIds.length,
          })
        );
      }
      context.status.value = {
        type: "success",
        message: countedBulkFeedback(
          feedback.value.deletedOne,
          feedback.value.deletedMany,
          selectedIds.length
        ),
      };
    }
  } catch (cause) {
    reportError(cause);
    closeAfterError(selectedIds);
  } finally {
    // Bulk endpoints can also partially mutate data before reporting an error.
    try {
      if (shouldRefresh) {
        await context.refresh();
      }
    } catch (cause) {
      reportError(cause);
    } finally {
      pending.value = undefined;
    }
  }
};
const requestBulkDelete = (): void => {
  if (isBusy.value || !canBulkDelete.value) {
    return;
  }
  const selectedIds = [...ids.value];
  const selectedRows = [...context.selectedRows.value];
  typedValue.value = "";
  confirmation.value = {
    title: appearance.value?.delete?.confirmTitle ?? countedBulkFeedback(
      feedback.value.deleteTitleOne,
      feedback.value.deleteTitleMany,
      selectedIds.length
    ),
    description: appearance.value?.delete?.confirmDescription ?? feedback.value.deleteDescription,
    confirmLabel: appearance.value?.delete?.confirmLabel ?? appearance.value?.delete?.label ?? translate("delete", "Delete"),
    color: appearance.value?.delete?.color,
    destructive: appearance.value?.delete?.variant !== "default",
    expected: deleteConfirmationValue(context.config.table.deleteConfirmation, { count: selectedIds.length }, typedLabels.value),
    execute: () => executeBulkDelete(selectedIds, selectedRows),
  };
  nextTick(() => typedField.value?.focus());
};
const confirmPendingAction = async (): Promise<void> => {
  if (!typedConfirmed.value) return;
  const request = confirmation.value;
  confirmation.value = undefined;
  try {
    await request?.execute();
  } catch (cause) {
    reportError(cause);
  }
};
const selectAllMatching = async (): Promise<void> => {
  if (isBusy.value) {
    return;
  }
  try {
    await context.selectAllMatching();
  } catch (cause) {
    reportError(cause);
  }
};
const bulkCopy = async (): Promise<void> => {
  if (!canBulkCopy.value || isBusy.value) {
    return;
  }
  pending.value = "copy";
  const selectedIds = [...ids.value];
  try {
    const result = context.onBulkCopy
      ? await context.onBulkCopy(context.selectedRows.value)
      : await context.actions.value?.bulkCopy?.(selectedIds);
    applyResult(result, feedback.value.copyError, selectedIds);
    if (!context.onBulkCopy) {
      await context.refresh();
    }
  } catch (cause) {
    reportError(cause);
  } finally {
    pending.value = undefined;
  }
};
const bulkEdit = async (): Promise<void> => {
  if (!canBulkEdit.value || isBusy.value) {
    return;
  }
  if (context.onBulkEdit) {
    pending.value = "edit";
    const selectedIds = [...ids.value];
    try {
      // The application owns its edit form and any later persistence or refresh.
      const result = await context.onBulkEdit(context.selectedRows.value);
      applyResult(result, feedback.value.editError, selectedIds);
    } catch (cause) {
      reportError(cause);
    } finally {
      pending.value = undefined;
    }
    return;
  }
  const mode =
    context.config.form?.bulkEditMode ??
    (context.getFormConfig ? "catalogue" : "json");
  if (mode === "catalogue") {
    const rows = context.selectedRows.value;
    if (!rows.length || rows.length !== ids.value.length) {
      context.status.value = { type: "error", message: translate("bulkEditDenied", "These rows can no longer be edited.") };
      return;
    }
    const formTypes = new Set(
      rows.map(
        (row) =>
          context.config.form?.resolveEditFormType?.(row) ??
          context.config.form?.editFormType ??
          context.formType ??
          context.tableType ??
          context.config.id
      )
    );
    if (formTypes.size !== 1) {
      context.status.value = {
        type: "error",
        message: translate(
          "bulkMixedForms",
          "Select rows with the same edit form."
        ),
      };
      return;
    }
    context.form.value = {
      open: true,
      returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : undefined,
      mode: "edit",
      row: commonBulkValues(rows),
      formType: [...formTypes][0],
      bulk: {
        ids: [...ids.value],
        rows: cloneFormValue(rows),
        completed: clearSelectedIds,
      },
    };
    return;
  }
  editValue.value = "{}";
  editError.value = undefined;
  editOpen.value = true;
};
const applyBulkEdit = async (): Promise<void> => {
  if (isBusy.value || !canBulkEdit.value || !editOpen.value) {
    return;
  }
  let patch: TableRecord;
  try {
    patch = parseBulkEditPatch(editValue.value);
  } catch {
    editError.value = "Enter a valid JSON object.";
    return;
  }
  editError.value = undefined;
  pending.value = "edit";
  const selectedIds = [...ids.value];
  try {
    const result = await context.actions.value?.bulkUpdate?.(
      selectedIds,
      patch
    );
    if (applyResult(result, "Bulk update failed", selectedIds)) {
      editOpen.value = false;
      await context.refresh();
    } else {
      editError.value = context.status.value?.message;
    }
  } catch (cause) {
    reportError(cause);
    editError.value = context.status.value?.message;
  } finally {
    pending.value = undefined;
  }
};
const bulkExport = async (): Promise<void> => {
  if (isBusy.value || !context.config.table.bulkExport) {
    return;
  }
  pending.value = "export";
  const selectedIds = [...ids.value];
  try {
    if (context.onBulkExport) {
      applyResult(
        await context.onBulkExport(context.selectedRows.value),
        "Bulk export failed",
        selectedIds
      );
      return;
    }
    // The Export screen offers format, columns and values for the selection.
    if (context.config.table.export) {
      context.optionsRequest.value = { view: "export" };
      applyResult(
        { success: true, clearSelection: false, closeMenu: true },
        "Bulk export failed",
        selectedIds
      );
      return;
    }
    downloadCsv(
      context.selectedRows.value,
      exportColumns(context.config.columns.definitions, context.state.visibility.value, context.state.order.value),
      `${context.config.id}-selection`,
      context.config.table.exportCsvSeparator
    );
    applyResult(
      { success: true, clearSelection: false, closeMenu: true },
      "Bulk export failed",
      selectedIds
    );
  } catch (cause) {
    reportError(cause);
  } finally {
    pending.value = undefined;
  }
};
</script>

<template>
  <div
    v-if="dismissedSelectionKey !== selectionKey"
    class="yayaw-bulk-menu-wrapper"
    :data-position="positionMode"
    :style="wrapperStyle"
  >
    <div
      class="yayaw-bulk-bar"
      data-slot="bulk-actions-bar"
      role="toolbar"
      :aria-label="translate('actions', 'Bulk actions')"
    >
      <div class="yayaw-bulk-count">
        <span class="yayaw-bulk-count-dot" aria-hidden="true" />
        <strong
          >{{ ids.length }} {{ context.translations.value.selected }}</strong
        >
      </div>

      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content
        :label="selectAllLabel"
      >
        <button
          v-if="
            context.config.table.enableMultiRowSelection &&
            context.matchingRowCount.value > ids.length
          "
          type="button"
          class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.selectAll?.variant === 'destructive' }"
          :style="{ color: appearance?.selectAll?.color }"
          :disabled="isBusy || selectAllLimited"
          :aria-label="selectAllLabel"
          @click="selectAllMatching"
        >
          <LoaderCircle
            v-if="context.isSelectingAll.value"
            :size="20"
            class="yayaw-spin"
            aria-hidden="true"
          />
          <component :is="appearance?.selectAll?.icon ?? CheckCheck" v-else :size="20" aria-hidden="true" />
          <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ selectAllLabel }}</span>
        </button>
      </TableTooltip>

      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content
        v-if="context.config.table.bulkExport"
        :label="appearance?.export?.label ?? translate('export', 'Export')"
      >
        <button
          type="button"
          class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.export?.variant === 'destructive' }"
          :style="{ color: appearance?.export?.color }"
          :disabled="isBusy"
          :aria-label="appearance?.export?.label ?? translate('export', 'Export')"
          @click="bulkExport"
        >
          <component :is="appearance?.export?.icon ?? Download" :size="20" aria-hidden="true" />
          <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ appearance?.export?.label ?? translate('export', 'Export') }}</span>
        </button>
      </TableTooltip>

      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content v-if="canBulkEdit" :label="appearance?.edit?.label ?? translate('bulkEdit', 'Bulk edit')">
        <button
          type="button"
          class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.edit?.variant === 'destructive' }"
          :style="{ color: appearance?.edit?.color }"
          :disabled="isBusy"
          :aria-label="appearance?.edit?.label ?? translate('bulkEdit', 'Bulk edit')"
          @click="bulkEdit"
        >
          <component :is="appearance?.edit?.icon ?? Pencil" :size="20" aria-hidden="true" />
          <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ appearance?.edit?.label ?? translate('bulkEdit', 'Bulk edit') }}</span>
        </button>
      </TableTooltip>

      <template v-if="canBulkTag && context.tags">
        <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content :label="appearance?.addTags?.label ?? context.tags.labels.value.addTags">
          <button
            type="button"
            class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.addTags?.variant === 'destructive' }"
          :style="{ color: appearance?.addTags?.color }"
            :disabled="isBusy"
            :aria-label="appearance?.addTags?.label ?? context.tags.labels.value.addTags"
            @click="openBulkTags('add')"
          >
            <component :is="appearance?.addTags?.icon ?? BadgePlus" :size="20" aria-hidden="true" />
            <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ appearance?.addTags?.label ?? context.tags.labels.value.addTags }}</span>
        </button>
        </TableTooltip>
        <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content :label="appearance?.removeTags?.label ?? context.tags.labels.value.removeTags">
          <button
            type="button"
            class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.removeTags?.variant === 'destructive' }"
          :style="{ color: appearance?.removeTags?.color }"
            :disabled="isBusy"
            :aria-label="appearance?.removeTags?.label ?? context.tags.labels.value.removeTags"
            @click="openBulkTags('remove')"
          >
            <component :is="appearance?.removeTags?.icon ?? BadgeMinus" :size="20" aria-hidden="true" />
            <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ appearance?.removeTags?.label ?? context.tags.labels.value.removeTags }}</span>
        </button>
        </TableTooltip>
      </template>

      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content v-if="canBulkCopy" :label="appearance?.copy?.label ?? translate('copy', 'Copy')">
        <button
          type="button"
          class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.copy?.variant === 'destructive' }"
          :style="{ color: appearance?.copy?.color }"
          :disabled="isBusy"
          :aria-label="appearance?.copy?.label ?? translate('copy', 'Copy')"
          @click="bulkCopy"
        >
          <component :is="appearance?.copy?.icon ?? Copy" :size="20" aria-hidden="true" />
          <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ appearance?.copy?.label ?? translate('copy', 'Copy') }}</span>
        </button>
      </TableTooltip>

      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content
        v-for="action in context.customBulkActions.value"
        :key="action.id"
        :label="action.label"
      >
        <button
          type="button"
          class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': action.variant === 'danger' }"
          :style="{ color: action.color }"
          :disabled="customActionDisabled(action)"
          :aria-label="action.label"
          @click="runCustom(action.id)"
        >
          <LoaderCircle
            v-if="pending === action.id"
            :size="20"
            class="yayaw-spin"
            aria-hidden="true"
          />
          <component
            :is="action.icon"
            v-else-if="action.icon"
            :size="20"
            aria-hidden="true"
          />
          <span v-else class="yayaw-bulk-action-fallback" aria-hidden="true">
            {{ action.label.slice(0, 1) }}
          </span>
          <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ action.label }}</span>
        </button>
      </TableTooltip>

      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content v-if="canBulkDelete" :label="appearance?.delete?.label ?? translate('delete', 'Delete')">
        <button
          type="button"
          class="yayaw-bulk-action-tab"
          :class="{ 'yayaw-bulk-action-danger': appearance?.delete?.variant !== 'default' }"
          :style="{ color: appearance?.delete?.color }"
          :disabled="isBusy"
          :aria-label="appearance?.delete?.label ?? translate('delete', 'Delete')"
          @click="requestBulkDelete"
        >
          <component :is="appearance?.delete?.icon ?? Trash2" :size="20" aria-hidden="true" />
          <span class="yayaw-bulk-action-label" data-bulk-action-label="">{{ appearance?.delete?.label ?? translate('delete', 'Delete') }}</span>
        </button>
      </TableTooltip>

      <span class="yayaw-bulk-divider" aria-hidden="true" />
      <TableTooltip :delay-duration="BULK_ACTION_TOOLTIP_DELAY_MS" disable-hoverable-content :label="translate('cancel', 'Clear selection')">
        <button
          type="button"
          class="yayaw-bulk-action-tab"
          :disabled="isBusy"
          :aria-label="translate('cancel', 'Clear selection')"
          @click="context.clearSelection"
        >
          <X :size="12" aria-hidden="true" />
        </button>
      </TableTooltip>
    </div>
  </div>

  <ActionRunDialog
    v-if="runAction && runPrecheck"
    :title="runTitle"
    :description="runAction.confirm?.description"
    :confirm-label="runAction.confirm?.confirmLabel"
    :destructive="runAction.variant === 'danger'"
    :params="runAction.params ? { ...runAction.params, defaultValues: runDefaults } : undefined"
    :precheck="runPrecheck"
    :locale="context.locale"
    :words="words"
    :run="runSelectedAction"
    @close="runAction = undefined"
  />

  <BulkTagsDialog v-if="context.tags" :mode="tagMode" :rows="tagRows" @close="closeBulkTags" />

  <div
    v-if="confirmation"
    class="yayaw-dialog-backdrop"
    @mousedown.self="confirmation = undefined"
  >
    <section
      class="yayaw-form-surface yayaw-confirm-surface"
      data-presentation="modal"
      role="alertdialog"
      aria-modal="true"
      :aria-label="confirmation.title"
    >
      <header class="yayaw-form-header">
        <div>
          <h3>{{ confirmation.title }}</h3>
          <p v-if="confirmation.description">{{ confirmation.description }}</p>
        </div>
      </header>
      <div class="yayaw-confirm-body">
        <TypedConfirmation
          v-if="confirmation.expected !== undefined"
          ref="typedField"
          v-model="typedValue"
          :expected="confirmation.expected"
          :labels="typedLabels"
          :confirmation="context.config.table.deleteConfirmation"
          @submit="confirmPendingAction"
        />
        <button
          type="button"
          class="yayaw-button yayaw-button-outline"
          @click="confirmation = undefined"
        >
          {{ translate("cancel", "Cancel") }}
        </button>
        <button
          type="button"
          class="yayaw-button"
          :class="{ 'yayaw-button-danger': !confirmation.color && confirmation.destructive !== false, 'yayaw-button-outline': confirmation.color }"
          :style="{ color: confirmation.color }"
          :disabled="!typedConfirmed"
          @click="confirmPendingAction"
        >
          {{ confirmation.confirmLabel ?? translate("confirm", "Confirm") }}
        </button>
      </div>
    </section>
  </div>

  <div
    v-if="editOpen"
    class="yayaw-dialog-backdrop"
    @mousedown.self="!isBusy && (editOpen = false)"
  >
    <section
      class="yayaw-form-surface yayaw-confirm-surface"
      data-presentation="modal"
      role="dialog"
      aria-modal="true"
      :aria-label="translate('bulkEdit', 'Bulk edit')"
    >
      <header class="yayaw-form-header">
        <div>
          <h3>{{ translate("bulkEdit", "Bulk edit") }}</h3>
          <p>{{ formatBulkFeedback(feedback.editJsonHint, { count: ids.length }) }}</p>
        </div>
      </header>
      <div class="yayaw-confirm-body yayaw-bulk-editor">
        <textarea
          v-model="editValue"
          :disabled="isBusy"
          class="yayaw-textarea yayaw-json-editor"
          rows="8"
          aria-label="JSON fields"
        />
        <p v-if="editError" class="yayaw-field-error" role="alert">
          {{ editError }}
        </p>
        <div class="yayaw-form-footer">
          <button
            type="button"
            class="yayaw-button yayaw-button-outline"
            :disabled="isBusy"
            @click="editOpen = false"
          >
            {{ translate("cancel", "Cancel") }}
          </button>
          <button
            type="button"
            class="yayaw-button"
            :disabled="isBusy"
            @click="applyBulkEdit"
          >
            {{ translate("confirm", "Apply") }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
