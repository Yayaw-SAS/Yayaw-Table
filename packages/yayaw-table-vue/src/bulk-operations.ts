/**
 * Bulk edit operations, shared by the React and Vue editions (copied by
 * `contracts:sync`). Every field of a bulk draft starts on "keep": nothing is
 * sent for it until the user picks an operation. Operations are computed per
 * row on the stored value, then grouped into as few requests as possible.
 */
import {
  calendarDay,
  dateTimeFromInput,
  dateTimeInputValue,
  parseLocaleNumber,
} from "./value-format";

export const BULK_OPERATIONS = [
  "keep",
  "replace",
  "clear",
  "add",
  "remove",
  "increaseBy",
  "increasePercent",
  "shiftDays",
  "append",
  "findReplace",
  "swap",
] as const;

/** One operation of a bulk draft field. */
export type BulkOperationId = (typeof BULK_OPERATIONS)[number];

/** `field.bulk` (form fields) and `column.bulk` (generated fields). */
export interface BulkFieldConfig {
  /**
   * Operations offered, in this order, among those the field's type
   * supports. "keep" always comes first; "clear" is dropped on required
   * fields.
   */
  ops?: readonly BulkOperationId[];
  /** The change cannot be undone (a send, a sync…): always confirmed, no undo. */
  irreversible?: boolean;
}

/** `false` keeps the field out of bulk editing. */
export type BulkFieldSetting = boolean | BulkFieldConfig;

/** What bulk operations read of a form field or column. */
export interface BulkOperationField {
  name: string;
  label?: string;
  type: string;
  required?: boolean;
  bulk?: BulkFieldSetting;
  /** Legacy switch, same as `bulk: false`. */
  bulkEdit?: boolean;
  /** Values that must stay unique per row (`true`) are never bulk edited. */
  unique?: boolean | readonly string[];
  readOnly?: boolean;
  /** A relation or choice holding several values. */
  multiple?: boolean;
  withTime?: boolean;
  timeZone?: string;
  /** Static options give the summary its labels. */
  options?: unknown;
  /** Text appended by "append" goes on a new line in long text. */
  multiline?: boolean;
  /** Field type options (`file` with `multiple`, money, measure…). */
  typeOptions?: { multiple?: boolean } & Record<string, unknown>;
}

/**
 * "Replace one value by another": rows holding one of `from` get `to`
 * instead (lists keep their other items); other rows are left as they are.
 */
export interface BulkSwap {
  from: unknown[];
  to: unknown;
}

/** What "find and replace" looks for in each row's text, and what it puts instead. */
export interface BulkFindReplace {
  find: string;
  replace: string;
  /** Upper and lower case must match (off by default). */
  matchCase?: boolean;
}

/** The operation chosen for a field, with its value or amount. */
export interface BulkFieldOperation {
  op: BulkOperationId;
  value?: unknown;
}

export type BulkFieldKind =
  | "boolean"
  | "choice"
  | "date"
  | "multi"
  | "number"
  | "other"
  | "text";

const MULTI_TYPES = new Set([
  "multiSelect",
  "tags",
  "multiOption",
  "pastedList",
]);
/** Field types storing a number inside an object, with the key holding it. */
const STRUCTURED_NUMBER_KEYS: Record<string, string> = {
  money: "amount",
  measure: "value",
  priceOrPercent: "value",
};
const NUMBER_TYPES = new Set([
  "number",
  "money",
  "currency",
  "percent",
  "integer",
  "rating",
]);
const DATE_TYPES = new Set([
  "date",
  "dateTime",
  "datetime",
  "dateRange",
  "zonedDateTime",
]);
const TEXT_TYPES = new Set([
  "text",
  "string",
  "textarea",
  "url",
  "email",
  "phone",
  "tel",
]);
const BOOLEAN_TYPES = new Set(["checkbox", "switch", "boolean"]);
const CHOICE_TYPES = new Set([
  "select",
  "radio",
  "select-with-add-new",
  "option",
  "status",
  "tablePicker",
]);

/** The family of a field's type, which decides its operations. */
export function bulkFieldKind(field: BulkOperationField): BulkFieldKind {
  if (
    MULTI_TYPES.has(field.type) ||
    field.multiple === true ||
    (field.type === "file" && field.typeOptions?.multiple === true)
  ) {
    return "multi";
  }
  if (NUMBER_TYPES.has(field.type) || field.type in STRUCTURED_NUMBER_KEYS) {
    return "number";
  }
  if (DATE_TYPES.has(field.type)) {
    return "date";
  }
  if (TEXT_TYPES.has(field.type)) {
    return "text";
  }
  if (BOOLEAN_TYPES.has(field.type)) {
    return "boolean";
  }
  return CHOICE_TYPES.has(field.type) ? "choice" : "other";
}

const KIND_OPERATIONS: Record<BulkFieldKind, readonly BulkOperationId[]> = {
  multi: ["replace", "add", "remove", "swap", "clear"],
  number: ["replace", "increaseBy", "increasePercent", "clear"],
  date: ["replace", "shiftDays", "clear"],
  text: ["replace", "findReplace", "append", "clear"],
  boolean: ["replace"],
  choice: ["replace", "swap", "clear"],
  other: ["replace", "clear"],
};

const UNCLEARABLE_TYPES = new Set(["custom"]);

/** Why a field stays out of bulk editing, or `undefined` when it can be edited. */
export function bulkFieldExclusion(
  field: BulkOperationField
): "disabled" | "readOnly" | "unique" | undefined {
  if (field.bulk === false || field.bulkEdit === false) {
    return "disabled";
  }
  if (field.unique === true) {
    return "unique";
  }
  return field.readOnly === true ? "readOnly" : undefined;
}

const recordOf = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * What bulk operations read of a form field (React or Vue), with the
 * column's options as a fallback: a `tablePicker` holds several records
 * unless `tablePicker.multiple` is `false`.
 */
