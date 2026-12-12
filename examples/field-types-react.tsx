"use client";

import { useMemo, useState } from "react";
import { DataTable } from "../src/components/ui/yayaw-table/components/data-table";
import { defineTableConfig } from "../src/components/ui/yayaw-table/config/helpers";
import type { TableActions } from "../src/components/ui/yayaw-table/providers/table-provider";
import {
  createFieldTypeActions,
  fieldTypeColumns,
  fieldTypeLabels,
  fieldTypeRows,
  fieldTypesForm,
  fieldTypesLocale,
  fieldTypeTableOptions,
} from "./field-types";

/**
 * Every field type in one table (`?example=field-types`, `&locale=fr`):
 * cells, inline editing, the record form and bulk editing share one
 * declaration. `e2e/field-types.spec.ts` checks both editions.
 */
export function FieldTypesExample() {
  const locale = fieldTypesLocale(window.location.search);
  const labels = fieldTypeLabels(locale);
  const [rows, setRows] = useState(fieldTypeRows);
  const columns = useMemo(() => fieldTypeColumns(locale), [locale]);
  const config = useMemo(
    () =>
      defineTableConfig({
        id: "field-types",
        columns: {
          definitions: columns,
          order: columns.map((column) => column.id),
          visible: columns.map((column) => column.id),
          mandatory: ["name"],
        },
        table: fieldTypeTableOptions,
        translations: {
          namespace: "field-types",
          keys: { title: labels.title },
        },
      }),
    [columns, labels.title]
  );
  const form = useMemo(() => fieldTypesForm(locale), [locale]);
  const actions = useMemo(
    () => createFieldTypeActions(setRows) as unknown as TableActions,
    []
  );
  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <h1 className="font-semibold text-2xl">{labels.title}</h1>
      <DataTable
        getFormConfig={() => form as never}
        getRowId={(row) => String(row.id)}
        getTableActions={() => actions}
        getTableConfig={() => config}
        initialData={fieldTypeRows()}
        initialPageCount={1}
        initialRowCount={rows.length}
        locale={locale}
        tableType={config.id}
      />
      <pre
        className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs"
        data-field-types-rows=""
      >
        {JSON.stringify(rows, null, 2)}
      </pre>
    </main>
  );
}
