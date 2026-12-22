"use client";

// A record on its own page: values edit in place without a table around them.
import { useState } from "react";
import { RecordDetails } from "../src/components/ui/yayaw-table/components/details/record-details";
import type { DetailRecord } from "../src/components/ui/yayaw-table/utils/record-details";
import {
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
