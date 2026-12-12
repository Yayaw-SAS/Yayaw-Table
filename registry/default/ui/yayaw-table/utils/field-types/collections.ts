/**
 * Values made of several parts: pasted lists, texts with variables, free
 * key → typed value fields, ordered choices with a primary one, and files.
 * Framework-neutral: both editions' editors and the table's exports use
 * them.
 */

// Pasted lists ----------------------------------------------------------------

/** How each pasted line is checked. */
export type PastedItemCheck =
  | "email"
  | "key"
  | "url"
  | RegExp
  | ((item: string) => boolean);

export interface PastedListOptions {
  /** Drop repeated items (default true). */
  unique?: boolean;
  /** Compare items with their case (default false). */
  caseSensitive?: boolean;
  /** How each item is checked: a link, an e-mail, a key or a host test. */
  itemPattern?: PastedItemCheck;
  maxItems?: number;
}

export interface PastedListResult {
  items: string[];
  duplicates: number;
  invalid: string[];
}

const LIST_SEPARATOR = /[\n\r\t,;]+/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KEY = /^[\w.:/-]+$/;
const HTTP_URL = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

/** Whether an item passes the field's check. */
export function pastedItemValid(
  item: string,
  check: PastedItemCheck | undefined
): boolean {
  if (!check) {
    return true;
  }
  if (check === "email") {
    return EMAIL.test(item);
  }
  if (check === "url") {
    return HTTP_URL.test(item);
  }
  if (check === "key") {
    return KEY.test(item);
  }
  if (check instanceof RegExp) {
    check.lastIndex = 0;
    return check.test(item);
  }
  return check(item);
}

/**
 * Pasted text (or a list) as items: split on lines, tabs, commas and
 * semicolons, trimmed, repeated items dropped and counted, invalid ones
 * listed.
 */
export function parsePastedList(
  input: unknown,
  options: PastedListOptions = {}
): PastedListResult {
  let raw: string[] = [];
  if (Array.isArray(input)) {
    raw = input.map((item) => String(item ?? ""));
  } else if (typeof input === "string") {
    raw = input.split(LIST_SEPARATOR);
  }
  const unique = options.unique !== false;
  const seen = new Set<string>();
  const items: string[] = [];
  const invalid: string[] = [];
  let duplicates = 0;
  for (const entry of raw) {
    const item = entry.trim();
    if (!item) {
      continue;
    }
    const key = options.caseSensitive ? item : item.toLocaleLowerCase();
    if (unique && seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    items.push(item);
    if (!pastedItemValid(item, options.itemPattern)) {
      invalid.push(item);
    }
  }
  return { items, duplicates, invalid };
}

// Template text ----------------------------------------------------------------

/** A variable a host offers in a text: `{{key}}`. */
export interface TemplateVariable {
  key: string;
  label: string;
  /** Shown in the preview when the record has no value. */
  sample?: string;
}

const VARIABLE = /\{\{\s*([\w.-]+)\s*\}\}/g;

/** The variable token inserted for a key. */
export const templateToken = (key: string) => `{{${key}}}`;

/** Names of the variables a text uses. */
export function templateVariablesIn(text: unknown): string[] {
  if (typeof text !== "string") {
    return [];
  }
  return [
    ...new Set([...text.matchAll(VARIABLE)].map((match) => match[1] ?? "")),
  ];
}

/** Variables a text uses that the host does not declare. */
export function unknownTemplateVariables(
  text: unknown,
  variables: readonly TemplateVariable[] = []
): string[] {
  const known = new Set(variables.map((variable) => variable.key));
  return templateVariablesIn(text).filter((name) => !known.has(name));
}

/** Parts of a text: literal text and variables, for previews and chips. */
export type TemplatePart =
  | { kind: "text"; text: string }
  | { kind: "variable"; key: string; text: string; known: boolean };

/**
 * A text with its variables filled from `values` (the record), else the
 * variable's sample, else its label in brackets.
 */
export function renderTemplate(
  text: unknown,
  variables: readonly TemplateVariable[] = [],
  values: Readonly<Record<string, unknown>> = {}
): TemplatePart[] {
  if (typeof text !== "string" || !text) {
    return [];
  }
  const parts: TemplatePart[] = [];
  let index = 0;
  for (const match of text.matchAll(VARIABLE)) {
    const key = match[1] ?? "";
    if (match.index > index) {
      parts.push({ kind: "text", text: text.slice(index, match.index) });
    }
    const variable = variables.find((item) => item.key === key);
    const value = values[key];
    const filled =
      value !== undefined && value !== null && value !== ""
        ? String(value)
        : (variable?.sample ?? `[${variable?.label ?? key}]`);
    parts.push({
      kind: "variable",
      key,
      text: filled,
      known: Boolean(variable),
    });
    index = match.index + match[0].length;
  }
  if (index < text.length) {
    parts.push({ kind: "text", text: text.slice(index) });
  }
  return parts;
}

/** A token inserted into a text at a selection; the new text and caret. */
export function insertAtCursor(
  text: string,
  insert: string,
  start: number = text.length,
  end: number = start
): { text: string; caret: number } {
  const from = Math.max(0, Math.min(start, text.length));
  const to = Math.max(from, Math.min(end, text.length));
  return {
    text: `${text.slice(0, from)}${insert}${text.slice(to)}`,
    caret: from + insert.length,
  };
}

// Key → typed value -------------------------------------------------------------

export type KeyValueKind = "boolean" | "date" | "number" | "text" | "url";

export const KEY_VALUE_KINDS: readonly KeyValueKind[] = [
  "text",
  "number",
  "boolean",
  "date",
  "url",
];

export interface KeyValueEntry {
  id: string;
  key: string;
  kind: KeyValueKind;
  value: unknown;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The kind a stored value reads as. */
export function keyValueKind(value: unknown): KeyValueKind {
  if (typeof value === "number") {
    return "number";
  }
  if (typeof value === "boolean") {
    return "boolean";
  }
  if (typeof value === "string" && ISO_DAY.test(value)) {
    return "date";
  }
  if (typeof value === "string" && HTTP_URL.test(value)) {
    return "url";
  }
  return "text";
}

let entrySequence = 0;
const nextEntryId = () => {
  entrySequence += 1;
  return `entry-${entrySequence}`;
};

/** A stored object (or array of `{ key, value }`) as editable entries. */
export function keyValueEntries(value: unknown): KeyValueEntry[] {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const record = item as Record<string, unknown>;
        return {
          id: nextEntryId(),
          key: String(record.key ?? ""),
          kind: keyValueKind(record.value),
          value: record.value,
        };
      });
  }
  if (!value || typeof value !== "object") {
    return [];
  }
  return Object.entries(value as Record<string, unknown>).map(
    ([key, item]) => ({
      id: nextEntryId(),
      key,
      kind: keyValueKind(item),
      value: item,
    })
  );
}

