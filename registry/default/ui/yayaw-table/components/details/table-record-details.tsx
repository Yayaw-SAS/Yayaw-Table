"use client";

import { type ComponentProps, lazy, Suspense } from "react";
import type {
  DetailRecord,
  RecordDetailsConfig,
} from "../../utils/record-details";

// The open record (and the form it edits with) loads when a record is opened,
// not with the table.
const OpenTableRecordDetails = lazy(() =>
  import("./open-table-record-details").then((module) => ({
    default: module.OpenTableRecordDetails,
  }))
);

type OpenProps = ComponentProps<typeof OpenTableRecordDetails>;

/** Connect consultation to the existing form and mutation contracts without coupling the renderer to a table. */
export function TableRecordDetails(
  props: Omit<OpenProps, "row" | "details"> & {
    row?: DetailRecord;
    details?: RecordDetailsConfig;
  }
) {
  const { row, details } = props;
  if (!(details && row)) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <OpenTableRecordDetails {...props} details={details} row={row} />
    </Suspense>
  );
}
