/**
 * The field types: each one declared once, here, for every surface of both
 * editions. A type gives its empty value, how a value reads as text (cells,
 * cards, formatted exports), how it is checked (forms, inline and bulk
 * editing), how it is written to and read from files and connectors (raw
 * exports, imports, syncs) and which value the filters compare. Each
 * edition draws its editor from the same id (`fieldKitEditor`).
 *
 * Types: money, range, priceOrPercent, measure (a unit per row), time,
 * dateRange, zonedDateTime, timeZone, color, file, image, richText,
 * templateText, pastedList and keyValue; plus two editors on existing
 * types: `choices` (ordered, primary and rich options on select and
 * multiSelect) and `inferUrl` (a link that fills other fields).
 */

import type { FieldTranslate } from "../field-kit";
import {
  type ColumnFormatSpec,
  currencyCode,
  type FormatRow,
  parseClockTime,
  parseLocaleDay,
  parseLocaleNumber,
  type RowOption,
  resolveValueFormat,
} from "../value-format";
import {
  type FileLibraryLoader,
  type FileUploadAction,
  type FileValue,
  fileValues,
  type KeyValueKind,
  keyValueKind,
  type PastedItemCheck,
  parsePastedList,
  type TemplateVariable,
  unknownTemplateVariables,
} from "./collections";
import { type FieldTypeLabelFn, fieldTypeLabels } from "./labels";
import { type RichTextFormat, richTextHtml, richTextPlain } from "./rich-text";
import {
  formatOffset,
  isTimeZone,
  timeZoneLabel,
  zonedParts,
  zoneOffsetMinutes,
} from "./zoned-time";

export const FIELD_TYPE_IDS = [
  "money",
  "range",
  "priceOrPercent",
  "measure",
  "time",
  "dateRange",
  "zonedDateTime",
  "timeZone",
  "color",
  "file",
  "image",
  "richText",
  "templateText",
  "pastedList",
  "keyValue",
] as const;

export type FieldTypeId = (typeof FIELD_TYPE_IDS)[number];

/** The kit's editors: the field types, plus two editors on existing types. */
export type FieldKitEditorId = FieldTypeId | "choices" | "inferUrl";

/** A unit or a currency offered in a list. */
export interface FieldTypeChoice {
  value: string;
  label?: string;
}

/** What a link reads into other fields: field name → value. */
export type UrlInferAction = (
  url: string,
  context: {
    signal: AbortSignal;
    values: Readonly<Record<string, unknown>>;
  }
) => Promise<Record<string, unknown> | undefined>;

/**
 * Options of a field type, on a column (`typeOptions`) or a form field
 * (`typeOptions`). Each type reads its own; options that depend on the row
 * take a function of the row.
 */
export interface FieldTypeOptions {
  // money, priceOrPercent
  /** Fixed currency (ISO 4217), or one per row. */
  currency?: RowOption<string>;
  /** Row field holding each row's currency (an ISO code). */
  currencyColumn?: string;
  /** Currencies people pick from; the value then holds `{ amount, currency }` unless `currencyColumn` stores it. */
  currencies?: readonly (FieldTypeChoice | string)[];
  // range, measure, money
  /** Number format of the amounts (a value format id or its options). */
  valueFormat?: ColumnFormatSpec;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  // measure
  /** Fixed unit, or one per row (`(row) => row.audienceUnit`). */
  unit?: RowOption<string>;
  /** Row field holding each row's unit. */
  unitColumn?: string;
  /** Units people pick from; the value then holds `{ value, unit }`. */
  units?: readonly (FieldTypeChoice | string)[];
  // priceOrPercent
  defaultKind?: "amount" | "percent";
  // dateRange
  minDay?: string;
  maxDay?: string;
  // zonedDateTime
  /** Zone a new value starts in; the viewer's by default. */
  timeZone?: string;
  // color
  /** Theme colors offered first (CSS variable names without `--`). */
  swatches?: readonly string[];
  /** Allow any `#rrggbb` color besides the swatches (default true). */
  allowCustom?: boolean;
  // file, image
  /** Accepted files, as an input's `accept` (`image/*,.pdf`). */
  accept?: string;
  /** Largest file, in bytes. */
  maxSize?: number;
  /** Several files (`file` only). */
  multiple?: boolean;
  maxFiles?: number;
  /** Host action that stores a picked or dropped file. */
  upload?: FileUploadAction;
  /** Host hook listing stored files to pick from. */
  library?: FileLibraryLoader;
  /** `image`: store the file value (`{ url, name, … }`) instead of its link. */
  storeFileValue?: boolean;
  // richText
  /** Stored as sanitized HTML (default) or Markdown. */
  format?: RichTextFormat;
  /** Longest text, in characters (rich text, template text). */
  maxLength?: number;
  // templateText
  variables?: readonly TemplateVariable[];
  // pastedList
  itemPattern?: PastedItemCheck;
  unique?: boolean;
  caseSensitive?: boolean;
  maxItems?: number;
  // keyValue
  kinds?: readonly KeyValueKind[];
  /** Keys suggested while typing. */
  keys?: readonly string[];
  // choices
  /** Selected values keep an order people set by dragging. */
  ordered?: boolean;
  /** The first selected value is the primary one, marked with a star. */
  primary?: boolean;
  // inferUrl
  /** Host hook reading a link into other fields. */
  infer?: UrlInferAction;
  /** Replace fields that already hold a value (default false). */
  overwrite?: boolean;
}

/** Language, host translations and row a type reads its options with. */
export interface FieldTypeContext {
  locale?: string;
  translate?: FieldTranslate;
  row?: FormatRow;
}

