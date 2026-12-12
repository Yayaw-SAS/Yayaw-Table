"use client";

import { useRef, useState } from "react";
import { DataTable } from "../src/components/ui/yayaw-table/components/data-table";
import {
  defineTableConfig,
  type InlineCustomEditorProps,
} from "../src/components/ui/yayaw-table/config/helpers";
import type { TableActions } from "../src/components/ui/yayaw-table/providers/table-provider";
import { dataTypeColumns, dataTypeRows } from "./data-types";

const RATINGS = [1, 2, 3, 4, 5];

/** A custom type edited in the cell's panel with the column's own editor. */
function RatingEditor({
  value,
  label,
  onChange,
  onCommit,
}: InlineCustomEditorProps) {
  return (
    <fieldset className="flex gap-1 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      {RATINGS.map((rating) => (
        <button
          aria-pressed={value === rating}
          className="rounded-md border px-2 py-1 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          key={rating}
          onClick={() => {
            onChange(rating);
            onCommit(rating);
          }}
          type="button"
        >
          {"★".repeat(rating)}
        </button>
      ))}
    </fieldset>
  );
}

const columns = [
  ...dataTypeColumns,
  {
    id: "rating",
    header: "Rating (custom editor)",
    type: "number" as const,
    inlineEdit: { enabled: true, component: RatingEditor },
  },
];

const config = defineTableConfig({
  id: "data-types",
  columns: {
    definitions: columns,
    visible: columns.map((column) => column.id),
    order: columns.map((column) => column.id),
    mandatory: [],
  },
  table: {
    allowInlineEdit: true,
    inlineEdit: { enabled: true },
    allowCreate: true,
    allowEdit: true,
    syncUrl: false,
  },
  translations: {
    namespace: "data-types",
    keys: {
      title: "Declare each type once",
      description:
        "Cells, inline editing, filters and generated forms share the same declaration.",
    },
  },
});

/** Mount inside the application's NuqsAdapter. No form catalogue is needed. */
export function DataTypesExample() {
  const [rows, setRows] = useState<Record<string, unknown>[]>(() =>
    dataTypeRows.map((row, index) => ({ ...row, rating: index + 2 }))
  );
  const current = useRef(rows);
  current.current = rows;
  const actions: TableActions = {
    list: async () => ({
      data: current.current,
      meta: { pageCount: 1, totalCount: current.current.length },
    }),
    create: (values) => {
      current.current = [
        ...current.current,
        { ...values, id: crypto.randomUUID() },
      ];
      setRows(current.current);
      return Promise.resolve({ success: true });
    },
    update: (id, values) => {
      current.current = current.current.map((row) =>
        row.id === id ? { ...row, ...values } : row
      );
      setRows(current.current);
      return Promise.resolve({ success: true });
    },
  };
  return (
    <section>
      <DataTable
        getTableActions={() => actions}
        getTableConfig={() => config}
        initialData={rows}
        initialPageCount={1}
        initialRowCount={rows.length}
        tableType="data-types"
      />
      <figure aria-label="Saved typed values">
        <pre>{JSON.stringify(rows, null, 2)}</pre>
      </figure>
    </section>
  );
}
