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
