import type { RecordFormResult } from "../components/forms/RecordForm.vue";
import type { TableContextValue } from "../context";
import { translateFormConfig } from "../form-runtime";
import { type DetailField, detailFieldName } from "../record-details";
import { generateDataTypeFields } from "../table-contracts";
import type {
  FormConfig,
  FormFieldContext,
  FormFieldDefinition,
  TableRecord,
} from "../types";

/** The form type that edits this record (as the table's edit form resolves it). */
export function recordEditFormType(
  context: TableContextValue,
  row: TableRecord
): string {
  return (
    context.config.form?.resolveEditFormType?.(row) ??
    context.config.form?.editFormType ??
    context.formType ??
    context.tableType ??
    context.config.id
  );
}

/** The edit form of a record: the host's form, or the one generated from the columns. */
export function recordEditForm(
  context: TableContextValue,
  formType: string,
  formContext: FormFieldContext
): FormConfig {
  return translateFormConfig(
    context.getFormConfig?.(formType, formContext) ?? {
      id: formType,
      fields: generateDataTypeFields(
        context.config.columns.definitions,
        formContext.values
      ) as FormFieldDefinition[],
    }
  );
}

/** A plain edit context of a record, for reading its form outside a form surface. */
export function recordFormContext(
  context: TableContextValue,
  row: TableRecord,
  values: TableRecord = row
): FormFieldContext & { formType: string } {
  const formType = recordEditFormType(context, row);
  return {
    formType,
    initialData: row,
    locale: context.locale,
    mode: "edit",
    row,
    tableId: context.config.id,
    tableType: context.tableType ?? context.config.id,
    values,
    setFieldValue: () => undefined,
    touchField: () => undefined,
    translations: context.translations.value,
  };
}

/** Whether the table's form edits a record field (present, not read only nor computed). */
export function formEditsField(
  fields: readonly FormFieldDefinition[],
  field: DetailField
): boolean {
  const name = detailFieldName(field);
  const formField = fields.find((item) => item.name === name) as
    | (FormFieldDefinition & {
        compute?: unknown;
        disabled?: unknown;
        hidden?: unknown;
      })
    | undefined;
  return Boolean(
    formField &&
      !formField.readOnly &&
      !formField.compute &&
      formField.disabled !== true &&
      formField.hidden !== true
  );
}

/** Where a value edited in place comes from and how it is saved. */
export interface RecordEditSource {
  formContext: (
    row: TableRecord,
    values?: TableRecord
  ) => FormFieldContext & { formType: string };
  form: (context: FormFieldContext & { formType: string }) => FormConfig;
  patch: (row: TableRecord, patch: TableRecord) => unknown;
  /** Runs after a saved patch, and after its undo. */
  saved: (row: TableRecord, patch: TableRecord) => unknown;
}

/** The table's edit form and its `update` action. */
export const tableEditSource = (
  context: TableContextValue
): RecordEditSource => ({
  formContext: (row, values) => recordFormContext(context, row, values),
  form: (formContext) =>
    recordEditForm(context, formContext.formType, formContext),
  patch: (row, patch) =>
    context.actions.value?.update?.(context.getRowId(row), patch, {
      row: { ...row },
    }),
  saved: () => context.refresh(),
});

/** A form for a record shown outside a table: fixed, or built from the edited values. */
export type RecordDetailsForm =
  | FormConfig
  | ((context: FormFieldContext) => FormConfig);

/** Saves some values of a record shown outside a table. */
export type RecordSavePatch = (
  patch: TableRecord,
  row: TableRecord
) => RecordFormResult | Promise<RecordFormResult>;

/** The host's form and `savePatch`, for a record shown outside a table. */
export function standaloneEditSource(input: {
  form: RecordDetailsForm;
  savePatch: RecordSavePatch;
  saved: (patch: TableRecord, row: TableRecord) => unknown;
  locale: string;
  translations?: Record<string, unknown>;
}): RecordEditSource {
  const id = typeof input.form === "function" ? "record" : input.form.id;
  return {
    formContext: (row, values = row) => ({
      formType: id,
      initialData: row,
      locale: input.locale,
      mode: "edit",
      row,
      tableId: id,
      tableType: id,
      values,
      setFieldValue: () => undefined,
      touchField: () => undefined,
      translations: input.translations as never,
    }),
    form: (context) =>
      translateFormConfig(
        typeof input.form === "function" ? input.form(context) : input.form
      ),
    patch: (row, patch) => input.savePatch(patch, row),
    saved: (row, patch) => input.saved(patch, row),
  };
}
