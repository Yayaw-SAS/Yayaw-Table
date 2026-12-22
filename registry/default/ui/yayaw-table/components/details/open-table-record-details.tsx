"use client";

import { useAtom } from "jotai";
import { lazy, Suspense, useState } from "react";
import type { TableCatalogueConfig } from "../../hooks/use-table-config";
import { usePlanningState } from "../../planning/react";
import { useLocale, useTableActions } from "../../providers/table-provider";
import {
  type DetailRecord,
  type DetailRevertHandler,
  detailFieldName,
  detailLabels,
  detailLayout,
  detailTitle,
  type RecordDetailsConfig,
} from "../../utils/record-details";
import {
  catalogueFormAtom,
  closeForm,
  openUpdateForm,
} from "../forms/atoms/catalogue-form-atoms";
import { useFormCatalogue } from "../forms/hooks/use-form-catalogue";
import type { FieldValues } from "../forms/types";
import { RecordDetails } from "./record-details";
import { formEditsField, RecordFieldEditor } from "./record-field-editor";

const CatalogueForm = lazy(() =>
  import("../forms/catalogue-form").then((module) => ({
    default: module.CatalogueForm,
  }))
);

/** An open record: consultation, values edited in place, and the edit form. */
export function OpenTableRecordDetails({
  row,
  details,
  rows,
  tableConfig,
  tableType,
  tableId,
  formType,
  getRowId,
  onClose,
  onRefresh,
  onRevertActivity,
}: {
  row: DetailRecord;
  details: RecordDetailsConfig;
  rows: DetailRecord[];
  tableConfig: TableCatalogueConfig;
  tableType: string;
  tableId: string;
  formType: string;
  getRowId?: (row: DetailRecord) => string;
  onClose: () => void;
  onRefresh: () => Promise<unknown>;
  onRevertActivity?: DetailRevertHandler;
}) {
  const [formState, setFormState] = useAtom(catalogueFormAtom);
  const [editorBusy, setEditorBusy] = useState(false);
  const editing =
    formState.isOpen &&
    formState.surfaceOwner === "details" &&
    formState.tableId === tableId;
  const locale = useLocale();
  const { session: planningSession } = usePlanningState();
  const getActions = useTableActions();
  const actions = getActions?.(tableType);
  const idOf = (item: DetailRecord) => getRowId?.(item) ?? String(item.id);
  const current = rows.find((item) => idOf(item) === idOf(row)) ?? row;
  const editFormType =
    tableConfig.form?.resolveEditFormType?.(current) ??
    tableConfig.form?.editFormType ??
    formType;
  // The edit form's fields tell which values edit in place.
  const fieldForm = useFormCatalogue<FieldValues>({
    enabled: false,
    formType: editFormType,
    initialData: current as FieldValues,
    mode: "update",
    tableId,
    tableType,
  });
  const canEdit =
    tableConfig.table.allowEdit &&
    Boolean(actions?.update) &&
    tableConfig.table.canEditRow?.(current) !== false;
  const canDelete =
    tableConfig.table.allowDelete &&
    Boolean(actions?.delete) &&
    tableConfig.table.canDeleteRow?.(current) !== false;
  const labels = detailLabels(locale, details.labels);
  const recordTitle = detailTitle(details, current, labels.record);
  const layoutSections = detailLayout(
    details,
    tableConfig.columns.definitions,
    current,
    labels.details
  ).flatMap((item) =>
    item.kind === "fields"
      ? [
          {
            id: item.section.id,
            title: item.section.title,
            fields: item.section.fields.map(detailFieldName),
          },
        ]
      : []
  );
  const inPlace = canEdit && details.editMode !== "form" && !editing;
  const edit = (item: DetailRecord) => {
    if (!canEdit) {
      return;
    }
    const type =
      tableConfig.form?.resolveEditFormType?.(item) ??
      tableConfig.form?.editFormType ??
      formType;
    setFormState({
      ...openUpdateForm(
        type,
        tableId,
        item,
        async () => {
          await onRefresh();
        },
        tableType
      ),
      surfaceOwner: "details",
    });
  };
  const remove = async (item: DetailRecord) => {
    if (!(canDelete && actions?.delete)) {
      return { success: false };
    }
    return await actions.delete(idOf(item));
  };
  return (
    <RecordDetails
      canEditField={(field) => formEditsField(fieldForm.fields, field)}
      columns={tableConfig.columns.definitions}
      config={{
        ...details,
        presentation: tableConfig.presentation ?? details.presentation,
        deleteConfirmation:
          details.deleteConfirmation ?? tableConfig.table.deleteConfirmation,
      }}
      editor={
        editing ? (
          <Suspense
            fallback={
              <output className="yayaw-record-body">
                {locale.startsWith("fr") ? "Chargement…" : "Loading…"}
              </output>
            }
          >
            <CatalogueForm
              embedded
              layoutSections={layoutSections}
              onBusyChange={setEditorBusy}
              title={recordTitle}
            />
          </Suspense>
        ) : undefined
      }
      editorBusy={editorBusy}
      fieldEditor={
        inPlace
          ? (field, done) => (
              <RecordFieldEditor
                done={done}
                field={field}
                formType={editFormType}
                labels={labels}
                onSaved={() => onRefresh()}
                row={current}
                tableId={tableId}
                tableType={tableType}
              />
            )
          : undefined
      }
      key={idOf(current)}
      locale={locale}
      onClose={() => {
        if (editorBusy) {
          return;
        }
        if (editing) {
          setFormState(closeForm());
        }
        onClose();
      }}
      onDelete={canDelete ? remove : undefined}
      onDeleted={async () => {
        await onRefresh();
      }}
      onEdit={canEdit ? edit : undefined}
      onPlanning={
        planningSession
          ? (item) =>
              planningSession.open({
                source: planningSession.config.sourceId,
                id: idOf(item),
              })
          : undefined
      }
      onRevertActivity={onRevertActivity}
      onReverted={async () => {
        await onRefresh();
      }}
      row={current}
    />
  );
}