/** An imported or pasted text read as a value, or why it was refused. */
export type FieldTypeImportResult =
  | { ok: true; value: unknown }
  | { ok: false; message: string };

/** The filter family of a type (TABLE_DATA_TYPES `filter`). */
export type FieldTypeFilter = "date" | "number" | "text";

interface ResolvedContext {
  locale: string;
  label: FieldTypeLabelFn;
  row?: FormatRow;
}

/** What each field type declares. */
export interface FieldTypeDefinition {
  id: FieldTypeId;
  filter: FieldTypeFilter;
  /** Whether a value counts as empty (required checks, "Garder"). */
  isEmpty: (value: unknown, options: FieldTypeOptions) => boolean;
  /** The value as one line of text; `""` when empty. */
  text: (
    value: unknown,
    options: FieldTypeOptions,
    context: ResolvedContext
  ) => string;
  /** A translated problem, or undefined. */
  validate: (
    value: unknown,
    options: FieldTypeOptions,
    context: ResolvedContext
  ) => string | undefined;
  /** The value written to a raw export, a file or a connector. */
  toRaw: (
    value: unknown,
    options: FieldTypeOptions,
    context: ResolvedContext
  ) => boolean | number | string | null;
  /** A cell of an import or a sync read back. */
  fromText: (
    text: string,
    options: FieldTypeOptions,
    context: ResolvedContext
  ) => FieldTypeImportResult;
  /** The scalar filters compare (an amount, a start day…). */
  filterValue: (value: unknown) => unknown;
}

// Helpers ---------------------------------------------------------------------------

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === "";

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const finite = (value: unknown): number | null => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim()) {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return null;
};

const rowOption = <T>(
  option: RowOption<T> | undefined,
  row: FormatRow | undefined
): T | undefined =>
  typeof option === "function"
    ? (option as (row: FormatRow | undefined) => T | undefined)(row)
    : option;

/** Choices as `{ value, label }`. */
export function typeChoices(
  choices: readonly (FieldTypeChoice | string)[] | undefined
): FieldTypeChoice[] {
  return (choices ?? []).map((choice) =>
    typeof choice === "string" ? { value: choice } : choice
  );
}

const choiceLabel = (
  choices: readonly (FieldTypeChoice | string)[] | undefined,
  value: string
) => typeChoices(choices).find((choice) => choice.value === value)?.label;

function numberText(
  value: number,
  options: FieldTypeOptions,
  locale: string,
  row?: FormatRow
): string {
  const format = options.valueFormat
    ? resolveValueFormat(
        { type: "number", valueFormat: options.valueFormat },
        { locale, row }
      )
    : undefined;
  if (format) {
    return format.format(value);
  }
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: options.decimals ?? 20,
    minimumFractionDigits: options.decimals ?? 0,
  }).format(value);
}

/** A number typed in the reader's language, or null for an empty text. */
export function parseTypedNumber(
  text: string,
  locale: string
): number | null | undefined {
  if (!text.trim()) {
    return null;
  }
  return parseLocaleNumber(text, { locale });
}

function boundsProblem(
  value: number | null,
  options: FieldTypeOptions,
  context: ResolvedContext
): string | undefined {
  if (value === null) {
    return;
  }
  if (options.min !== undefined && value < options.min) {
    return context
      .label("types.min")
      .concat(` ≥ ${numberText(options.min, options, context.locale)}`);
  }
  if (options.max !== undefined && value > options.max) {
    return context
      .label("types.max")
      .concat(` ≤ ${numberText(options.max, options, context.locale)}`);
  }
  return;
}

// Money ------------------------------------------------------------------------------

/** The amount and currency of a money value, a row and the field's options. */
export function moneyParts(
  value: unknown,
  options: FieldTypeOptions,
  row?: FormatRow
): { amount: number | null; currency?: string } {
  const object = record(value);
  const amount =
    typeof value === "object" && value !== null
      ? finite(object.amount)
      : finite(value);
  const currency =
    currencyCode(object.currency) ??
    (options.currencyColumn
      ? currencyCode(row?.[options.currencyColumn])
      : undefined) ??
    currencyCode(rowOption(options.currency, row));
  return { amount, currency };
}

/** Whether the money value holds its currency (`{ amount, currency }`). */
export const moneyStoresCurrency = (options: FieldTypeOptions): boolean =>
  Boolean(options.currencies?.length) && !options.currencyColumn;