export function bulkOperationFieldOf(
  field: {
    name: string;
    label?: string;
    type: string;
    required?: boolean;
    bulk?: BulkFieldSetting;
    bulkEdit?: boolean;
    unique?: boolean | readonly string[];
    readOnly?: boolean;
    options?: unknown;
  },
  columnOptions?: unknown
): BulkOperationField {
  const extra = field as Record<string, unknown>;
  const picker = recordOf(extra.tablePicker);
  const typeOptions = recordOf(extra.typeOptions);
  let multiple: boolean | undefined =
    typeof extra.multiple === "boolean" ? extra.multiple : undefined;
  if (field.type === "tablePicker") {
    multiple = picker.multiple !== false;
  }
  return {
    name: field.name,
    label: field.label,
    type: field.type,
    required: field.required,
    bulk: field.bulk,
    bulkEdit: field.bulkEdit,
    unique: field.unique,
    readOnly: field.readOnly,
    multiple,
    withTime: extra.withTime === true ? true : undefined,
    timeZone: typeof extra.timeZone === "string" ? extra.timeZone : undefined,
    multiline: extra.multiline === true ? true : undefined,
    options: Array.isArray(field.options) ? field.options : columnOptions,
    typeOptions: Object.keys(typeOptions).length ? typeOptions : undefined,
  };
}

/** The value "clear" writes: `[]` for lists, `""` for text, `null` otherwise. */
export function bulkEmptyValue(field: BulkOperationField): unknown {
  const kind = bulkFieldKind(field);
  if (kind === "multi") {
    return [];
  }
  return kind === "text" ? "" : null;
}

/** The operations a field offers, "keep" first. */
export function bulkFieldOperations(
  field: BulkOperationField
): BulkOperationId[] {
  const kind = bulkFieldKind(field);
  const supported = KIND_OPERATIONS[kind];
  const configured =
    typeof field.bulk === "object" && field.bulk.ops?.length
      ? field.bulk.ops.filter((op) => supported.includes(op))
      : supported;
  const clearable = !(field.required || UNCLEARABLE_TYPES.has(field.type));
  return [
    "keep",
    ...configured.filter(
      (op, index) =>
        op !== "keep" &&
        configured.indexOf(op) === index &&
        (op !== "clear" || clearable)
    ),
  ];
}

/** Operations that need a value or an amount. */
export const bulkOperationNeedsValue = (op: BulkOperationId): boolean =>
  op !== "keep" && op !== "clear";

/** Operations whose value is a number typed beside the field (amount, %, days). */
export const bulkOperationIsAmount = (op: BulkOperationId): boolean =>
  op === "increaseBy" || op === "increasePercent" || op === "shiftDays";

/** The values replaced and their replacement, from a "swap" value. */
export function bulkSwapOf(value: unknown): BulkSwap {
  const object = recordOf(value);
  return {
    from: Array.isArray(object.from) ? object.from : [],
    to: object.to,
  };
}

/** The search and replacement of a "find and replace" value (empty when unset). */
export function bulkFindReplaceOf(value: unknown): BulkFindReplace {
  const object = recordOf(value);
  return {
    find: typeof object.find === "string" ? object.find : "",
    replace: typeof object.replace === "string" ? object.replace : "",
    matchCase: object.matchCase === true,
  };
}

const REGEXP_SPECIALS = /[.*+?^${}()|[\]\\]/g;

/** Every match of the search in a text replaced (case ignored unless `matchCase`). */
export function bulkFindReplaceText(text: string, value: unknown): string {
  const { find, replace, matchCase } = bulkFindReplaceOf(value);
  if (!find) {
    return text;
  }
  if (matchCase) {
    return text.split(find).join(replace);
  }
  const pattern = new RegExp(find.replace(REGEXP_SPECIALS, "\\$&"), "giu");
  return text.replace(pattern, () => replace);
}

/** `null`, `undefined`, `""` and `[]` are empty. */
export const isBulkEmpty = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

/** Two stored values are the same (all empty values are alike). */
export function sameBulkValue(left: unknown, right: unknown): boolean {
  if (isBulkEmpty(left) && isBulkEmpty(right)) {
    return true;
  }
  return JSON.stringify(left) === JSON.stringify(right);
}

const ITEM_KEYS = ["id", "_id", "value", "key"];

/** The identity of a list item: a record's id (or value), else its text. */
function bulkItemKey(item: unknown): string {
  if (item && typeof item === "object" && !Array.isArray(item)) {
    const record = item as Record<string, unknown>;
    for (const key of ITEM_KEYS) {
      const id = record[key];
      if (typeof id === "string" || typeof id === "number") {
        return String(id);
      }
    }
    return JSON.stringify(item);
  }
  return String(item);
}

/**
 * Two list items are the same record: `12`, `"12"` and `{ id: 12, name }`
 * all name record 12 (a picker's ids against a row's loaded relations).
 */
export const sameBulkItem = (left: unknown, right: unknown): boolean =>
  sameBulkValue(left, right) || bulkItemKey(left) === bulkItemKey(right);

/** A number stored as a number or as text ("15.00", "1 234,5"). */
export function bulkNumber(value: unknown, locale = "en"): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== "string" || !value.trim()) {
    return;
  }
  const plain = Number(value);
  return Number.isFinite(plain) ? plain : parseLocaleNumber(value, { locale });
}

/** The operation still needs its value: nothing can be applied yet. */
export function bulkOperationMissingValue(
  operation: BulkFieldOperation | undefined,
  locale = "en"
): boolean {
  if (!(operation && bulkOperationNeedsValue(operation.op))) {
    return false;
  }
  if (bulkOperationIsAmount(operation.op)) {
    return bulkNumber(operation.value, locale) === undefined;
  }
  if (operation.op === "findReplace") {
    return !bulkFindReplaceOf(operation.value).find;
  }
  if (operation.op === "swap") {
    const swap = bulkSwapOf(operation.value);
    return swap.from.length === 0 || isBulkEmpty(swap.to);
  }
  return isBulkEmpty(operation.value);
}

