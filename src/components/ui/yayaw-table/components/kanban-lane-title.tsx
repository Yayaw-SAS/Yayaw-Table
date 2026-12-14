"use client";

import type { CSSProperties } from "react";
import "../utils/tag-colors.css";
import "../utils/kanban-colors.css";

/** A lane's title: a pill in its color, or plain text for a neutral lane. */
export function KanbanLaneTitle({
  color,
  label,
}: {
  color?: string;
  label: string;
}) {
  if (!color) {
    return (
      <h3 className="min-w-0 truncate font-medium text-sm">{label}</h3>
    );
  }
  return (
    <h3 className="m-0 flex min-w-0">
      <span
        className="yayaw-tag yayaw-tag-tinted yayaw-kanban-lane-title"
        data-colored="true"
        style={{ "--yayaw-tag-color": color } as CSSProperties}
      >
        <span aria-hidden="true" className="yayaw-tag-swatch" />
        <span>{label}</span>
      </span>
    </h3>
  );
}
