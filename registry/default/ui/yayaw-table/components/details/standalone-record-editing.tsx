"use client";

import { QueryClient, QueryClientContext } from "@tanstack/react-query";
import { type ReactNode, useContext, useMemo, useState } from "react";
import type { ColumnDefinition } from "../../config/helpers";
import {
  defaultTranslations,
  TableProvider,
  useOptionalTranslations,
} from "../../providers/table-provider";
import type { DataTableTranslations } from "../../types/translations";
import {
  type DetailField,
  type DetailRecord,
  detailFieldName,
  detailInPage,
  detailLabels,
  detailLayout,
  detailTitle,
  type RecordDetailsConfig,
} from "../../utils/record-details";
import { useFormCatalogue } from "../forms/hooks/use-form-catalogue";
import { RecordForm, type RecordFormResult } from "../forms/record-form";
import type {
  FieldValues,
  FormConfig,
  FormConfigContext,
} from "../forms/types";
import type { DetailFieldEditorDone } from "./record-details";
import { formEditsField, RecordFieldEditor } from "./record-field-editor";

/** A form for a record shown outside a table: fixed, or built from the edited values. */
export type RecordDetailsForm =
  | FormConfig
  | ((context: FormConfigContext) => FormConfig);

/** Saves some values of a record shown outside a table. */
export type RecordSavePatch = (
  patch: FieldValues,
  row: DetailRecord
) => RecordFormResult | Promise<RecordFormResult>;

/** What a record needs to be edited outside a table. */
export interface StandaloneRecordEditingProps {
  form: RecordDetailsForm;
  onSavePatch: RecordSavePatch;
  onSaved?: (patch: FieldValues, row: DetailRecord) => unknown;
  translations?: DataTableTranslations;
  queryClient?: QueryClient;
  row: DetailRecord;
  config: RecordDetailsConfig;
  columns: ColumnDefinition[];
  locale: string;
  children: (editing: StandaloneRecordEditor) => ReactNode;
}

/** The editing props `RecordDetails` receives from its own form. */
export interface StandaloneRecordEditor {
  canEditField: (field: DetailField) => boolean;
  editor?: ReactNode;
  editorBusy: boolean;
  fieldEditor: (field: DetailField, done: DetailFieldEditorDone) => ReactNode;
  onEdit: (row: DetailRecord) => void;
}

const RECORD = "record";

/** The record's form and `onSavePatch`, served to the same editors as in a table. */
export function StandaloneRecordEditing(props: StandaloneRecordEditingProps) {
  const { form, onSavePatch, row } = props;
  const provided = useOptionalTranslations();
  // Outside a table, the app's client (or a private one) serves the lookups.
  const surrounding = useContext(QueryClientContext);
  const [ownClient] = useState(
    () => props.queryClient ?? surrounding ?? new QueryClient()
  );
  const actions = useMemo(
    () => ({
      update: async (_id: string, patch: FieldValues) =>
        (await onSavePatch(patch, row)) ?? { success: true },
    }),
    [onSavePatch, row]
  );
  return (
    <TableProvider
      getFormConfig={
        ((_type: string, context?: FormConfigContext) =>
          typeof form === "function"
            ? form(context ?? ({} as FormConfigContext))
            : form) as never
      }
      getTableActions={() => actions as never}
      locale={props.locale}
      queryClient={props.queryClient ?? ownClient}
      tableId={RECORD}
      translations={
        props.translations ?? provided?.translations ?? defaultTranslations
      }
    >
      <StandaloneEditors {...props} />
    </TableProvider>
  );
}

function StandaloneEditors({
  children,
  columns,
  config,
  form,
  locale,
  onSavePatch,
  onSaved,
  row,
}: StandaloneRecordEditingProps) {
  const [editingAll, setEditingAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const formType = typeof form === "function" ? RECORD : form.id;
  // The editors read a record by its id; a host record may have none.
  const record = useMemo<FieldValues>(
    () => (row.id == null && row._id == null ? { ...row, id: RECORD } : row),
    [row]
  );
  const fieldForm = useFormCatalogue<FieldValues>({
    enabled: false,
    formType,
    initialData: record,
    mode: "update",
    tableId: RECORD,
    tableType: RECORD,
  });
  const labels = detailLabels(locale, config.labels);
  const save = async (values: FieldValues): Promise<RecordFormResult> => {
    setBusy(true);
    try {
      const result = await onSavePatch(values, row);
      if (!result || (result.success && !result.uncertain)) {
        await onSaved?.(values, row);
      }
      return result;
    } finally {
      setBusy(false);
    }
  };
  const editor = editingAll ? (
    <RecordForm
      config={(context) =>
        followDetailSections(
          typeof form === "function" ? form(context) : form,
          config,
          columns,
          row,
          labels.details
        )
      }
      embedded
      initialValues={row as FieldValues}
      locale={locale}
      mode="edit"
      onCancel={() => setEditingAll(false)}
      onSaved={() => setEditingAll(false)}
      onSavePatch={save}
      onSubmit={save}
      title={
        detailInPage(config)
          ? labels.editAll
          : detailTitle(config, row, labels.record)
      }
    />
  ) : undefined;
  return children({
    canEditField: (field) => formEditsField(fieldForm.fields, field),
    editor,
    editorBusy: busy,
    fieldEditor: (field, done) => (
      <RecordFieldEditor
        done={done}
        field={field}
        formType={formType}
        labels={labels}
        onSaved={(patch) => onSaved?.(patch, row)}
        row={record}
        tableId={RECORD}
        tableType={RECORD}
      />
    ),
    onEdit: () => setEditingAll(true),
  });
}

/** The whole form follows the details' sections when it declares none, as the table's does. */
function followDetailSections(
  form: FormConfig,
  config: RecordDetailsConfig,
  columns: ColumnDefinition[],
  row: DetailRecord,
  detailsLabel: string
): FormConfig {
  if (
    form.sections?.length ||
    form.blocks ||
    form.fields.some((field) => field.section)
  ) {
    return form;
  }
  const names = new Set(form.fields.map((field) => String(field.name)));
  const sections = detailLayout(config, columns, row, detailsLabel).flatMap(
    (item) => {
      if (item.kind !== "fields") {
        return [];
      }
      const fields = item.section.fields
        .map(detailFieldName)
        .filter((name) => names.delete(name));
      return fields.length
        ? [{ id: item.section.id, title: item.section.title, fields }]
        : [];
    }
  );
  if (!sections.length) {
    return form;
  }
  return {
    ...form,
    sections: names.size
      ? [...sections, { id: "__rest", fields: [...names] }]
      : sections,
  } as FormConfig;
}