/** An amount in a currency, in the reader's language. */
export function formatMoney(
  amount: number,
  currency: string | undefined,
  locale: string,
  decimals?: number
): string {
  if (!currency) {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals ?? 2,
      maximumFractionDigits: decimals ?? 2,
    }).format(amount);
  }
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      ...(decimals === undefined
        ? {}
        : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

const CURRENCY_IN_TEXT = /\b([A-Za-z]{3})\b/;
const CURRENCY_SYMBOLS: Record<string, string> = {
  "€": "EUR",
  $: "USD",
  "£": "GBP",
  "¥": "JPY",
  "₣": "CHF",
  "₹": "INR",
};

/** A pasted amount with its currency: "12 500,5 €", "EUR 12.5", "$3". */
export function parseMoneyText(
  text: string,
  locale: string
): { amount: number | null; currency?: string } | undefined {
  if (!text.trim()) {
    return { amount: null };
  }
  const code = CURRENCY_IN_TEXT.exec(text)?.[1];
  let currency = code ? currencyCode(code) : undefined;
  if (!currency) {
    for (const [symbol, iso] of Object.entries(CURRENCY_SYMBOLS)) {
      if (text.includes(symbol)) {
        currency = iso;
        break;
      }
    }
  }
  const amount = parseLocaleNumber(text.replace(CURRENCY_IN_TEXT, " "), {
    locale,
  });
  return amount === undefined ? undefined : { amount, currency };
}

const money: FieldTypeDefinition = {
  id: "money",
  filter: "number",
  isEmpty: (value) => moneyParts(value, {}).amount === null,
  text(value, options, context) {
    const { amount, currency } = moneyParts(value, options, context.row);
    return amount === null
      ? ""
      : formatMoney(amount, currency, context.locale, options.decimals);
  },
  validate(value, options, context) {
    const { amount, currency } = moneyParts(value, options, context.row);
    if (amount === null) {
      return;
    }
    if (moneyStoresCurrency(options) && !currency) {
      return context.label("types.pickCurrency");
    }
    const allowed = typeChoices(options.currencies).map(
      (choice) => choice.value
    );
    if (currency && allowed.length && !allowed.includes(currency)) {
      return context.label("types.invalidCurrency", { currency });
    }
    return boundsProblem(amount, options, context);
  },
  toRaw(value, options, context) {
    const { amount, currency } = moneyParts(value, options, context.row);
    if (amount === null) {
      return null;
    }
    return moneyStoresCurrency(options) && currency
      ? `${amount} ${currency}`
      : amount;
  },
  fromText(text, options, context) {
    const parsed = parseMoneyText(text, context.locale);
    if (!parsed) {
      return { ok: false, message: context.label("types.amount") };
    }
    if (!moneyStoresCurrency(options)) {
      return { ok: true, value: parsed.amount };
    }
    if (parsed.amount === null) {
      return { ok: true, value: null };
    }
    return {
      ok: true,
      value: {
        amount: parsed.amount,
        currency:
          parsed.currency ??
          currencyCode(rowOption(options.currency, context.row)) ??
          typeChoices(options.currencies)[0]?.value,
      },
    };
  },
  filterValue: (value) => moneyParts(value, {}).amount,
};

// Range ------------------------------------------------------------------------------

/** A range's bounds; open bounds are null. */
export function rangeParts(value: unknown): {
  min: number | null;
  max: number | null;
} {
  if (Array.isArray(value)) {
    return { min: finite(value[0]), max: finite(value[1]) };
  }
  const object = record(value);
  return { min: finite(object.min), max: finite(object.max) };
}

const RANGE_SEPARATOR = /\s*(?:\.\.|–|—|\bto\b|\bà\b|\s-\s|\/)\s*/i;

const range: FieldTypeDefinition = {
  id: "range",
  filter: "number",
  isEmpty(value) {
    const { min, max } = rangeParts(value);
    return min === null && max === null;
  },
  text(value, options, context) {
    const { min, max } = rangeParts(value);
    const show = (bound: number) =>
      numberText(bound, options, context.locale, context.row);
    if (min !== null && max !== null) {
      return min === max ? show(min) : `${show(min)} – ${show(max)}`;
    }
    if (min !== null) {
      return context.label("types.from", { value: show(min) });
    }
    if (max !== null) {
      return context.label("types.upTo", { value: show(max) });
    }
    return "";
  },
  validate(value, options, context) {
    const { min, max } = rangeParts(value);
    if (min !== null && max !== null && min > max) {
      return context.label("types.rangeOrder");
    }
    return (
      boundsProblem(min, options, context) ??
      boundsProblem(max, options, context)
    );
  },
  toRaw(value) {
    const { min, max } = rangeParts(value);
    return min === null && max === null ? null : `${min ?? ""}..${max ?? ""}`;
  },
  fromText(text, _options, context) {
    if (!text.trim()) {
      return { ok: true, value: null };
    }
    const [first = "", second] = text.split(RANGE_SEPARATOR);
    const min = parseTypedNumber(first, context.locale);
    const max =
      second === undefined ? min : parseTypedNumber(second, context.locale);
    if (min === undefined || max === undefined) {
      return { ok: false, message: context.label("types.value") };
    }
    return { ok: true, value: { min, max } };
  },
  filterValue: (value) => {
    const { min, max } = rangeParts(value);
    return min ?? max;
  },
};

// Price or percentage ---------------------------------------------------------------

/** The kind (`amount` or `percent`) and number of a price-or-percentage value. */
export function priceOrPercentParts(
  value: unknown,
  options: FieldTypeOptions = {}
): { kind: "amount" | "percent"; value: number | null } {
  const object = record(value);
  const kind =
    object.kind === "percent" || object.kind === "amount"
      ? object.kind
      : (options.defaultKind ?? "amount");
  return {
    kind,
    value: typeof value === "number" ? value : finite(object.value),
  };
}

const PERCENT_SIGN = /%/;

const priceOrPercent: FieldTypeDefinition = {
  id: "priceOrPercent",
  filter: "number",
  isEmpty: (value) => priceOrPercentParts(value).value === null,
  text(value, options, context) {
    const parts = priceOrPercentParts(value, options);
    if (parts.value === null) {
      return "";
    }
    if (parts.kind === "percent") {
      return new Intl.NumberFormat(context.locale, {
        style: "percent",
        maximumFractionDigits: 2,
      }).format(parts.value / 100);
    }
    return formatMoney(
      parts.value,
      moneyParts(parts.value, options, context.row).currency,
      context.locale,
      options.decimals
    );
  },
  validate(value, options, context) {
    const parts = priceOrPercentParts(value, options);
    if (parts.value === null) {
      return;
    }
    if (parts.kind === "percent" && (parts.value < 0 || parts.value > 100)) {
      return context.label("types.percentRange");
    }
    return parts.kind === "amount"
      ? boundsProblem(parts.value, options, context)
      : undefined;
  },
  toRaw(value, options) {
    const parts = priceOrPercentParts(value, options);
    if (parts.value === null) {
      return null;
    }
    return parts.kind === "percent" ? `${parts.value}%` : parts.value;
  },
  fromText(text, _options, context) {
    if (!text.trim()) {
      return { ok: true, value: null };
    }
    const number = parseLocaleNumber(text, { locale: context.locale });
    if (number === undefined) {
      return { ok: false, message: context.label("types.value") };
    }
    return {
      ok: true,
      value: {
        kind: PERCENT_SIGN.test(text) ? "percent" : "amount",
        value: number,
      },
    };
  },
  filterValue: (value) => priceOrPercentParts(value).value,
};

// Measure (a unit per row) ------------------------------------------------------------

/** A measure's number and unit, from the value, the row or the field. */
export function measureParts(
  value: unknown,
  options: FieldTypeOptions,
  row?: FormatRow
): { value: number | null; unit?: string } {
  const object = record(value);
  const number =
    typeof value === "object" && value !== null
      ? finite(object.value)
      : finite(value);
  const unit =
    (typeof object.unit === "string" && object.unit) ||
    (options.unitColumn && typeof row?.[options.unitColumn] === "string"
      ? String(row[options.unitColumn])
      : undefined) ||
    rowOption(options.unit, row);
  return { value: number, unit: unit || undefined };
}

/** Whether the measure holds its unit (`{ value, unit }`). */
export const measureStoresUnit = (options: FieldTypeOptions): boolean =>
  Boolean(options.units?.length) && !options.unitColumn;

/** A unit as shown after a number: its label, or a sanctioned unit's short name. */
export function unitLabel(
  unit: string | undefined,
  options: FieldTypeOptions,
  locale: string
): string {
  if (!unit) {
    return "";
  }
  const label = choiceLabel(options.units, unit);
  if (label) {
    return label;
  }
  if (unit === "percent") {
    return "%";
  }
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
    }).formatToParts(1);
    return parts.find((part) => part.type === "unit")?.value ?? unit;
  } catch {
    return unit;
  }
}

