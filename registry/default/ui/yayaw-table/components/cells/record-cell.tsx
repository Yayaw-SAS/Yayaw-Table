"use client";

import type { ReactNode } from "react";
import type { RecordCell } from "../../utils/record-cell";
import "../../utils/record-cell.css";
import { RecordAvatar } from "./initials-avatar";

/** A table cell naming a record: an avatar, then the value over a second line. */
export function RecordCellFrame({
  children,
  record,
}: {
  children?: ReactNode;
  record: RecordCell;
}) {
  return (
    <span className="yayaw-record-cell" data-record-cell="">
      {record.avatar ? (
        <RecordAvatar
          name={record.avatar.name}
          shape={record.avatar.shape}
          source={record.avatar.source}
        />
      ) : null}
      <span className="yayaw-record-cell-text">
        <span className="yayaw-record-cell-title">{children}</span>
        {record.subtitle ? (
          <span
            className="yayaw-record-cell-subtitle"
            data-tone={record.subtitleTone}
          >
            {record.subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