const ROUNDING = 1e9;
const roundNumber = (value: number, decimals?: number): number =>
  decimals === undefined
    ? Math.round(value * ROUNDING) / ROUNDING
    : Number(value.toFixed(decimals));

const listOf = (value: unknown): unknown[] => {
  if (Array.isArray(value)) {
    return value;
  }
  return isBulkEmpty(value) ? [] : [value];
};

const addDays = (day: string, days: number): string => {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days))
    .toISOString()
    .slice(0, 10);
};

/**
 * A date shifted by whole days: a calendar day moves by days, an instant
 * keeps its wall-clock time in `timeZone` (daylight saving included).
 */
export function shiftBulkDate(
  value: unknown,
  days: number,
  options: { withTime?: boolean; timeZone?: string } = {}
): unknown {
  if (isBulkEmpty(value) || !Number.isFinite(days)) {
    return value;
  }
  const isDay =
    typeof value === "string" && value.length === 10 && !options.withTime;
  if (isDay || !options.withTime) {
    const day = calendarDay(value);
    return day ? addDays(day, days) : value;
  }
  const local = dateTimeInputValue(value, options.timeZone);
  if (!local) {
    return value;
  }
  const [day = "", time = "00:00"] = local.split("T");
  return (
    dateTimeFromInput(`${addDays(day, days)}T${time}`, options.timeZone) ??
    value
  );
}

export interface BulkApplyOptions {
  locale?: string;
  /** The zone dates and times are shifted in (the field's own first). */
  timeZone?: string;
  /** Decimals kept by number operations (the column's format). */
  decimals?: number;
}

/** A date range moves both of its days; an open end stays open. */
function shiftDateRange(current: unknown, days: number): unknown {
  const shift = (day: unknown) =>
    typeof day === "string" && day
      ? shiftBulkDate(day.slice(0, 10), days)
      : day;
  if (Array.isArray(current)) {
    return current.map(shift);
  }
  const range = recordOf(current);
  return { ...range, start: shift(range.start), end: shift(range.end) };
}

function shiftDates(
  field: BulkOperationField,
  current: unknown,
  days: number,
  options: BulkApplyOptions
): unknown {
  if (isBulkEmpty(current)) {
    return current;
  }
  if (field.type === "dateRange") {
    return shiftDateRange(current, days);
  }
  if (field.type === "zonedDateTime") {
    // The instant keeps its wall-clock time in the zone it was picked in.
    const zoned = recordOf(current);
    return typeof zoned.at === "string"
      ? {
          ...zoned,
          at: shiftBulkDate(zoned.at, days, {
            withTime: true,
            timeZone:
              typeof zoned.timeZone === "string"
                ? zoned.timeZone
                : (field.timeZone ?? options.timeZone),
          }),
        }
      : current;
  }
  return shiftBulkDate(current, days, {
    withTime: field.withTime || field.type !== "date",
    timeZone: field.timeZone ?? options.timeZone,
  });
}

function applyAmount(
  field: BulkOperationField,
  operation: BulkFieldOperation,
  current: unknown,
  options: BulkApplyOptions
): unknown {
  const amount = bulkNumber(operation.value, options.locale) ?? 0;
  if (operation.op === "shiftDays") {
    return shiftDates(field, current, Math.trunc(amount), options);
  }
  // Money, measures… change their number and keep their currency or unit.
  const key = STRUCTURED_NUMBER_KEYS[field.type];
  if (key && current && typeof current === "object") {
    const object = recordOf(current);
    const changed = applyAmount(
      { ...field, type: "number" },
      operation,
      object[key],
      options
    );
    return sameBulkValue(changed, object[key])
      ? current
      : { ...object, [key]: changed };
  }
  const number = bulkNumber(current, options.locale);
  if (number === undefined) {
    // An empty value has nothing to increase.
    return current;
  }
  const next =
    operation.op === "increaseBy"
      ? number + amount
      : number * (1 + amount / 100);
  return roundNumber(next, options.decimals);
}

/** Lists swap the matching items in place; single values change only on a match. */
function applySwap(
  field: BulkOperationField,
  value: unknown,
  current: unknown
): unknown {
  const { from, to } = bulkSwapOf(value);
  const matches = (item: unknown) =>
    from.some((candidate) => sameBulkItem(candidate, item));
  if (bulkFieldKind(field) !== "multi") {
    return !isBulkEmpty(current) && matches(current)
      ? structuredClone(to)
      : current;
  }
  const list = listOf(current);
  const index = list.findIndex(matches);
  if (index < 0) {
    return current;
  }
  const kept = list.filter((item) => !matches(item));
  const added = listOf(to).filter(
    (item, position, all) =>
      !kept.some((existing) => sameBulkItem(existing, item)) &&
      all.findIndex((other) => sameBulkItem(other, item)) === position
  );
  // The replacement takes the place of the first replaced item.
  const before = list.slice(0, index).filter((item) => !matches(item));
  return [...before, ...structuredClone(added), ...kept.slice(before.length)];
}

/** The items held across the selection, most frequent first (lists counted item by item). */
export function bulkItemCounts(
  field: BulkOperationField,
  rows: readonly Record<string, unknown>[],
  label: (value: unknown) => string
): BulkValueCount[] {
  const counts = new Map<string, BulkValueCount>();
  const multi = bulkFieldKind(field) === "multi";
  for (const row of rows) {
    const value = row[field.name];
    const items = multi ? listOf(value) : [value];
    const seen = new Set<string>();
    for (const item of items) {
      if (isBulkEmpty(item)) {
        continue;
      }
      const key = bulkItemKey(item);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const entry = counts.get(key);
      if (entry) {
        entry.count += 1;
      } else {
        counts.set(key, { key, value: item, label: label(item), count: 1 });
      }
    }
  }
  return [...counts.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label)
  );
}