const measure: FieldTypeDefinition = {
  id: "measure",
  filter: "number",
  isEmpty: (value) => measureParts(value, {}).value === null,
  text(value, options, context) {
    const parts = measureParts(value, options, context.row);
    if (parts.value === null) {
      return "";
    }
    const number = numberText(
      parts.value,
      options,
      context.locale,
      context.row
    );
    const unit = unitLabel(parts.unit, options, context.locale);
    if (!unit) {
      return number;
    }
    return unit === "%" || unit.startsWith("/")
      ? `${number}${unit === "%" ? " %" : unit}`
      : `${number} ${unit}`;
  },
  validate(value, options, context) {
    const parts = measureParts(value, options, context.row);
    if (parts.value === null) {
      return;
    }
    if (measureStoresUnit(options) && !parts.unit) {
      return context.label("types.unit");
    }
    return boundsProblem(parts.value, options, context);
  },
  toRaw(value, options, context) {
    const parts = measureParts(value, options, context.row);
    if (parts.value === null) {
      return null;
    }
    return measureStoresUnit(options) && parts.unit
      ? `${parts.value} ${parts.unit}`
      : parts.value;
  },
  fromText(text, options, context) {
    if (!text.trim()) {
      return { ok: true, value: null };
    }
    const number = parseLocaleNumber(text, { locale: context.locale });
    if (number === undefined) {
      return { ok: false, message: context.label("types.value") };
    }
    if (!measureStoresUnit(options)) {
      return { ok: true, value: number };
    }
    const lower = text.toLowerCase();
    const unit =
      typeChoices(options.units).find(
        (choice) =>
          lower.includes(choice.value.toLowerCase()) ||
          (choice.label && lower.includes(choice.label.toLowerCase()))
      )?.value ?? typeChoices(options.units)[0]?.value;
    return { ok: true, value: { value: number, unit } };
  },
  filterValue: (value) => measureParts(value, {}).value,
};

// Time --------------------------------------------------------------------------------

const timeFormat = (locale: string) =>
  resolveValueFormat({ type: "time", valueFormat: "time" }, { locale });

const time: FieldTypeDefinition = {
  id: "time",
  filter: "text",
  isEmpty: isBlank,
  text: (value, _options, context) =>
    isBlank(value)
      ? ""
      : (timeFormat(context.locale)?.format(value) ?? String(value)),
  validate(value, _options, context) {
    if (isBlank(value)) {
      return;
    }
    return typeof value === "string" && parseClockTime(value)
      ? undefined
      : context.label("types.invalidTime");
  },
  toRaw: (value) => (isBlank(value) ? null : String(value)),
  fromText(text, _options, context) {
    const result = timeFormat(context.locale)?.parse(text);
    return result?.ok
      ? { ok: true, value: result.value ?? null }
      : { ok: false, message: context.label("types.invalidTime") };
  },
  filterValue: (value) => value,
};

// Date range ----------------------------------------------------------------------------

const DAY_VALUE = /^\d{4}-\d{2}-\d{2}$/;

/** A date range's days (`YYYY-MM-DD`), null when open. */
export function dateRangeParts(value: unknown): {
  start: string | null;
  end: string | null;
} {
  const object = Array.isArray(value)
    ? { start: value[0], end: value[1] }
    : record(value);
  const day = (item: unknown) =>
    typeof item === "string" && DAY_VALUE.test(item.slice(0, 10))
      ? item.slice(0, 10)
      : null;
  return { start: day(object.start), end: day(object.end) };
}

const utcDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, date ?? 1));
};

