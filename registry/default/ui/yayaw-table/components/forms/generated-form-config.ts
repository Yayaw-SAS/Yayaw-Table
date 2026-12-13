import {
  type DataTypeColumn,
  generateDataTypeFields,
} from "../../utils/table-contracts";
import type { AnyFieldDefinition, FormConfig } from "./types";

/** Each generated field sits in its column's `group` section. */
export function withColumnSections<T extends { name: string }>(
  fields: T[],
  columns: readonly DataTypeColumn[]
): T[] {
  const groups = new Map<string, string>();
  for (const column of columns) {
    const group = (column as { group?: unknown }).group;
    if (typeof group === "string" && group) {
      const key =
        typeof column.accessorKey === "string" ? column.accessorKey : column.id;
      groups.set(key, group);
    }
  }
  return groups.size
    ? fields.map((field) =>
        groups.has(field.name)
          ? { ...field, section: groups.get(field.name) }
          : field
      )
    : fields;
}

/** A catalogue may override generated fields with validation or a custom renderer. */
export function generateFormConfig(
  id: string,
  columns: DataTypeColumn[],
  row?: Record<string, unknown>,
  rows: Record<string, unknown>[] = []
): FormConfig {
  return {
    id,
    fields: withColumnSections(
      generateDataTypeFields(columns, row, rows) as AnyFieldDefinition[],
      columns
    ),
    defaultValues: {},
  };
}
