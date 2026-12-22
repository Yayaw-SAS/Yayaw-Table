"use client";

// A record on its own page: values edit in place without a table around them.
import { useState } from "react";
import { RecordDetails } from "../src/components/ui/yayaw-table/components/details/record-details";
import type { DetailRecord } from "../src/components/ui/yayaw-table/utils/record-details";
import {
  recordInPageDetails,
  recordPageDetails,
  recordPageForm,
  recordPageRow,
  saveRecordPage,
} from "./record-page";

export function RecordPageExample() {
  const [row, setRow] = useState<DetailRecord>(recordPageRow);
  return (
    <main className="mx-auto max-w-3xl p-8">
      <RecordDetails
        config={recordPageDetails}
        form={recordPageForm}
        locale="en"
        onClose={() => undefined}
        onSaved={(patch) => setRow((current) => ({ ...current, ...patch }))}
        onSavePatch={saveRecordPage}
        renderField={(field, value, record) =>
          field.id === "company" ? (
            <a href={String(record.companyUrl)}>{String(value)}</a>
          ) : undefined
        }
        row={row}
      />
    </main>
  );
}

/** The page shows the record's title and holds its actions. */
export function RecordInPageExample() {
  const [row, setRow] = useState<DetailRecord>(recordPageRow);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  return (
    <main className="mx-auto max-w-6xl p-8">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="font-semibold text-lg">{String(row.name)}</h1>
        <div data-page-actions="" ref={setActions} />
      </header>
      <RecordDetails
        actionsTarget={actions}
        config={recordInPageDetails}
        form={recordPageForm}
        locale="en"
        onClose={() => undefined}
        onSaved={(patch) => setRow((current) => ({ ...current, ...patch }))}
        onSavePatch={saveRecordPage}
        row={row}
      />
    </main>
  );
}