/** Two days as one phrase: `12 – 15 mars 2027`. */
export function formatDayRange(
  start: string | null,
  end: string | null,
  locale: string
): string {
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  if (start && end) {
    return start === end
      ? format.format(utcDay(start))
      : format.formatRange(utcDay(start), utcDay(end));
  }
  if (start) {
    return `${format.format(utcDay(start))} →`;
  }
  return end ? `→ ${format.format(utcDay(end))}` : "";
}

const DAY_RANGE_SEPARATOR = /\s*(?:\/|–|—|→|\s-\s|\bto\b|\bau\b)\s*/i;

const dateRange: FieldTypeDefinition = {
  id: "dateRange",
  filter: "date",
  isEmpty(value) {
    const { start, end } = dateRangeParts(value);
    return !(start || end);
  },
  text(value, _options, context) {
    const { start, end } = dateRangeParts(value);
    return formatDayRange(start, end, context.locale);
  },
  validate(value, options, context) {
    const { start, end } = dateRangeParts(value);
    if (start && end && end < start) {
      return context.label("types.dateOrder");
    }
    for (const day of [start, end]) {
      if (
        day &&
        ((options.minDay && day < options.minDay) ||
          (options.maxDay && day > options.maxDay))
      ) {
        return context.label("types.pickRange");
      }
    }
    return;
  },
  toRaw(value) {
    const { start, end } = dateRangeParts(value);
    return start || end ? `${start ?? ""}/${end ?? ""}` : null;
  },
  fromText(text, _options, context) {
    if (!text.trim()) {
      return { ok: true, value: null };
    }
    const [first = "", second = ""] = text.trim().split(DAY_RANGE_SEPARATOR);
    const start = first
      ? parseLocaleDay(first, { locale: context.locale })
      : null;
    const end = second
      ? parseLocaleDay(second, { locale: context.locale })
      : start;
    if (start === undefined || end === undefined) {
      return { ok: false, message: context.label("types.pickRange") };
    }
    return { ok: true, value: { start: start ?? null, end: end ?? null } };
  },
  filterValue: (value) => dateRangeParts(value).start,
};

// Date and time in a zone ------------------------------------------------------------------

/** An instant and the zone it was picked in. */
export function zonedDateTimeParts(value: unknown): {
  at: string | null;
  timeZone?: string;
} {
  const object = record(value);
  const at =
    typeof object.at === "string" && Number.isFinite(Date.parse(object.at))
      ? object.at
      : null;
  return {
    at,
    timeZone: typeof object.timeZone === "string" ? object.timeZone : undefined,
  };
}

/** An instant as its zone shows it: `29 mars 2026, 03:30 UTC+02:00`. */
export function formatZonedDateTime(
  at: string,
  zone: string | undefined,
  locale: string
): string {
  const timeZone = zone && isTimeZone(zone) ? zone : "UTC";
  const text = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(at));
  return `${text} ${formatOffset(zoneOffsetMinutes(Date.parse(at), timeZone))}`;
}

const ZONED_TEXT = /^(\S+?)(?:\[([^\]]+)\])?$/;