/** The value a row gets from an operation, computed on its stored value. */
export function applyBulkOperation(
  field: BulkOperationField,
  operation: BulkFieldOperation,
  current: unknown,
  options: BulkApplyOptions = {}
): unknown {
  switch (operation.op) {
    case "keep":
      return current;
    case "replace":
      return structuredClone(operation.value);
    case "clear":
      return bulkEmptyValue(field);
    case "add": {
      const list = listOf(current);
      const added = listOf(operation.value).filter(
        (item, index, all) =>
          !list.some((existing) => sameBulkItem(existing, item)) &&
          all.findIndex((other) => sameBulkItem(other, item)) === index
      );
      return added.length ? [...list, ...added] : current;
    }
    case "remove": {
      const removed = listOf(operation.value);
      const list = listOf(current);
      const kept = list.filter(
        (item) => !removed.some((value) => sameBulkItem(value, item))
      );
      return kept.length === list.length ? current : kept;
    }
    case "append": {
      const text = isBulkEmpty(current) ? "" : String(current);
      const addition = String(operation.value ?? "");
      if (!text) {
        return addition;
      }
      return `${text}${field.multiline || field.type === "textarea" ? "\n" : " "}${addition}`;
    }
    case "swap":
      return applySwap(field, operation.value, current);
    case "findReplace":
      return typeof current === "string"
        ? bulkFindReplaceText(current, operation.value)
        : current;
    case "increaseBy":
    case "increasePercent":
    case "shiftDays":
      return applyAmount(field, operation, current, options);
    default:
      return current;
  }
}

/** One distinct value of a field across the selection. */
export interface BulkValueCount {
  key: string;
  value: unknown;
  label: string;
  count: number;
}

export interface BulkValueSummary {
  total: number;
  empty: number;
  /** Every row holds the same value (empty included). */
  same: boolean;
  /** Distinct non-empty values, most frequent first. */
  values: BulkValueCount[];
}

const optionLabel = (options: unknown, value: unknown): string | undefined => {
  if (!Array.isArray(options)) {
    return;
  }
  const match = options.find(
    (option) =>
      option &&
      typeof option === "object" &&
      sameBulkValue((option as { value?: unknown }).value, value)
  ) as { label?: unknown } | undefined;
  return typeof match?.label === "string" ? match.label : undefined;
};

/** A stored value as words, through the field's static options when it has any. */
export function bulkValueLabel(
  field: BulkOperationField,
  value: unknown,
  words: { yes: string; no: string; emptyValue: string }
): string {
  if (isBulkEmpty(value)) {
    return words.emptyValue;
  }
  if (Array.isArray(value)) {
    return value.map((item) => bulkValueLabel(field, item, words)).join(", ");
  }
  if (typeof value === "boolean") {
    return value ? words.yes : words.no;
  }
  const label = optionLabel(field.options, value);
  if (label) {
    return label;
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/** The values a field holds across the selected rows. */
export function summarizeBulkValues(
  field: BulkOperationField,
  rows: readonly Record<string, unknown>[],
  label: (value: unknown) => string
): BulkValueSummary {
  const counts = new Map<string, BulkValueCount>();
  let empty = 0;
  for (const row of rows) {
    const value = row[field.name];
    if (isBulkEmpty(value)) {
      empty += 1;
    } else {
      const key = JSON.stringify(value);
      const entry = counts.get(key);
      if (entry) {
        entry.count += 1;
      } else {
        counts.set(key, { key, value, label: label(value), count: 1 });
      }
    }
  }
  const values = [...counts.values()].sort((a, b) => b.count - a.count);
  return {
    total: rows.length,
    empty,
    same: values.length + (empty ? 1 : 0) <= 1,
    values,
  };
}

const fill = (text: string, params: Record<string, number | string>) =>
  Object.entries(params).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    text
  );

/** The values a mixed field holds, with their counts ("Active ×2, Draft ×1"), for its tooltip. */
export function bulkSummaryDetail(
  summary: BulkValueSummary,
  words: Pick<BulkEditorWords, "emptyValue">
): string {
  if (summary.same) {
    return "";
  }
  const parts = summary.values.map((entry) => `${entry.label} ×${entry.count}`);
  if (summary.empty) {
    parts.push(`${words.emptyValue} ×${summary.empty}`);
  }
  return parts.join(", ");
}

/** "Same value everywhere: Active", "Several values (3)" (the values go in `bulkSummaryDetail`). */
export function bulkSummaryText(
  summary: BulkValueSummary,
  words: Pick<
    BulkEditorWords,
    | "emptyValue"
    | "summaryEmpty"
    | "summaryMixed"
    | "summaryMore"
    | "summarySame"
  >,
  max = 3
): string {
  if (!summary.total) {
    return "";
  }
  if (summary.empty === summary.total) {
    return words.summaryEmpty;
  }
  if (summary.same) {
    return fill(words.summarySame, { value: summary.values[0]?.label ?? "" });
  }
  const parts = summary.values
    .slice(0, max)
    .map((entry) => `${entry.label} ×${entry.count}`);
  if (summary.empty) {
    parts.push(`${words.emptyValue} ×${summary.empty}`);
  }
  const hidden = summary.values.length - Math.min(summary.values.length, max);
  if (hidden > 0) {
    parts.push(fill(words.summaryMore, { count: hidden }));
  }
  return fill(words.summaryMixed, {
    count: summary.values.length + (summary.empty ? 1 : 0),
    values: parts.join(", "),
  });
}

export interface BulkEditTargetRow {
  id: string;
  row: Record<string, unknown>;
}

export interface BulkPlanChange {
  field: string;
  label: string;
  before: unknown;
  after: unknown;
}

export interface BulkPlanRow {
  id: string;
  label: string;
  row: Record<string, unknown>;
  /** "change": something changes; "same": already up to date; "blocked": refused before sending. */
  status: "blocked" | "change" | "same";
  reason?: string;
  changes: BulkPlanChange[];
  patch: Record<string, unknown>;
}

export interface BulkEditPlan {
  rows: BulkPlanRow[];
  total: number;
  changed: number;
  unchanged: number;
  blocked: number;
  /** Labels of the fields cleared on at least one row. */
  clears: string[];
  /** A changed field is marked `bulk.irreversible`. */
  irreversible: boolean;
}

export interface BulkPlanInput {
  targets: readonly BulkEditTargetRow[];
  fields: readonly BulkOperationField[];
  operations: Record<string, BulkFieldOperation | undefined>;
  /** The row's name in the preview and results. */
  rowLabel?: (row: Record<string, unknown>, id: string) => string;
  /** A reason when a row cannot be changed (read only, locked…). */
  blockRow?: (row: Record<string, unknown>) => false | string | undefined;
  options?:
    | BulkApplyOptions
    | ((field: BulkOperationField) => BulkApplyOptions);
  /** Reason shown when `blockRow` returns an empty string. */
  blockedReason?: string;
  /**
   * Reason shown when a relative change (add, remove, find and replace,
   * increase, shift…) targets a field that no selected row holds (the form
   * field reads another key than the rows): the rows are refused rather than
   * computed from an empty value, which would overwrite what they hold.
   */
  unknownValueReason?: string;
}

/** Operations computed from each row's current value. */
export const bulkOperationIsRelative = (op: BulkOperationId): boolean =>
  op !== "keep" && op !== "replace" && op !== "clear";

/**
 * The fields a relative change needs that no selected row holds. A key
 * missing from some rows only is an empty value; missing from all, the
 * rows' current values are unknown.
 */
const unknownFields = (
  fields: readonly BulkOperationField[],
  operations: BulkPlanInput["operations"],
  targets: readonly BulkEditTargetRow[]
): BulkOperationField[] =>
  fields.filter((field) => {
    const op = operations[field.name]?.op;
    return (
      op !== undefined &&
      bulkOperationIsRelative(op) &&
      targets.length > 0 &&
      targets.every((target) => !Object.hasOwn(target.row, field.name))
    );
  });

const TITLE_KEYS = ["name", "title", "label", "subject"];

/** A row's name: its name, title or label, else its id. */
export function bulkRowLabel(row: Record<string, unknown>, id: string): string {
  for (const key of TITLE_KEYS) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }
  return id;
}

