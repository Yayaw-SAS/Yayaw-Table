"use client";

import { X } from "lucide-react";
import { useState } from "react";
import {
  resolveTableNotice,
  type TableNoticeConfig,
} from "../utils/table-notice";
import "../utils/table-notice.css";

/** `table.notice`: one line above the records, with its action and dismissal. */
export function TableNotice({ config }: { config?: TableNoticeConfig }) {
  const [dismissedId, setDismissedId] = useState<string>();
  const notice = resolveTableNotice(config, dismissedId);
  if (!notice) {
    return null;
  }
  return (
    <output className="yayaw-notice" data-table-notice="">
      <span className="yayaw-notice-text">{notice.text}</span>
      <span className="yayaw-notice-actions">
        {notice.action ? (
          <button
            className="yayaw-notice-action"
            onClick={() => {
              notice.action?.onClick();
            }}
            type="button"
          >
            {notice.action.label}
          </button>
        ) : null}
        {notice.dismissible ? (
          <button
            aria-label={notice.dismissLabel}
            className="yayaw-notice-dismiss"
            onClick={() => {
              setDismissedId(notice.id);
              config?.onDismiss?.();
            }}
            type="button"
          >
            <X aria-hidden="true" size={16} />
          </button>
        ) : null}
      </span>
    </output>
  );
}