const zonedDateTime: FieldTypeDefinition = {
  id: "zonedDateTime",
  filter: "date",
  isEmpty: (value) => zonedDateTimeParts(value).at === null,
  text(value, _options, context) {
    const { at, timeZone } = zonedDateTimeParts(value);
    return at ? formatZonedDateTime(at, timeZone, context.locale) : "";
  },
  validate(value, _options, context) {
    const { at, timeZone } = zonedDateTimeParts(value);
    if (at && timeZone && !isTimeZone(timeZone)) {
      return context.label("types.unknownTimeZone");
    }
    return;
  },
  toRaw(value) {
    const { at, timeZone } = zonedDateTimeParts(value);
    if (!at) {
      return null;
    }
    const zone = timeZone && isTimeZone(timeZone) ? timeZone : "UTC";
    const parts = zonedParts(at, zone);
    if (!parts) {
      return at;
    }
    const sign = parts.offset < 0 ? "-" : "+";
    const total = Math.abs(parts.offset);
    const offset = `${sign}${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    return `${parts.day}T${parts.time}:00${offset}[${zone}]`;
  },
  fromText(text, options, context) {
    const match = ZONED_TEXT.exec(text.trim());
    if (!text.trim()) {
      return { ok: true, value: null };
    }
    const instant = match ? Date.parse(match[1] ?? "") : Number.NaN;
    if (!Number.isFinite(instant)) {
      return { ok: false, message: context.label("types.date") };
    }
    const zone = match?.[2] ?? options.timeZone;
    return {
      ok: true,
      value: {
        at: new Date(instant).toISOString(),
        ...(zone ? { timeZone: zone } : {}),
      },
    };
  },
  filterValue: (value) => zonedDateTimeParts(value).at,
};

// Time zone -----------------------------------------------------------------------------------

const timeZone: FieldTypeDefinition = {
  id: "timeZone",
  filter: "text",
  isEmpty: isBlank,
  text: (value) =>
    typeof value === "string" && value ? timeZoneLabel(value) : "",
  validate: (value, _options, context) =>
    isBlank(value) || isTimeZone(value)
      ? undefined
      : context.label("types.unknownTimeZone"),
  toRaw: (value) => (isBlank(value) ? null : String(value)),
  fromText(text, _options, context) {
    const zone = text.trim().replaceAll(" ", "_");
    if (!zone) {
      return { ok: true, value: null };
    }
    return isTimeZone(zone)
      ? { ok: true, value: zone }
      : { ok: false, message: context.label("types.unknownTimeZone") };
  },
  filterValue: (value) => value,
};

// Color -----------------------------------------------------------------------------------------

/** Theme colors a color field offers by default. */
export const THEME_COLOR_SWATCHES = [
  "primary",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "destructive",
  "muted-foreground",
] as const;

const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
const TOKEN_NAME = /^[a-z][\w-]*$/;

/** A `#rgb` color as `#rrggbb`, lower case; undefined when it is not one. */
export function normalizeHexColor(value: unknown): string | undefined {
  if (typeof value !== "string" || !HEX_COLOR.test(value.trim())) {
    return;
  }
  const hex = value.trim().toLowerCase();
  return hex.length === 4
    ? `#${[...hex.slice(1)].map((digit) => digit + digit).join("")}`
    : hex;
}

/** The swatches of a color field. */
export const colorSwatches = (options: FieldTypeOptions): readonly string[] =>
  options.swatches ?? THEME_COLOR_SWATCHES;

/** The CSS color of a stored value: a theme token as its variable, or the hex code. */
export function colorCss(value: unknown): string | undefined {
  const hex = normalizeHexColor(value);
  if (hex) {
    return hex;
  }
  return typeof value === "string" && TOKEN_NAME.test(value)
    ? `var(--${value})`
    : undefined;
}

/** A theme token's label, or the hex code. */
export function colorName(value: string, label: FieldTypeLabelFn): string {
  const key = `types.colorToken.${value}`;
  const token = THEME_COLOR_SWATCHES.find(
    (swatch) => `types.colorToken.${swatch}` === key
  );
  if (token) {
    return label(`types.colorToken.${token}`);
  }
  return normalizeHexColor(value)?.toUpperCase() ?? value;
}

const color: FieldTypeDefinition = {
  id: "color",
  filter: "text",
  isEmpty: isBlank,
  text: (value, _options, context) =>
    typeof value === "string" && value ? colorName(value, context.label) : "",
  validate(value, options, context) {
    if (isBlank(value)) {
      return;
    }
    if (typeof value === "string" && colorSwatches(options).includes(value)) {
      return;
    }
    return options.allowCustom !== false && normalizeHexColor(value)
      ? undefined
      : context.label("types.invalidColor");
  },
  toRaw: (value) => (isBlank(value) ? null : String(value)),
  fromText(text, options, context) {
    const value = text.trim();
    if (!value) {
      return { ok: true, value: null };
    }
    if (colorSwatches(options).includes(value)) {
      return { ok: true, value };
    }
    const hex = normalizeHexColor(value.startsWith("#") ? value : `#${value}`);
    return hex
      ? { ok: true, value: hex }
      : { ok: false, message: context.label("types.invalidColor") };
  },
  filterValue: (value) => value,
};

// Files and images ----------------------------------------------------------------------------------

const SAFE_URL = /^(?:https?:\/\/|\/(?!\/)|data:image\/)/i;

/** A link a preview or a download may open: http(s), site paths and inline images. */
export const safeFileUrl = (url: string): boolean => SAFE_URL.test(url.trim());

function parseFileText(text: string): FileValue[] {
  const trimmed = text.trim();
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      return fileValues(JSON.parse(trimmed));
    } catch {
      return [];
    }
  }
  return fileValues(trimmed.split(FILE_LIST_SEPARATOR).filter(Boolean));
}

const file: FieldTypeDefinition = {
  id: "file",
  filter: "text",
  isEmpty: (value) => fileValues(value).length === 0,
  text: (value) =>
    fileValues(value)
      .map((item) => item.name)
      .join(", "),
  validate(value, options, context) {
    const files = fileValues(value);
    const max = options.multiple ? options.maxFiles : 1;
    if (max !== undefined && files.length > max) {
      return context.label("types.fileCount", { max });
    }
    const unsafe = files.find((item) => !safeFileUrl(item.url));
    return unsafe ? context.label("types.invalidUrl") : undefined;
  },
  toRaw(value, options) {
    const files = fileValues(value);
    if (files.length === 0) {
      return null;
    }
    return JSON.stringify(options.multiple ? files : files[0]);
  },
  fromText(text, options) {
    const files = parseFileText(text);
    if (files.length === 0) {
      return { ok: true, value: null };
    }
    return { ok: true, value: options.multiple ? files : files[0] };
  },
  filterValue: (value) =>
    fileValues(value)
      .map((item) => item.name)
      .join(" "),
};

/** The link of an image value (a link or a file value). */
export const imageUrlOf = (value: unknown): string | undefined =>
  fileValues(value)[0]?.url;

const image: FieldTypeDefinition = {
  id: "image",
  filter: "text",
  isEmpty: (value) => !imageUrlOf(value),
  text: (value) => imageUrlOf(value) ?? "",
  validate(value, _options, context) {
    const url = imageUrlOf(value);
    return !url || safeFileUrl(url)
      ? undefined
      : context.label("types.invalidUrl");
  },
  toRaw: (value) => imageUrlOf(value) ?? null,
  fromText(text, options, context) {
    const url = text.trim();
    if (!url) {
      return { ok: true, value: null };
    }
    if (!safeFileUrl(url)) {
      return { ok: false, message: context.label("types.invalidUrl") };
    }
    return {
      ok: true,
      value: options.storeFileValue ? fileValues(url)[0] : url,
    };
  },
  filterValue: (value) => imageUrlOf(value),
};

// Texts ------------------------------------------------------------------------------------------------

const richText: FieldTypeDefinition = {
  id: "richText",
  filter: "text",
  isEmpty: (value, options) =>
    !richTextPlain(richTextHtml(value, options.format)),
  text: (value, options) => richTextPlain(richTextHtml(value, options.format)),
  validate(value, options, context) {
    const plain = richTextPlain(richTextHtml(value, options.format));
    return options.maxLength !== undefined && plain.length > options.maxLength
      ? context.label("types.tooLong", { max: options.maxLength })
      : undefined;
  },
  toRaw: (value) => (isBlank(value) ? null : String(value)),
  fromText: (text) => ({ ok: true, value: text.trim() ? text : null }),
  filterValue: (value) => richTextPlain(richTextHtml(value)),
};