const isActive = (
  operation: BulkFieldOperation | undefined,
  locale?: string
): operation is BulkFieldOperation =>
  Boolean(
    operation &&
      operation.op !== "keep" &&
      !bulkOperationMissingValue(operation, locale)
  );

function planRow(
  input: BulkPlanInput,
  fields: readonly BulkOperationField[],
  target: BulkEditTargetRow,
  unknown: readonly BulkOperationField[] = []
): BulkPlanRow {
  const label = (input.rowLabel ?? bulkRowLabel)(target.row, target.id);
  const reason = input.blockRow?.(target.row);
  if (typeof reason === "string") {
    return {
      id: target.id,
      label,
      row: target.row,
      status: "blocked",
      reason: reason || input.blockedReason,
      changes: [],
      patch: {},
    };
  }
  if (unknown.length) {
    return {
      id: target.id,
      label,
      row: target.row,
      status: "blocked",
      reason: fill(
        input.unknownValueReason ?? "Current value unknown: {fields}",
        { fields: unknown.map((field) => field.label ?? field.name).join(", ") }
      ),
      changes: [],
      patch: {},
    };
  }
  const changes: BulkPlanChange[] = [];
  const patch: Record<string, unknown> = {};
  for (const field of fields) {
    const operation = input.operations[field.name] as BulkFieldOperation;
    const options =
      typeof input.options === "function"
        ? input.options(field)
        : (input.options ?? {});
    const before = target.row[field.name];
    const after = applyBulkOperation(field, operation, before, options);
    if (!sameBulkValue(before, after)) {
      changes.push({
        field: field.name,
        label: field.label ?? field.name,
        before,
        after,
      });
      patch[field.name] = after;
    }
  }
  return {
    id: target.id,
    label,
    row: target.row,
    status: changes.length ? "change" : "same",
    changes,
    patch,
  };
}

/** What each selected row becomes: the preview, and the requests to send. */
export function planBulkEdit(input: BulkPlanInput): BulkEditPlan {
  const locale =
    typeof input.options === "object" ? input.options.locale : undefined;
  const fields = input.fields.filter((field) =>
    isActive(input.operations[field.name], locale)
  );
  const unknown = unknownFields(fields, input.operations, input.targets);
  const rows = input.targets.map((target) =>
    planRow(input, fields, target, unknown)
  );
  const clears = fields
    .filter((field) => input.operations[field.name]?.op === "clear")
    .filter((field) =>
      rows.some((row) =>
        row.changes.some((change) => change.field === field.name)
      )
    )
    .map((field) => field.label ?? field.name);
  return {
    rows,
    total: rows.length,
    changed: rows.filter((row) => row.status === "change").length,
    unchanged: rows.filter((row) => row.status === "same").length,
    blocked: rows.filter((row) => row.status === "blocked").length,
    clears,
    irreversible: fields.some(
      (field) =>
        typeof field.bulk === "object" &&
        field.bulk.irreversible === true &&
        rows.some((row) => Object.hasOwn(row.patch, field.name))
    ),
  };
}

/** The table's `bulkEdit.confirmAbove` default. */
export const BULK_CONFIRM_ABOVE = 50;

export type BulkConfirmReason = "clear" | "irreversible" | "many";