/** A new empty entry. */
export const newKeyValueEntry = (
  kind: KeyValueKind = "text"
): KeyValueEntry => ({
  id: nextEntryId(),
  key: "",
  kind,
  value: kind === "boolean" ? false : "",
});

/** An entry's value converted to its kind; `undefined` when it does not fit. */
export function keyValueCoerce(kind: KeyValueKind, value: unknown): unknown {
  if (value === null || value === undefined || value === "") {
    return kind === "boolean" ? false : null;
  }
  switch (kind) {
    case "number": {
      const number =
        typeof value === "number"
          ? value
          : Number(String(value).replace(",", ".").replaceAll(" ", ""));
      return Number.isFinite(number) ? number : undefined;
    }
    case "boolean":
      if (typeof value === "boolean") {
        return value;
      }
      return ["true", "1", "yes", "oui"].includes(String(value).toLowerCase());
    case "date":
      return typeof value === "string" && ISO_DAY.test(value)
        ? value
        : undefined;
    case "url":
      return HTTP_URL.test(String(value)) ? String(value) : undefined;
    default:
      return String(value);
  }
}

/** Entries as the stored object; the problems found, by code. */
export function keyValueRecord(entries: readonly KeyValueEntry[]): {
  value: Record<string, unknown>;
  duplicates: string[];
  emptyKeys: number;
  invalid: string[];
} {
  const value: Record<string, unknown> = {};
  const duplicates: string[] = [];
  const invalid: string[] = [];
  let emptyKeys = 0;
  for (const entry of entries) {
    const key = entry.key.trim();
    if (!key) {
      if (entry.value !== "" && entry.value !== null && entry.value !== false) {
        emptyKeys += 1;
      }
      continue;
    }
    if (Object.hasOwn(value, key)) {
      duplicates.push(key);
      continue;
    }
    const coerced = keyValueCoerce(entry.kind, entry.value);
    if (coerced === undefined) {
      invalid.push(key);
      value[key] = entry.value;
    } else {
      value[key] = coerced;
    }
  }
  return { value, duplicates, emptyKeys, invalid };
}

// Ordered choices ----------------------------------------------------------------

/** An array with one item moved from `from` to `to`. */
export function moveItem<T>(
  items: readonly T[],
  from: number,
  to: number
): T[] {
  const next = [...items];
  if (from < 0 || from >= next.length) {
    return next;
  }
  const target = Math.max(0, Math.min(to, next.length - 1));
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item as T);
  return next;
}

/** The value made primary: moved to the front of the selection. */
export function makePrimary<T>(items: readonly T[], value: T): T[] {
  const index = items.findIndex((item) => Object.is(item, value));
  return index <= 0 ? [...items] : moveItem(items, index, 0);
}

// Files ---------------------------------------------------------------------------

/** A stored file: where it is, its name and, when known, its size and type. */
export interface FileValue {
  url: string;
  name: string;
  size?: number;
  type?: string;
  id?: number | string;
}