const templateText: FieldTypeDefinition = {
  id: "templateText",
  filter: "text",
  isEmpty: isBlank,
  text: (value) => (isBlank(value) ? "" : String(value)),
  validate(value, options, context) {
    if (isBlank(value)) {
      return;
    }
    if (
      options.maxLength !== undefined &&
      String(value).length > options.maxLength
    ) {
      return context.label("types.tooLong", { max: options.maxLength });
    }
    if (!options.variables) {
      return;
    }
    const unknown = unknownTemplateVariables(value, options.variables);
    return unknown.length
      ? context.label("types.unknownVariable", { names: unknown.join(", ") })
      : undefined;
  },
  toRaw: (value) => (isBlank(value) ? null : String(value)),
  fromText: (text) => ({ ok: true, value: text || null }),
  filterValue: (value) => value,
};

const pastedList: FieldTypeDefinition = {
  id: "pastedList",
  filter: "text",
  isEmpty: (value) => parsePastedList(value).items.length === 0,
  text: (value, options) => parsePastedList(value, options).items.join(", "),
  validate(value, options, context) {
    const { items, invalid } = parsePastedList(value, options);
    if (invalid.length) {
      return context.label("types.invalidItems", {
        items: invalid.slice(0, 3).join(", ") + (invalid.length > 3 ? "…" : ""),
      });
    }
    return options.maxItems !== undefined && items.length > options.maxItems
      ? context.label("types.tooManyItems", { max: options.maxItems })
      : undefined;
  },
  toRaw(value, options) {
    const { items } = parsePastedList(value, options);
    return items.length ? items.join("\n") : null;
  },
  fromText(text, options) {
    const { items } = parsePastedList(text, options);
    return { ok: true, value: items.length ? items : null };
  },
  filterValue: (value) => parsePastedList(value).items.join(" "),
};

function keyValueText(value: unknown, label: FieldTypeLabelFn, locale: string) {
  const entries = Object.entries(record(value));
  return entries
    .map(([key, item]) => {
      const kind = keyValueKind(item);
      let text = String(item ?? "");
      if (kind === "boolean") {
        text = label(item ? "types.yes" : "types.no");
      } else if (kind === "number") {
        text = new Intl.NumberFormat(locale).format(item as number);
      } else if (kind === "date") {
        text = formatDayRange(String(item), String(item), locale);
      }
      return `${key}: ${text}`;
    })
    .join(" · ");
}

const FILE_LIST_SEPARATOR = /[\n\s,;]+/;
const KEY_VALUE_SEPARATOR = /[;\n]+/;
const KEY_VALUE_PAIR = /^\s*([^=:]+?)\s*[=:]\s*(.*?)\s*$/;

const keyValue: FieldTypeDefinition = {
  id: "keyValue",
  filter: "text",
  isEmpty: (value) => Object.keys(record(value)).length === 0,
  text: (value, _options, context) =>
    keyValueText(value, context.label, context.locale),
  validate(value, options, context) {
    const allowed = options.kinds;
    if (!allowed) {
      return;
    }
    const wrong = Object.entries(record(value)).find(
      ([, item]) => item !== null && !allowed.includes(keyValueKind(item))
    );
    return wrong
      ? context.label("types.entryInvalid", { key: wrong[0] })
      : undefined;
  },
  toRaw: (value) =>
    Object.keys(record(value)).length ? JSON.stringify(record(value)) : null,
  fromText(text, _options, context) {
    const trimmed = text.trim();
    if (!trimmed) {
      return { ok: true, value: null };
    }
    if (trimmed.startsWith("{")) {
      try {
        return { ok: true, value: record(JSON.parse(trimmed)) };
      } catch {
        return { ok: false, message: context.label("types.value") };
      }
    }
    const value: Record<string, unknown> = {};
    for (const pair of trimmed.split(KEY_VALUE_SEPARATOR)) {
      const match = KEY_VALUE_PAIR.exec(pair);
      if (match?.[1]) {
        const raw = match[2] ?? "";
        const number = Number(raw);
        value[match[1]] = raw !== "" && Number.isFinite(number) ? number : raw;
      }
    }
    return { ok: true, value };
  },
  filterValue: (value) => keyValueText(value, fieldTypeLabels("en"), "en"),
};

// Registry ---------------------------------------------------------------------------------------------

const DEFINITIONS: Record<FieldTypeId, FieldTypeDefinition> = {
  money,
  range,
  priceOrPercent,
  measure,
  time,
  dateRange,
  zonedDateTime,
  timeZone,
  color,
  file,
  image,
  richText,
  templateText,
  pastedList,
  keyValue,
};

/** Whether a column or field type is one of the field types. */
export const isFieldType = (type: unknown): type is FieldTypeId =>
  typeof type === "string" && Object.hasOwn(DEFINITIONS, type);

/** A field type's declaration. */
export const fieldTypeDefinition = (type: FieldTypeId): FieldTypeDefinition =>
  DEFINITIONS[type];

const resolve = (context: FieldTypeContext = {}): ResolvedContext => ({
  locale: context.locale ?? "en",
  label: fieldTypeLabels(context.locale, context.translate),
  row: context.row,
});

/** The value as one line of text in the reader's language; `""` when empty. */
export function fieldTypeText(
  type: FieldTypeId,
  value: unknown,
  options: FieldTypeOptions = {},
  context: FieldTypeContext = {}
): string {
  return DEFINITIONS[type].text(value, options, resolve(context));
}

