import type { FieldValues, FormConfigContext, FormConfigMode } from "../types";

export function resolveFormConfigMode(
  mode: "create" | "update"
): FormConfigMode {
  return mode === "update" ? "edit" : "create";
}

export function createFormConfigContext<
  TFieldValues extends FieldValues = FieldValues,
>({
  formType,
  initialData,
  locale,
  mode,
  tableId,
  tableType,
  translations,
  values,
}: {
  formType: string;
  initialData?: Partial<TFieldValues>;
  locale?: string;
  mode: "create" | "update";
  tableId?: string;
  tableType?: string;
  translations?: FormConfigContext["translations"];
  values?: Partial<TFieldValues>;
}): FormConfigContext<TFieldValues> {
  const resolvedTableId = tableId || tableType || formType;
  const resolvedTableType = tableType || tableId || formType;

  return {
    formType,
    initialData,
    ...(locale ? { locale } : {}),
    ...(translations ? { translations } : {}),
    mode: resolveFormConfigMode(mode),
    row:
      mode === "update" && initialData
        ? (initialData as Record<string, unknown>)
        : undefined,
    tableId: resolvedTableId,
    tableType: resolvedTableType,
    values,
  };
}
