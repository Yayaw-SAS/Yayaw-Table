/**
 * Record cells: a table cell that names a record the way a contact list
 * does, with an avatar before the value and a second, quieter line under it.
 * Pure and shared by the React and Vue editions (synced to Vue); the look
 * lives in `record-cell.css`.
 */
import {
  type AvatarShape,
  avatarNameOf,
  resolveAvatarConfig,
} from "./initials-avatar";

/** The column settings a record cell reads. */
export interface RecordCellColumn {
  /** Avatar before the value; on image columns it replaces the placeholder instead. */
  avatar?: unknown;
  id?: string;
  /** Column whose value is written under the cell's own, as a second line. */
  subtitleColumn?: string;
  type?: string;
}

/** What a record cell draws around its value. */
export interface RecordCell {
  avatar?: { name: string; shape?: AvatarShape; source?: string };
  /** The second line; absent when the record has no value there. */
  subtitle?: string;
}

const textOf = (value: unknown): string => {
  if (value == null) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map(textOf).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return textOf(record.label ?? record.name ?? record.title ?? "");
  }
  return String(value).trim();
};

const imageOf = (value: unknown): string | undefined => {
  const text = typeof value === "string" ? value.trim() : "";
  return text || undefined;
};

/**
 * Whether the column asks for a record cell. Image columns keep `avatar` for
 * their own placeholder and never draw one.
 */
export function isRecordCellColumn(column: RecordCellColumn): boolean {
  if (column.type === "image") {
    return false;
  }
  return (
    Boolean(textOf(column.subtitleColumn)) ||
    resolveAvatarConfig(column.avatar) !== undefined
  );
}

/**
 * The avatar and second line of a record cell, or undefined for an ordinary
 * cell. The avatar's name defaults to the cell's own value.
 */
export function resolveRecordCell(
  column: RecordCellColumn,
  row: Record<string, unknown>,
  value: unknown
): RecordCell | undefined {
  if (!isRecordCellColumn(column)) {
    return;
  }
  const cell: RecordCell = {};
  const avatar = resolveAvatarConfig(column.avatar);
  if (avatar) {
    const name = avatar.nameColumn
      ? avatarNameOf(row, avatar.nameColumn)
      : textOf(value) || avatarNameOf(row);
    cell.avatar = {
      name,
      shape: avatar.shape,
      source: avatar.imageColumn ? imageOf(row[avatar.imageColumn]) : undefined,
    };
  }
  const subtitle = column.subtitleColumn
    ? textOf(row[column.subtitleColumn])
    : "";
  if (subtitle) {
    cell.subtitle = subtitle;
  }
  return cell;
}