/** Whether a value of the type is empty. */
export const fieldTypeIsEmpty = (
  type: FieldTypeId,
  value: unknown,
  options: FieldTypeOptions = {}
): boolean => isBlank(value) || DEFINITIONS[type].isEmpty(value, options);

/** A translated problem with a value, or undefined. */
export function validateFieldType(
  type: FieldTypeId,
  value: unknown,
  options: FieldTypeOptions = {},
  context: FieldTypeContext = {}
): string | undefined {
  if (fieldTypeIsEmpty(type, value, options)) {
    return;
  }
  return DEFINITIONS[type].validate(value, options, resolve(context));
}

/** The value written to raw exports, files and connectors. */
export function exportFieldTypeValue(
  type: FieldTypeId,
  value: unknown,
  options: FieldTypeOptions = {},
  context: FieldTypeContext = {}
): boolean | number | string | null {
  if (fieldTypeIsEmpty(type, value, options)) {
    return null;
  }
  return DEFINITIONS[type].toRaw(value, options, resolve(context));
}

/** A cell of an import or a sync read back as a value. */
export function importFieldTypeValue(
  type: FieldTypeId,
  text: unknown,
  options: FieldTypeOptions = {},
  context: FieldTypeContext = {}
): FieldTypeImportResult {
  if (text === null || text === undefined) {
    return { ok: true, value: null };
  }
  if (typeof text !== "string") {
    return importFieldTypeValue(
      type,
      typeof text === "object" ? JSON.stringify(text) : String(text),
      options,
      context
    );
  }
  const result = DEFINITIONS[type].fromText(text, options, resolve(context));
  if (!result.ok) {
    return result;
  }
  // An imported value meets the same checks as a typed one (min ≤ max…).
  const problem = validateFieldType(type, result.value, options, context);
  return problem ? { ok: false, message: problem } : result;
}

/** The scalar the filters compare for a value of the type. */
export const fieldTypeFilterValue = (
  type: FieldTypeId,
  value: unknown
): unknown => DEFINITIONS[type].filterValue(value);

/** The filter family of a type. */
export const fieldTypeFilter = (type: FieldTypeId): FieldTypeFilter =>
  DEFINITIONS[type].filter;

/**
 * A raw value checked against a range of the type before it is saved: the
 * same check forms, inline cells and bulk editing run.
 */
export interface FieldKitDefinitionLike {
  type?: string;
  typeOptions?: FieldTypeOptions;
  options?: unknown;
}

const RICH_OPTION_KEYS = ["flag", "avatar", "description", "detail"] as const;

/** Whether options carry a flag, an avatar or a detail line. */
export function hasRichOptions(options: unknown): boolean {
  return (
    Array.isArray(options) &&
    options.some(
      (option) =>
        option &&
        typeof option === "object" &&
        RICH_OPTION_KEYS.some((key) =>
          Boolean((option as Record<string, unknown>)[key])
        )
    )
  );
}

/**
 * The kit editor of a column or field: its field type, `choices` for a
 * select or multiSelect with ordered, primary or rich options, `inferUrl`
 * for a link with an `infer` hook; undefined for the other types, which
 * keep their own editors.
 */
export function fieldKitEditor(
  definition: FieldKitDefinitionLike | undefined
): FieldKitEditorId | undefined {
  const type = definition?.type;
  if (isFieldType(type)) {
    return type;
  }
  const options = definition?.typeOptions;
  if (
    (type === "select" || type === "multiSelect") &&
    (options?.ordered ||
      options?.primary ||
      (Array.isArray(definition?.options) &&
        hasRichOptions(definition?.options)))
  ) {
    return "choices";
  }
  if (type === "url" && typeof options?.infer === "function") {
    return "inferUrl";
  }
  return;
}

/**
 * A scalar for the shared filters: an amount, a range's lower bound, a
 * date range's first day. Plain values stay as they are; only object values
 * of the number and date filters are read, so JSON columns are untouched.
 */
export function filterScalar(actual: unknown, filterType: unknown): unknown {
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) {
    return actual;
  }
  const object = actual as Record<string, unknown>;
  if (filterType === "number") {
    for (const key of ["amount", "value", "min", "max"]) {
      if (typeof object[key] === "number") {
        return object[key];
      }
    }
  }
  if (filterType === "date") {
    for (const key of ["start", "at", "end"]) {
      if (typeof object[key] === "string") {
        return object[key];
      }
    }
  }
  return actual;
}

/** A form field as the kit checks it. */
export interface FieldTypeFormFieldLike extends FieldKitDefinitionLike {
  label: string;
}

/**
 * The form check of a field type: `handled` is false for other types,
 * which keep the form's own checks. Required field types are missing when
 * their value is empty (an amount without a number, a range without
 * bounds…), not only when the value is null.
 */
export function fieldTypeFormCheck(
  field: FieldTypeFormFieldLike,
  value: unknown,
  context: FieldTypeContext & { required?: boolean; requiredMessage: string }
): { handled: boolean; error?: string } {
  const type = field.type;
  if (!isFieldType(type) || type === "image") {
    return { handled: false };
  }
  if (fieldTypeIsEmpty(type, value, field.typeOptions)) {
    return {
      handled: true,
      error: context.required ? context.requiredMessage : undefined,
    };
  }
  const problem = validateFieldType(type, value, field.typeOptions, context);
  if (!problem) {
    return { handled: true };
  }
  const french = (context.locale ?? "en").toLowerCase().startsWith("fr");
  return {
    handled: true,
    error: `${field.label}${french ? " : " : ": "}${problem}`,
  };
}