/** A host upload action: a picked file stored by the host, returned as a link or a file value. */
export type FileUploadAction = (
  file: File,
  context: { signal: AbortSignal; row?: Readonly<Record<string, unknown>> }
) => Promise<FileValue | string>;

/** A host library: stored files to pick from, filtered by a query. */
export type FileLibraryLoader = (
  query: string,
  context: { signal: AbortSignal; row?: Readonly<Record<string, unknown>> }
) => Promise<FileValue[]>;

const FILE_NAME = /[^/?#]+(?=[?#]|$)/;
const IMAGE_EXTENSION = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i;

/** A file name from its link. */
export function fileNameOf(url: string): string {
  try {
    return decodeURIComponent(
      FILE_NAME.exec(new URL(url).pathname)?.[0] ?? url
    );
  } catch {
    return FILE_NAME.exec(url)?.[0] ?? url;
  }
}

function fileValueOf(item: unknown): FileValue | undefined {
  if (typeof item === "string") {
    const url = item.trim();
    return url ? { url, name: fileNameOf(url) } : undefined;
  }
  if (!item || typeof item !== "object") {
    return;
  }
  const record = item as Record<string, unknown>;
  const url = typeof record.url === "string" ? record.url : "";
  if (!url) {
    return;
  }
  const id = record.id;
  return {
    url,
    name: typeof record.name === "string" ? record.name : fileNameOf(url),
    ...(typeof record.size === "number" ? { size: record.size } : {}),
    ...(typeof record.type === "string" ? { type: record.type } : {}),
    ...(typeof id === "string" || typeof id === "number" ? { id } : {}),
  };
}

/** A stored value (a link, a file value or a list of them) as file values. */
export function fileValues(value: unknown): FileValue[] {
  const items = Array.isArray(value) ? value : [value];
  const files: FileValue[] = [];
  for (const item of items) {
    const file = fileValueOf(item);
    if (file) {
      files.push(file);
    }
  }
  return files;
}

/** Whether a file value is an image (by its type or its extension). */
export const isImageFile = (file: FileValue): boolean =>
  file.type ? file.type.startsWith("image/") : IMAGE_EXTENSION.test(file.url);

/** Whether a picked file matches an `accept` list (`image/*,.pdf`). */
export function fileAccepted(
  file: { name: string; type?: string },
  accept: string | undefined
): boolean {
  if (!accept?.trim()) {
    return true;
  }
  const name = file.name.toLowerCase();
  const type = (file.type ?? "").toLowerCase();
  return accept
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith(".")) {
        return name.endsWith(rule);
      }
      if (rule.endsWith("/*")) {
        return type.startsWith(rule.slice(0, -1));
      }
      return type === rule;
    });
}

/** A size in bytes as people read it (`1,5 Mo`, `1.5 MB`). */
export function formatFileSize(bytes: number, locale = "en"): string {
  const french = locale.toLowerCase().startsWith("fr");
  const units = french ? ["o", "Ko", "Mo", "Go"] : ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(size);
  return `${number} ${units[unit]}`;
}

/** Why a picked file is refused: `type` or `size`, or nothing. */
export function fileProblem(
  file: { name: string; type?: string; size?: number },
  options: { accept?: string; maxSize?: number }
): "size" | "type" | undefined {
  if (!fileAccepted(file, options.accept)) {
    return "type";
  }
  if (
    options.maxSize !== undefined &&
    file.size !== undefined &&
    file.size > options.maxSize
  ) {
    return "size";
  }
  return;
}

// Rich options ----------------------------------------------------------------------

const REGION = /^[a-z]{2}$/i;
const REGIONAL_INDICATOR_A = 0x1_f1_e6;

/** A country or region code (`FR`) as its flag emoji; "" for anything else. */
export function flagEmoji(code: unknown): string {
  if (typeof code !== "string" || !REGION.test(code)) {
    return "";
  }
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map(
      (letter) => REGIONAL_INDICATOR_A + letter.charCodeAt(0) - 65
    )
  );
}

/** What a rich option shows: flag, avatar, color, monochrome icon and detail. */
export interface RichOptionParts {
  label: string;
  flag: string;
  avatar?: string;
  color?: string;
  iconUrl?: string;
  description?: string;
}

/** The parts of an option a rich list shows. */
export function richOptionParts(
  option: unknown,
  fallback: unknown
): RichOptionParts {
  const record =
    option && typeof option === "object"
      ? (option as Record<string, unknown>)
      : {};
  const text = (key: string) =>
    typeof record[key] === "string" && record[key]
      ? String(record[key])
      : undefined;
  return {
    label: text("label") ?? String(fallback ?? ""),
    flag: flagEmoji(record.flag),
    avatar: text("avatar") ?? text("image"),
    color: text("color"),
    iconUrl: text("iconUrl"),
    description: text("description") ?? text("detail"),
  };
}