/** Why the change needs a strong confirmation (empty: a plain click applies it). */
export function bulkConfirmReasons(
  plan: BulkEditPlan,
  confirmAbove = BULK_CONFIRM_ABOVE
): BulkConfirmReason[] {
  const reasons: BulkConfirmReason[] = [];
  if (plan.clears.length) {
    reasons.push("clear");
  }
  if (plan.changed > confirmAbove) {
    reasons.push("many");
  }
  if (plan.irreversible) {
    reasons.push("irreversible");
  }
  return reasons;
}

/** One row's change, as sent to the host. */
export interface BulkRowChange {
  id: string;
  patch: Record<string, unknown>;
  row?: Record<string, unknown>;
}

export interface BulkRowResult {
  id: string;
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

/** A host's answer: whole-batch success, failed ids, or one result per row. */
export interface BulkUpdateResponse {
  success: boolean;
  error?: string;
  failedIds?: string[];
  fieldErrors?: Record<string, string>;
  results?: BulkRowResult[];
}

/**
 * How a bulk change reaches the host, best first: `onBulkUpdate` takes the
 * whole batch in one request; `bulkUpdate(ids, patch)` takes each group of
 * rows sharing a patch; `update` takes one row at a time.
 */
export interface BulkUpdateAdapter {
  onBulkUpdate?: (changes: BulkRowChange[]) => Promise<BulkUpdateResponse>;
  bulkUpdate?: (
    ids: string[],
    patch: Record<string, unknown>
  ) => Promise<BulkUpdateResponse>;
  update?: (
    id: string,
    patch: Record<string, unknown>,
    context: { row: Record<string, unknown> }
  ) => Promise<{
    success: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
}

/** The changes of a plan, row by row. */
export const bulkPlanChanges = (plan: BulkEditPlan): BulkRowChange[] =>
  plan.rows
    .filter((row) => row.status === "change")
    .map((row) => ({ id: row.id, patch: row.patch, row: row.row }));

/** The changes that put back what a plan changed on the rows that succeeded. */
export const bulkUndoChanges = (
  plan: BulkEditPlan,
  succeeded: readonly string[]
): BulkRowChange[] =>
  plan.rows
    .filter((row) => row.status === "change" && succeeded.includes(row.id))
    .map((row) => ({
      id: row.id,
      patch: Object.fromEntries(
        row.changes.map((change) => [change.field, change.before ?? null])
      ),
      row: { ...row.row, ...row.patch },
    }));

/** Rows sharing one patch go in one `bulkUpdate(ids, patch)` call. */
export function groupBulkChanges(
  changes: readonly BulkRowChange[]
): { ids: string[]; patch: Record<string, unknown> }[] {
  const groups = new Map<
    string,
    { ids: string[]; patch: Record<string, unknown> }
  >();
  for (const change of changes) {
    const key = JSON.stringify(
      Object.keys(change.patch)
        .sort()
        .map((name) => [name, change.patch[name]])
    );
    const group = groups.get(key);
    if (group) {
      group.ids.push(change.id);
    } else {
      groups.set(key, { ids: [change.id], patch: change.patch });
    }
  }
  return [...groups.values()];
}

/** One result per id from a host answer; invalid failure reports fail the whole group. */
export function bulkResponseResults(
  ids: readonly string[],
  response: BulkUpdateResponse | undefined
): BulkRowResult[] {
  if (!response) {
    return ids.map((id) => ({ id, success: false }));
  }
  if (response.results?.length) {
    const byId = new Map(response.results.map((result) => [result.id, result]));
    return ids.map(
      (id) =>
        byId.get(id) ?? {
          id,
          success: response.success,
          error: response.success ? undefined : response.error,
        }
    );
  }
  if (response.success) {
    return ids.map((id) => ({ id, success: true }));
  }
  const failed = response.failedIds;
  const valid = failed?.length && failed.every((id) => ids.includes(id));
  return ids.map((id) =>
    !valid || failed?.includes(id)
      ? {
          id,
          success: false,
          error: response.error,
          fieldErrors: response.fieldErrors,
        }
      : { id, success: true }
  );
}

const errorText = (cause: unknown): string | undefined =>
  cause instanceof Error ? cause.message : undefined;

async function safely<T>(run: () => Promise<T>): Promise<T | Error> {
  try {
    return await run();
  } catch (cause) {
    return cause instanceof Error ? cause : new Error(String(cause));
  }
}

const failedWith = (ids: readonly string[], cause: Error): BulkRowResult[] =>
  ids.map((id) => ({ id, success: false, error: errorText(cause) }));

/**
 * Send changes through the best adapter and report one result per row.
 * `onProgress(done, total)` follows each request.
 */
export async function runBulkChanges(
  changes: readonly BulkRowChange[],
  adapter: BulkUpdateAdapter,
  onProgress?: (done: number, total: number) => void
): Promise<BulkRowResult[]> {
  const total = changes.length;
  const ids = changes.map((change) => change.id);
  if (!total) {
    return [];
  }
  const { onBulkUpdate, bulkUpdate, update } = adapter;
  if (onBulkUpdate) {
    const answer = await safely(() => onBulkUpdate([...changes]));
    onProgress?.(total, total);
    return answer instanceof Error
      ? failedWith(ids, answer)
      : bulkResponseResults(ids, answer);
  }
  if (bulkUpdate) {
    const results: BulkRowResult[] = [];
    await groupBulkChanges(changes).reduce(async (previous, group) => {
      await previous;
      const answer = await safely(() => bulkUpdate(group.ids, group.patch));
      results.push(
        ...(answer instanceof Error
          ? failedWith(group.ids, answer)
          : bulkResponseResults(group.ids, answer))
      );
      onProgress?.(results.length, total);
    }, Promise.resolve());
    return results;
  }
  if (!update) {
    return ids.map((id) => ({ id, success: false }));
  }
  const results: BulkRowResult[] = [];
  await changes.reduce(async (previous, change) => {
    await previous;
    const answer = await safely(() =>
      update(change.id, change.patch, { row: change.row ?? {} })
    );
    results.push(
      answer instanceof Error
        ? { id: change.id, success: false, error: errorText(answer) }
        : { id: change.id, ...answer }
    );
    onProgress?.(results.length, total);
  }, Promise.resolve());
  return results;
}

export interface BulkPrecheckRow {
  id: string;
  label: string;
  reason?: string;
}

/** Rows ready for an action, and rows blocked with their reason. */
export interface BulkPrecheck {
  ready: BulkPrecheckRow[];
  blocked: BulkPrecheckRow[];
}

/**
 * The precheck of an action: `check(row)` returns a reason (or `false`) for a
 * row the action cannot run on, anything else for a ready row.
 */
export function bulkPrecheck<TRow extends Record<string, unknown>>(
  rows: readonly { id: string; row: TRow }[],
  check?: (row: TRow) => boolean | null | string | undefined,
  rowLabel: (row: TRow, id: string) => string = bulkRowLabel
): BulkPrecheck {
  const ready: BulkPrecheckRow[] = [];
  const blocked: BulkPrecheckRow[] = [];
  for (const { id, row } of rows) {
    const verdict = check?.(row);
    const label = rowLabel(row, id);
    if (verdict === false || (typeof verdict === "string" && verdict)) {
      blocked.push({
        id,
        label,
        reason: typeof verdict === "string" ? verdict : undefined,
      });
    } else {
      ready.push({ id, label });
    }
  }
  return { ready, blocked };
}

/** One result per row from an action handler's answer (`results`, `failedIds` or `success`). */
export function bulkActionRowResults(
  ids: readonly string[],
  answer: unknown
): BulkRowResult[] | undefined {
  if (!answer || typeof answer !== "object") {
    return;
  }
  const response = answer as Partial<BulkUpdateResponse>;
  if (!(response.results?.length || response.failedIds?.length)) {
    return;
  }
  return bulkResponseResults(ids, {
    success: response.success !== false,
    error: response.error ?? (answer as { message?: string }).message,
    failedIds: response.failedIds,
    results: response.results,
  });
}

/** Words of the bulk edit workflow (EN and FR), overridable through `bulk.editor`. */
export const bulkEditorWords = (locale = "en") =>
  locale.startsWith("fr")
    ? {
        keep: "Garder",
        opReplace: "Remplacer par",
        opSet: "Fixer à",
        opClear: "Vider",
        opAdd: "Ajouter",
        opRemove: "Retirer",
        opIncreaseBy: "Ajouter",
        opIncreasePercent: "Augmenter de %",
        opShiftDays: "Décaler de N jours",
        opAppend: "Ajouter à la fin",
        opFindReplace: "Rechercher et remplacer",
        opSwap: "Remplacer une valeur",
        swapFrom: "Valeurs à remplacer",
        swapFromNone: "Aucune valeur dans la sélection.",
        swapTo: "Remplacer par",
        swapHint:
          "Seules les lignes qui ont une de ces valeurs changent ; leurs autres valeurs sont conservées.",
        swapRequired:
          "Cochez au moins une valeur à remplacer et choisissez son remplaçant.",
        findLabel: "Rechercher",
        replaceWithLabel: "Remplacer par",
        matchCase: "Respecter la casse",
        findReplaceHint:
          "Chaque occurrence est remplacée ; le reste du texte est conservé. Laissez « Remplacer par » vide pour supprimer le texte trouvé.",
        operationLabel: "Modification de {field}",
        valueLabel: "Nouvelle valeur",
        amountIncreaseBy: "Valeur à ajouter (négative pour retirer)",
        amountPercent: "Pourcentage (négatif pour baisser)",
        amountDays: "Nombre de jours (négatif pour reculer)",
        valueRequired: "Choisissez une valeur, ou « Vider ».",
        findRequired: "Saisissez le texte à rechercher.",
        keepHint: "Inchangé tant que vous ne choisissez pas de modification.",
        clearHint: "La valeur sera vidée sur les lignes concernées.",
        summarySame: "Même valeur partout : {value}",
        summaryEmpty: "Vide partout",
        summaryMixed: "Plusieurs valeurs ({count})",
        summaryMore: "+{count} autres",
        emptyValue: "vide",
        yes: "Oui",
        no: "Non",
        preview: "Voir l’aperçu",
        previewTitle: "Vérifiez les modifications",
        previewCount: "{changed} sur {total} changent",
        previewUnchangedCount: "{count} déjà à jour",
        previewBlockedCount: "{count} refusées",
        previewUnchanged: "Déjà à jour",
        previewBefore: "Avant",
        previewAfter: "Après",
        previewRow: "Ligne",
        previewChange: "Modification",
        nothingChanges: "Aucune ligne ne change avec ces choix.",
        back: "Retour",
        confirmTitle: "Confirmation nécessaire",
        confirmClear: "{fields} sera vidé sur les lignes concernées.",
        confirmMany: "{count} lignes changent d’un coup.",
        confirmIrreversible: "Cette modification ne pourra pas être annulée.",
        confirmCheck: "Je confirme la modification de {count} lignes",
        applyChanges: "Modifier {count} lignes",
        applyChangesOne: "Modifier 1 ligne",
        progress: "{done} sur {total} lignes",
        resultTitle: "Résultat",
        resultDone: "Modifiées : {count}",
        resultFailed: "Refusées : {count}",
        rowDone: "Modifiée",
        rowFailed: "Non modifiée",
        retryFailed: "Réessayer les refusées",
        viewRow: "Voir la ligne",
        done: "Terminé",
        confirm: "Confirmer",
        actionTitle: "{action} : {count} lignes",
        actionTitleOne: "{action} : 1 ligne",
        undo: "Annuler",
        updatedToast: "Lignes modifiées : {count}",
        undone: "Modification annulée sur {count} lignes",
        undoFailed: "Annulation impossible sur {count} lignes",
        chooseFirst: "Choisir {field}",
        blockedReadOnly: "En lecture seule",
        unknownValue:
          "Valeur actuelle inconnue ({fields}) : ligne laissée telle quelle",
        blockedRow: "Ne peut pas être modifiée",
        notConfigured: "La modification groupée n’est pas configurée.",
        notEditable:
          "Ces lignes ne peuvent pas partager un éditeur groupé ou ne sont plus modifiables.",
        mixedForms: "Sélectionnez des lignes du même type de formulaire.",
        precheckReady: "Prêtes : {count}",
        precheckBlocked: "Bloquées : {count}",
        precheckNone:
          "Aucune ligne sélectionnée ne peut recevoir cette action.",
        runOn: "Lancer sur {count} lignes",
        runOnOne: "Lancer sur 1 ligne",
        actionFailed: "L’action a échoué.",
        selectFiltered: "Sélectionner les {count} du filtre",
      }
    : {
        keep: "Keep",
        opReplace: "Replace with",
        opSet: "Set to",
        opClear: "Clear",
        opAdd: "Add",
        opRemove: "Remove",
        opIncreaseBy: "Add",
        opIncreasePercent: "Increase by %",
        opShiftDays: "Shift by days",
        opAppend: "Append",
        opFindReplace: "Find and replace",
        opSwap: "Replace a value",
        swapFrom: "Values to replace",
        swapFromNone: "No value in the selection.",
        swapTo: "Replace with",
        swapHint:
          "Only rows holding one of these values change; their other values are kept.",
        swapRequired:
          "Tick at least one value to replace and choose its replacement.",
        findLabel: "Find",
        replaceWithLabel: "Replace with",
        matchCase: "Match case",
        findReplaceHint:
          "Every match is replaced; the rest of the text is kept. Leave “Replace with” empty to delete the text found.",
        operationLabel: "Change to {field}",
        valueLabel: "New value",
        amountIncreaseBy: "Amount to add (negative to subtract)",
        amountPercent: "Percentage (negative to lower)",
        amountDays: "Number of days (negative to go back)",
        valueRequired: "Choose a value, or pick Clear.",
        findRequired: "Type the text to find.",
        keepHint: "Unchanged unless you pick a change.",
        clearHint: "The value will be cleared on the affected rows.",
        summarySame: "Same value everywhere: {value}",
        summaryEmpty: "Empty on every row",
        summaryMixed: "Several values ({count})",
        summaryMore: "+{count} more",
        emptyValue: "empty",
        yes: "Yes",
        no: "No",
        preview: "Preview changes",
        previewTitle: "Review the changes",
        previewCount: "{changed} of {total} rows change",
        previewUnchangedCount: "{count} already up to date",
        previewBlockedCount: "{count} refused",
        previewUnchanged: "Already up to date",
        previewBefore: "Before",
        previewAfter: "After",
        previewRow: "Row",
        previewChange: "Change",
        nothingChanges: "No row changes with these choices.",
        back: "Back",
        confirmTitle: "Confirmation needed",
        confirmClear: "{fields} will be cleared on the affected rows.",
        confirmMany: "{count} rows change at once.",
        confirmIrreversible: "This change cannot be undone.",
        confirmCheck: "I confirm the change to {count} rows",
        applyChanges: "Change {count} rows",
        applyChangesOne: "Change 1 row",
        progress: "{done} of {total} rows",
        resultTitle: "Result",
        resultDone: "Updated: {count}",
        resultFailed: "Refused: {count}",
        rowDone: "Updated",
        rowFailed: "Not updated",
        retryFailed: "Retry the refused rows",
        viewRow: "Show row",
        done: "Done",
        confirm: "Confirm",
        actionTitle: "{action}: {count} rows",
        actionTitleOne: "{action}: 1 row",
        undo: "Undo",
        updatedToast: "Rows updated: {count}",
        undone: "Change undone on {count} rows",
        undoFailed: "Could not undo on {count} rows",
        chooseFirst: "Choose {field}",
        blockedReadOnly: "Read-only",
        unknownValue: "Current value unknown ({fields}): row left as is",
        blockedRow: "Cannot be changed",
        notConfigured: "Bulk update is not configured.",
        notEditable:
          "These rows cannot share a bulk editor or are no longer editable.",
        mixedForms: "Select rows using the same form type.",
        precheckReady: "Ready: {count}",
        precheckBlocked: "Blocked: {count}",
        precheckNone: "No selected row can run this action.",
        runOn: "Run on {count} rows",
        runOnOne: "Run on 1 row",
        actionFailed: "The action failed.",
        selectFiltered: "Select the {count} matching the filter",
      };

export type BulkEditorWords = ReturnType<typeof bulkEditorWords>;

/** Fill `{name}` placeholders. */
export const fillBulkWords = fill;

/** The label of an operation for a field (numbers and dates are "set", others "replaced"). */
export function bulkOperationLabel(
  field: BulkOperationField,
  op: BulkOperationId,
  words: BulkEditorWords
): string {
  const kind = bulkFieldKind(field);
  const labels: Record<BulkOperationId, string> = {
    keep: words.keep,
    replace:
      kind === "number" || kind === "date" || kind === "boolean"
        ? words.opSet
        : words.opReplace,
    clear: words.opClear,
    add: words.opAdd,
    remove: words.opRemove,
    increaseBy: words.opIncreaseBy,
    increasePercent: words.opIncreasePercent,
    shiftDays: words.opShiftDays,
    append: words.opAppend,
    findReplace: words.opFindReplace,
    swap: words.opSwap,
  };
  return labels[op];
}

/** The label of the amount typed for an amount operation. */
export function bulkAmountLabel(
  op: BulkOperationId,
  words: BulkEditorWords
): string {
  if (op === "increasePercent") {
    return words.amountPercent;
  }
  return op === "shiftDays" ? words.amountDays : words.amountIncreaseBy;
}
