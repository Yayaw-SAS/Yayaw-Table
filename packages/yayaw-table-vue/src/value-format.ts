import { format as formatPattern, isValid, parseISO } from "date-fns";

/**
 * Number and date formatting shared by the React and Vue editions, so a
 * column configured once renders the same text in both.
 */

/** Grouping presets kept from the first React contract. */
export type NumberFormatPreset = "comma" | "dot" | "locale" | "space";

export interface ColumnNumberFormat {
  /** Intl style. Setting `currency` implies `"currency"`. */
  style?: "compact" | "currency" | "decimal" | "percent" | "unit";
  /** BCP 47 locale; defaults to the table locale. */
  locale?: string;
  /** ISO 4217 code such as `"EUR"`. */
  currency?: string;
  /**
   * Row field holding each row's ISO 4217 code: cells read in their row's
   * currency (`currency` is the fallback) and sums, averages and extremes are
   * kept per currency, never mixed (`"1 200,00 € · 300,00 $"`).
   */
  currencyColumn?: string;
  /** Show calculations over several currencies as one converted total. */
  currencyConversion?: CurrencyConversion;
  currencyDisplay?: "code" | "name" | "narrowSymbol" | "symbol";
  /** Intl unit such as `"kilogram"` or `"kilometer-per-hour"`. */
  unit?: string;
  unitDisplay?: "long" | "narrow" | "short";
  /** Fixed decimals. `decimalPlaces` is the earlier Vue name. */
  decimals?: number;
  decimalPlaces?: number;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  /** Replaces the locale's grouping separator; `"none"` removes grouping. */
  thousandsSeparator?: string;
  /** Replaces the locale's decimal separator. */
  decimalSeparator?: string;
  prefix?: string;
  suffix?: string;
  signDisplay?: "always" | "auto" | "exceptZero" | "never";
  /** `"parentheses"` shows negatives as (1,234.00), as in accounting. */
  negative?: "minus" | "parentheses";
  /** Percent input: `"fraction"` (0.25 = 25%, default) or `"whole"` (25 = 25%). */
  percentBase?: "fraction" | "whole";
  /** Render a progress bar beside the value, filled against `max`. */
  display?: "bar" | "number";
  /** Full-bar value; defaults to 1 for fraction percents and 100 otherwise. */
  max?: number;
}

export type NumberFormatConfig = ColumnNumberFormat | NumberFormatPreset;

/**
 * Conversion of per-currency calculations into one currency. `rates` is
 * plain JSON (units of `currency` for one unit of each code); `convert` is an
 * optional host callback asked for codes without a rate. When any currency
 * cannot be converted, the per-currency amounts are shown instead.
 */
export interface CurrencyConversion {
  /** Target ISO 4217 code. */
  currency: string;
  rates?: Record<string, number>;
  convert?: (
    amount: number,
    from: string,
    to: string
  ) => number | null | undefined;
  /** `"converted"` (default) shows the total only, `"both"` adds the amounts. */
  display?: "both" | "converted";
}

const PRESET_SEPARATORS: Record<
  Exclude<NumberFormatPreset, "locale">,
  { thousandsSeparator: string; decimalSeparator: string; decimals: number }
> = {
  space: { thousandsSeparator: " ", decimalSeparator: ".", decimals: 2 },
  dot: { thousandsSeparator: ".", decimalSeparator: ",", decimals: 2 },
  comma: { thousandsSeparator: ",", decimalSeparator: ".", decimals: 2 },
};

/**
 * Presets become explicit options; objects pass through. The `"locale"`
 * preset keeps its historical two decimals at most.
 */
export function resolveNumberFormat(
  config: NumberFormatConfig | undefined
): ColumnNumberFormat {
  if (config === undefined) {
    return {};
  }
  if (config === "locale") {
    return { maximumFractionDigits: 2 };
  }
  return typeof config === "string" ? PRESET_SEPARATORS[config] : config;
}

function numberStyle(options: ColumnNumberFormat): Intl.NumberFormatOptions {
  const style = options.style ?? (options.currency ? "currency" : "decimal");
  if (style === "compact") {
    return { notation: "compact" };
  }
  if (style === "currency") {
    return {
      style,
      currency: options.currency ?? "USD",
      currencyDisplay: options.currencyDisplay,
    };
  }
  if (style === "unit") {
    return { style, unit: options.unit, unitDisplay: options.unitDisplay };
  }
  return { style };
}

function fractionDigits(options: ColumnNumberFormat): Intl.NumberFormatOptions {
  const fixed = options.decimals ?? options.decimalPlaces;
  if (fixed !== undefined) {
    return { minimumFractionDigits: fixed, maximumFractionDigits: fixed };
  }
  return {
    minimumFractionDigits: options.minimumFractionDigits,
    maximumFractionDigits: options.maximumFractionDigits,
  };
}

/** The value Intl receives: whole percents are divided by 100. */
function intlValue(value: number, options: ColumnNumberFormat): number {
  return options.style === "percent" && options.percentBase === "whole"
    ? value / 100
    : value;
}

const EXCEL_NUMBER_PARTS = new Set<Intl.NumberFormatPartTypes>([
  "integer",
  "group",
  "decimal",
  "fraction",
]);

/** Carry display formatting separately from the value stored in an Excel cell. */
export function excelNumberPattern(
  value: number,
  config: NumberFormatConfig,
  locale?: string
): string {
  const options = resolveNumberFormat(config);
  const grouping = options.thousandsSeparator !== "none";
  const formatter = new Intl.NumberFormat(options.locale ?? locale, {
    ...numberStyle(options),
    ...fractionDigits(options),
    numberingSystem: "latn",
    useGrouping: grouping,
  });
  const digits = formatter.resolvedOptions();
  const compact = options.style === "compact";
  const min = digits.minimumFractionDigits ?? 0;
  const max = compact
    ? Math.max(min, fractionDigits(options).maximumFractionDigits ?? 1)
    : (digits.maximumFractionDigits ?? min);
  const decimals = max ? `.${"0".repeat(min)}${"#".repeat(max - min)}` : "";
  const parts = formatter.formatToParts(Math.abs(intlValue(value, options)));
  const displayed = Number(
    parts
      .flatMap((part) => {
        if (part.type === "decimal") {
          return ".";
        }
        return part.type === "integer" || part.type === "fraction"
          ? part.value
          : [];
      })
      .join("")
  );
  const magnitude =
    compact && displayed && parts.some((part) => part.type === "compact")
      ? Math.round(Math.log10(Math.abs(value) / displayed))
      : 0;
  const scale = magnitude > 0 && magnitude % 3 === 0 ? magnitude / 3 : 0;
  const base = grouping && !scale ? "#,##0" : "0";
  const pattern = `${base}${decimals}${",".repeat(scale)}`;
  const literal = (text: string) =>
    text ? `"${text.replaceAll('"', '\\"')}"` : "";
  let wroteNumber = false;
  const formatted = parts
    .map((part) => {
      if (EXCEL_NUMBER_PARTS.has(part.type)) {
        if (wroteNumber) {
          return "";
        }
        wroteNumber = true;
        return pattern;
      }
      if (part.type === "compact" && !scale) {
        return "";
      }
      if (part.type === "percentSign" && options.percentBase !== "whole") {
        return "%";
      }
      if (part.type === "currency") {
        return `[$${part.value}]`;
      }
      return literal(part.value);
    })
    .join("");
  const positive = `${literal(options.prefix ?? "")}${formatted}${literal(options.suffix ?? "")}`;
  if (options.negative === "parentheses") {
    return `${positive};(${positive})`;
  }
  return positive;
}

export function formatNumberValue(
  value: unknown,
  config?: NumberFormatConfig,
  fallbackLocale?: string
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return String(value);
  }
  const options = resolveNumberFormat(config);
  const parentheses = options.negative === "parentheses" && numeric < 0;
  const formatter = new Intl.NumberFormat(options.locale ?? fallbackLocale, {
    ...numberStyle(options),
    ...fractionDigits(options),
    signDisplay: parentheses ? "never" : options.signDisplay,
    useGrouping: options.thousandsSeparator !== "none",
  });
  const text = formatter
    .formatToParts(intlValue(parentheses ? -numeric : numeric, options))
    .map((part) => {
      if (part.type === "group" && options.thousandsSeparator !== undefined) {
        return options.thousandsSeparator === "none"
          ? ""
          : options.thousandsSeparator;
      }
      if (part.type === "decimal" && options.decimalSeparator !== undefined) {
        return options.decimalSeparator;
      }
      return part.value;
    })
    .join("");
  const affixed = `${options.prefix ?? ""}${text}${options.suffix ?? ""}`;
  return parentheses ? `(${affixed})` : affixed;
}

/** Fill ratio from 0 to 1 for the `display: "bar"` rendering. */
export function numberBarRatio(
  value: unknown,
  config?: NumberFormatConfig
): number | undefined {
  const options = resolveNumberFormat(config);
  const numeric = typeof value === "number" ? value : Number(value);
  if (options.display !== "bar" || !Number.isFinite(numeric)) {
    return;
  }
  const fraction =
    options.style === "percent" && options.percentBase !== "whole";
  const max = options.max ?? (fraction ? 1 : 100);
  return max > 0 ? Math.min(1, Math.max(0, numeric / max)) : 0;
}

/** Every date preset understood by both editions. */
export const DATE_DISPLAY_PRESETS = [
  "localized-short",
  "localized-medium",
  "localized-long",
  "month-name-long",
  "month-year",
  "dmy-numeric",
  "dmy-short",
  "mdy-numeric",
  "mdy-short",
  "iso-date",
  "iso",
  "date",
  "short",
  "long",
  "dateTime",
  "time",
  "relative",
] as const;

export type DateDisplayPreset = (typeof DATE_DISPLAY_PRESETS)[number];

export interface ColumnDateFormat {
  preset?: DateDisplayPreset;
  /** date-fns pattern such as `"dd MMM yyyy"`; wins over the preset. */
  pattern?: string;
  locale?: string;
  /**
   * IANA zone such as `"Europe/Paris"`, for presets and patterns alike.
   * Date-only values are calendar days and never shift.
   */
  timeZone?: string;
  /** Force a 12- or 24-hour clock where a time is shown. */
  hour12?: boolean;
  /** Reference instant for `"relative"`, mainly for tests. */
  now?: Date;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Date-only strings are calendar days in local time; other values are instants. */
export function parseDateValue(value: unknown): Date | undefined {
  if (value === null || value === undefined || value === "") {
    return;
  }
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "string") {
    date = DATE_ONLY.test(value)
      ? new Date(`${value}T00:00:00`)
      : parseISO(value);
    if (!isValid(date)) {
      // Formats the browser accepted before, such as "2026/09/05".
      date = new Date(value);
    }
  } else {
    date = new Date(value as number);
  }
  return isValid(date) ? date : undefined;
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
];

function relative(date: Date, locale: string | undefined, now: Date): string {
  const seconds = (date.getTime() - now.getTime()) / 1000;
  const [unit, size] = RELATIVE_UNITS.find(
    ([, length]) => Math.abs(seconds) >= length
  ) ??
    RELATIVE_UNITS.at(-1) ?? ["second", 1];
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    Math.round(seconds / size),
    unit
  );
}

const INTL_PRESETS: Partial<
  Record<DateDisplayPreset, Intl.DateTimeFormatOptions>
> = {
  "localized-short": { dateStyle: "short" },
  short: { dateStyle: "short" },
  "localized-medium": { dateStyle: "medium" },
  date: { dateStyle: "medium" },
  "localized-long": { dateStyle: "long" },
  long: { dateStyle: "full" },
  "month-name-long": { day: "2-digit", month: "long", year: "numeric" },
  "month-year": { month: "long", year: "numeric" },
  dateTime: { dateStyle: "medium", timeStyle: "short" },
  time: { timeStyle: "short" },
};

function numericParts(date: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone,
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return { day: get("day"), month: get("month"), year: get("year") };
}

function numericPreset(
  preset: DateDisplayPreset,
  date: Date,
  timeZone?: string
): string | undefined {
  const { day, month, year } = numericParts(date, timeZone);
  const short = year.slice(-2);
  switch (preset) {
    case "dmy-numeric":
      return `${day}/${month}/${year}`;
    case "dmy-short":
      return `${day}/${month}/${short}`;
    case "mdy-numeric":
      return `${month}/${day}/${year}`;
    case "mdy-short":
      return `${month}/${day}/${short}`;
    case "iso-date":
      return `${year}-${month}-${day}`;
    default:
      return;
  }
}

const KNOWN_TIME_ZONES = new Map<string, boolean>();

/** The zone when Intl knows it; an unknown zone shows local time. */
function knownTimeZone(timeZone: string | undefined): string | undefined {
  if (!timeZone) {
    return;
  }
  let known = KNOWN_TIME_ZONES.get(timeZone);
  if (known === undefined) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
      known = true;
    } catch {
      known = false;
    }
    KNOWN_TIME_ZONES.set(timeZone, known);
  }
  return known ? timeZone : undefined;
}

/** A date-only string is a calendar day: no time zone moves it. */
function isCalendarDay(value: unknown): boolean {
  return typeof value === "string" && DATE_ONLY.test(value);
}

/**
 * The wall-clock time of an instant in `timeZone`, as a local Date, so a
 * date-fns pattern prints the zone's day and hour.
 */
function wallClock(date: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value ?? 0);
  const local = new Date(date.getTime());
  local.setFullYear(part("year"), part("month") - 1, part("day"));
  local.setHours(
    part("hour"),
    part("minute"),
    part("second"),
    date.getMilliseconds()
  );
  return local;
}

const LOCAL_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?$/;

/** Milliseconds `timeZone` is ahead of UTC at an instant. */
function zoneOffset(time: number, timeZone: string): number {
  const clock = wallClock(new Date(time), timeZone);
  const asUtc = Date.UTC(
    clock.getFullYear(),
    clock.getMonth(),
    clock.getDate(),
    clock.getHours(),
    clock.getMinutes(),
    clock.getSeconds(),
    clock.getMilliseconds()
  );
  return asUtc - time;
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

/**
 * A date and time as a `datetime-local` input shows it, `YYYY-MM-DDTHH:mm`:
 * the wall-clock time of the instant in `timeZone` (the runtime's, the
 * viewer's in a browser, without one). A day alone reads as its midnight.
 * Empty when the value is not a date.
 */
export function dateTimeInputValue(value: unknown, timeZone?: string): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  if (typeof value === "string" && LOCAL_DATE_TIME.test(value.trim())) {
    // A wall-clock time without a zone is already what the input shows.
    return value.trim().slice(0, 16).replace(" ", "T");
  }
  const date = parseDateValue(value);
  if (!date) {
    return "";
  }
  const zone = isCalendarDay(value) ? undefined : knownTimeZone(timeZone);
  const clock = zone ? wallClock(date, zone) : date;
  return `${String(clock.getFullYear()).padStart(4, "0")}-${twoDigits(clock.getMonth() + 1)}-${twoDigits(clock.getDate())}T${twoDigits(clock.getHours())}:${twoDigits(clock.getMinutes())}`;
}

/**
 * The instant a `datetime-local` input names, as an ISO 8601 string in UTC
 * (`"2026-10-11T07:30:00.000Z"`): the input's wall-clock time read in
 * `timeZone` (the runtime's without one). Empty text gives `""`; text that is
 * not a date and time gives `undefined`.
 */
export function dateTimeFromInput(
  text: string,
  timeZone?: string
): string | undefined {
  const value = text.trim();
  if (!value) {
    return "";
  }
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match) {
    const date = parseDateValue(value);
    return date ? date.toISOString() : undefined;
  }
  const [year, month, day, hour, minute, second] = match
    .slice(1)
    .map((part) => Number(part ?? 0));
  const zone = knownTimeZone(timeZone);
  if (!zone) {
    const local = new Date(
      year ?? 0,
      (month ?? 1) - 1,
      day ?? 1,
      hour ?? 0,
      minute ?? 0,
      second ?? 0
    );
    return Number.isFinite(local.getTime()) ? local.toISOString() : undefined;
  }
  const asUtc = Date.UTC(
    year ?? 0,
    (month ?? 1) - 1,
    day ?? 1,
    hour ?? 0,
    minute ?? 0,
    second ?? 0
  );
  // The zone's offset at the guess, then at the corrected instant (DST edges).
  const first = asUtc - zoneOffset(asUtc, zone);
  const instant = asUtc - zoneOffset(first, zone);
  return Number.isFinite(instant) ? new Date(instant).toISOString() : undefined;
}

function formatWithPattern(
  date: Date,
  pattern: string,
  timeZone: string | undefined
): string | undefined {
  try {
    return formatPattern(timeZone ? wallClock(date, timeZone) : date, pattern);
  } catch {
    // A pattern date-fns rejects falls back to the preset.
    return;
  }
}

/**
 * A date as its column shows it: the pattern wins over the preset, and
 * `timeZone` applies to both. Date-only values are calendar days that no
 * zone shifts.
 */
export function formatDateValue(
  value: unknown,
  options: ColumnDateFormat = {}
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const date = parseDateValue(value);
  if (!date) {
    return String(value);
  }
  const timeZone = isCalendarDay(value)
    ? undefined
    : knownTimeZone(options.timeZone);
  const patterned = options.pattern
    ? formatWithPattern(date, options.pattern, timeZone)
    : undefined;
  if (patterned !== undefined) {
    return patterned;
  }
  const preset = options.preset ?? "localized-short";
  if (preset === "iso") {
    return date.toISOString();
  }
  if (preset === "relative") {
    return relative(date, options.locale, options.now ?? new Date());
  }
  const numeric = numericPreset(preset, date, timeZone);
  if (numeric) {
    return numeric;
  }
  return new Intl.DateTimeFormat(options.locale, {
    ...(INTL_PRESETS[preset] ?? INTL_PRESETS["localized-short"]),
    hour12: options.hour12,
    timeZone,
  }).format(date);
}

/**
 * The format settings a column declares. React and Vue column definitions
 * both fit, so every surface formats a field from the same declaration.
 */
export interface ColumnValueFormat {
  spreadsheetNumberFormat?: import("./spreadsheet-format").SpreadsheetNumberFormat;
  type?: string;
  /** A date column whose values are a date and a time (ISO 8601 instants). */
  withTime?: boolean;
  numberFormat?: NumberFormatConfig;
  dateDisplayPreset?: DateDisplayPreset;
  dateFormat?: string;
  timeZone?: string;
  hour12?: boolean;
  /**
   * The column's value format contract: a registered format id (`"money"`,
   * `"percent"`, `"date"`…, or one added with `defineValueFormat`), or its
   * options, per-row options and per-usage overrides. Without it, the format
   * is derived from `numberFormat`, `dateFormat` and the other fields above.
   */
  valueFormat?: ColumnFormatSpec;
}

/**
 * A column's date options: its pattern, else its preset, else the table's
 * default preset; its time zone and clock apply to each.
 */
export function columnDateFormat(
  column: ColumnValueFormat | undefined,
  locale?: string,
  fallbackPreset?: DateDisplayPreset
): ColumnDateFormat {
  return {
    preset:
      column?.dateDisplayPreset ??
      (column?.withTime ? "dateTime" : fallbackPreset),
    pattern: column?.dateFormat || undefined,
    locale,
    timeZone: column?.timeZone,
    hour12: column?.hour12,
  };
}

/** date-fns tokens, literals and quoted text, as date-fns reads a pattern. */
const PATTERN_TOKENS =
  /[yYQqMLwIdDecihHKkms]o|(\w)\1*|''|'(?:''|[^'])+(?:'|$)|./g;
const DATE_TOKEN = /^[GyYRuQqMLwIdDEeciP]/;
const TIME_TOKEN = /^[aAbBhHKkmsSXxOztTp]/;

/**
 * The date part of a date-fns pattern, for values that are days (chart
 * buckets, filter dates): `"dd/MM/yyyy HH:mm"` gives `"dd/MM/yyyy"`.
 */
export function datePartOfPattern(pattern: string): string | undefined {
  const tokens = pattern.match(PATTERN_TOKENS) ?? [];
  const dated = tokens.map((token) => DATE_TOKEN.test(token));
  const first = dated.indexOf(true);
  const last = dated.lastIndexOf(true);
  if (first < 0) {
    return;
  }
  return tokens
    .slice(first, last + 1)
    .filter((token) => !TIME_TOKEN.test(token))
    .join("");
}

/** Presets that show a day without a time. */
const DAY_PRESETS = new Set<DateDisplayPreset>([
  "localized-short",
  "localized-medium",
  "localized-long",
  "month-name-long",
  "dmy-numeric",
  "dmy-short",
  "mdy-numeric",
  "mdy-short",
  "iso-date",
  "date",
  "short",
  "long",
]);

/**
 * How a column shows a calendar day (a chart day, a filter date): the date
 * part of its pattern or preset, never a time, and no zone shift.
 */
export function columnDayFormat(
  column: ColumnValueFormat | undefined,
  locale?: string,
  fallbackPreset?: DateDisplayPreset
): ColumnDateFormat {
  const preset = column?.dateDisplayPreset ?? fallbackPreset;
  let dayPreset: DateDisplayPreset = "localized-medium";
  if (preset && DAY_PRESETS.has(preset)) {
    dayPreset = preset;
  } else if (preset === "iso") {
    dayPreset = "iso-date";
  }
  return {
    preset: dayPreset,
    pattern: column?.dateFormat
      ? datePartOfPattern(column.dateFormat)
      : undefined,
    locale,
  };
}

/** A calendar day (`YYYY-MM-DD` or a local Date) in its column's day format. */
export function formatColumnDay(
  value: unknown,
  column: ColumnValueFormat | undefined,
  locale?: string,
  fallbackPreset?: DateDisplayPreset
): string {
  return formatDateValue(
    value,
    columnDayFormat(column, locale, fallbackPreset)
  );
}

const CURRENCY_CODE = /^[A-Z]{3}$/;

/** An ISO 4217 code in upper case, or `undefined` for anything else. */
export function currencyCode(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return;
  }
  const code = value.trim().toUpperCase();
  return CURRENCY_CODE.test(code) ? code : undefined;
}

/**
 * The currency a row's amount is in: the row's `currencyColumn` value, else
 * the column's fixed `currency`.
 */
export function rowCurrency(
  config: NumberFormatConfig | undefined,
  row?: Readonly<Record<string, unknown>>
): string | undefined {
  if (!config || typeof config === "string") {
    return;
  }
  const own =
    config.currencyColumn && row
      ? currencyCode(row[config.currencyColumn])
      : undefined;
  return own ?? currencyCode(config.currency);
}

/** The number format with the row's currency, when the column reads one. */
export function rowNumberFormat(
  config: NumberFormatConfig | undefined,
  row?: Readonly<Record<string, unknown>>
): NumberFormatConfig | undefined {
  if (!(config && typeof config !== "string" && config.currencyColumn)) {
    return config;
  }
  const currency = rowCurrency(config, row);
  return currency ? { ...config, currency } : config;
}

/**
 * A number in its column's format and the table locale; with the row, in the
 * row's currency when the column has a `currencyColumn`.
 */
export function formatColumnNumber(
  value: unknown,
  column: ColumnValueFormat | undefined,
  locale?: string,
  row?: Readonly<Record<string, unknown>>
): string {
  if (column?.valueFormat) {
    return displayWithContract(value, column, locale, row);
  }
  return formatNumberValue(
    value,
    rowNumberFormat(column?.numberFormat, row),
    locale
  );
}

/** A date in its column's pattern or preset, time zone and clock. */
export function formatColumnDate(
  value: unknown,
  column: ColumnValueFormat | undefined,
  locale?: string,
  fallbackPreset?: DateDisplayPreset
): string {
  if (column?.valueFormat) {
    return displayWithContract(
      value,
      column,
      locale,
      undefined,
      fallbackPreset
    );
  }
  return formatDateValue(
    value,
    columnDateFormat(column, locale, fallbackPreset)
  );
}

/** Calculations whose result is a value of the column: same unit, same format. */
const VALUE_CALCULATIONS = new Set([
  "sum",
  "average",
  "median",
  "min",
  "max",
  "range",
]);

/**
 * A footer, group or widget calculation as people read it. Sums, averages,
 * medians, extremes and ranges keep the column's number format; a date
 * column's earliest and latest values keep its date format and its range
 * reads in days. Counts stay plain whole numbers and `percent_*` shares
 * (0–100) plain percents, in the table locale.
 */
export function formatColumnCalculation(
  value: unknown,
  calculation: string,
  column: ColumnValueFormat | undefined,
  locale?: string,
  fallbackPreset?: DateDisplayPreset
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const numeric = typeof value === "number" ? value : Number(value);
  if (calculation.startsWith("percent_")) {
    return Number.isFinite(numeric)
      ? new Intl.NumberFormat(locale, {
          style: "percent",
          maximumFractionDigits: 0,
        }).format(numeric / 100)
      : String(value);
  }
  if (!VALUE_CALCULATIONS.has(calculation)) {
    return Number.isFinite(numeric)
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
          numeric
        )
      : String(value);
  }
  if (column?.type === "date") {
    if (calculation !== "range") {
      return formatColumnDate(value, column, locale, fallbackPreset);
    }
    return Number.isFinite(numeric)
      ? new Intl.NumberFormat(locale, {
          style: "unit",
          unit: "day",
          unitDisplay: "narrow",
          maximumFractionDigits: 0,
        }).format(numeric)
      : String(value);
  }
  return formatColumnNumber(value, column, locale);
}

/**
 * Number and date values in their column's format; `undefined` for the other
 * types, whose text (option labels, places, links) each surface owns.
 */
export function formatColumnValue(
  value: unknown,
  column: ColumnValueFormat | undefined,
  locale?: string,
  fallbackPreset?: DateDisplayPreset,
  row?: Readonly<Record<string, unknown>>
): string | undefined {
  if (column?.valueFormat) {
    return displayWithContract(value, column, locale, row, fallbackPreset);
  }
  if (column?.type === "number") {
    return formatColumnNumber(value, column, locale, row);
  }
  if (column?.type === "date") {
    return formatColumnDate(value, column, locale, fallbackPreset);
  }
  return;
}

/**
 * Whether a card property has nothing to show (null, blank text, empty list);
 * compact board cards leave such properties out in both editions.
 */
export function isBlankCardValue(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === "string") {
    return value.trim() === "";
  }
  return Array.isArray(value) && value.length === 0;
}

/** Amounts by ISO 4217 code; `""` holds rows without a currency. */
export type CurrencyAmounts = Record<string, number>;

/** A calculation kept per currency, with its converted total when possible. */
export interface CurrencyCalculationResult {
  /** The converted total, the only currency's value, or `null` when mixed. */
  raw: number | null;
  label: string;
  byCurrency: CurrencyAmounts;
  /** Set when `currencyConversion` converted every currency. */
  converted?: { currency: string; value: number };
}

const CURRENCY_SEPARATOR = " · ";
const NO_CURRENCY = "";

/** True when a column's calculations are kept per currency. */
export function hasCurrencyColumn(
  column: ColumnValueFormat | undefined
): boolean {
  const config = column?.numberFormat;
  return Boolean(config && typeof config !== "string" && config.currencyColumn);
}

/** One value calculation over sorted numbers; `null` without numbers. */
function numericCalculation(
  numbers: number[],
  calculation: string
): number | null {
  const first = numbers.at(0);
  const last = numbers.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  const sum = numbers.reduce((total, value) => total + value, 0);
  switch (calculation) {
    case "sum":
      return sum;
    case "average":
      return sum / numbers.length;
    case "median": {
      const middle = Math.floor(numbers.length / 2);
      const upper = numbers[middle] ?? last;
      return numbers.length % 2 === 0
        ? ((numbers[middle - 1] ?? upper) + upper) / 2
        : upper;
    }
    case "min":
      return first;
    case "max":
      return last;
    case "range":
      return last - first;
    default:
      return null;
  }
}

/** One amount in the target currency, or `undefined` without a rate. */
function convertAmount(
  amount: number,
  from: string,
  conversion: CurrencyConversion
): number | undefined {
  const target = currencyCode(conversion.currency);
  if (!(target && from)) {
    return;
  }
  if (from === target) {
    return amount;
  }
  const rate = conversion.rates?.[from];
  if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
    return amount * rate;
  }
  const converted = conversion.convert?.(amount, from, target);
  return typeof converted === "number" && Number.isFinite(converted)
    ? converted
    : undefined;
}

/** Codes in a stable order: alphabetical, amounts without a currency last. */
const currencyOrder = (codes: Iterable<string>): string[] =>
  [...codes].sort((left, right) => {
    if (left === NO_CURRENCY || right === NO_CURRENCY) {
      return left === NO_CURRENCY ? 1 : -1;
    }
    return left.localeCompare(right);
  });

/** One amount in its currency, in the column's format otherwise. */
function formatCurrencyAmount(
  amount: number,
  code: string,
  calculation: string,
  column: ColumnValueFormat | undefined,
  locale?: string
): string {
  const config = resolveNumberFormat(column?.numberFormat);
  const numberFormat: ColumnNumberFormat = code
    ? { ...config, style: "currency", currency: code }
    : {
        ...config,
        style: config.style === "currency" ? "decimal" : config.style,
        currency: undefined,
      };
  return formatColumnCalculation(
    amount,
    calculation,
    { ...column, type: "number", numberFormat },
    locale
  );
}

/**
 * Per-currency amounts as people read them: one amount per currency joined
 * with " · ", or one converted total. Sums convert per currency; other
 * calculations convert only from the values (see `calculateCurrencyColumn`).
 */
export function formatCurrencyAmounts(
  byCurrency: CurrencyAmounts,
  calculation: string,
  column: ColumnValueFormat | undefined,
  locale?: string,
  converted?: { currency: string; value: number }
): string {
  const parts = currencyOrder(Object.keys(byCurrency)).map((code) =>
    formatCurrencyAmount(
      byCurrency[code] ?? 0,
      code,
      calculation,
      column,
      locale
    )
  );
  const breakdown = parts.length ? parts.join(CURRENCY_SEPARATOR) : "—";
  if (!converted) {
    return breakdown;
  }
  const total = formatCurrencyAmount(
    converted.value,
    converted.currency,
    calculation,
    column,
    locale
  );
  const config = column?.numberFormat;
  const both =
    config &&
    typeof config !== "string" &&
    config.currencyConversion?.display === "both";
  return both && parts.length > 1 ? `${total} (${breakdown})` : total;
}

/** The conversion a column declares, when it has a usable target. */
function columnConversion(
  column: ColumnValueFormat | undefined
): CurrencyConversion | undefined {
  const config = column?.numberFormat;
  if (!config || typeof config === "string" || !config.currencyConversion) {
    return;
  }
  return currencyCode(config.currencyConversion.currency)
    ? config.currencyConversion
    : undefined;
}

/**
 * Per-currency amounts a host computed (`actions.aggregate` answering
 * `byCurrency`): only sums add up across currencies, so only sums convert.
 */
export function currencyAmountsResult(
  byCurrency: CurrencyAmounts,
  calculation: string,
  column: ColumnValueFormat | undefined,
  locale?: string
): CurrencyCalculationResult {
  const amounts: CurrencyAmounts = {};
  for (const [code, amount] of Object.entries(byCurrency)) {
    const numeric = Number(amount);
    if (Number.isFinite(numeric)) {
      amounts[currencyCode(code) ?? NO_CURRENCY] = numeric;
    }
  }
  const codes = Object.keys(amounts);
  const conversion = columnConversion(column);
  let converted: CurrencyCalculationResult["converted"];
  if (conversion && calculation === "sum" && codes.length > 1) {
    const values = codes.map((code) =>
      convertAmount(amounts[code] ?? 0, code, conversion)
    );
    if (values.every((value) => value !== undefined)) {
      converted = {
        currency: currencyCode(conversion.currency) ?? conversion.currency,
        value: values.reduce<number>((total, value) => total + (value ?? 0), 0),
      };
    }
  }
  const only =
    codes.length === 1 ? amounts[codes[0] ?? NO_CURRENCY] : undefined;
  return {
    raw: converted?.value ?? only ?? null,
    label: formatCurrencyAmounts(
      amounts,
      calculation,
      column,
      locale,
      converted
    ),
    byCurrency: amounts,
    converted,
  };
}

const toFiniteNumber = (value: unknown): number | undefined => {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean"
  ) {
    return;
  }
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
};

/** Finite values grouped by their row's currency. */
function valuesByCurrency(
  values: readonly unknown[],
  rows: readonly Readonly<Record<string, unknown>>[],
  column: ColumnValueFormat | undefined
): Map<string, number[]> {
  const grouped = new Map<string, number[]>();
  for (const [index, value] of values.entries()) {
    const numeric = toFiniteNumber(value);
    if (numeric === undefined) {
      continue;
    }
    const code = rowCurrency(column?.numberFormat, rows[index]) ?? NO_CURRENCY;
    const list = grouped.get(code) ?? [];
    list.push(numeric);
    grouped.set(code, list);
  }
  return grouped;
}

/** The calculation over every value converted first, when all convert. */
function convertedCalculation(
  grouped: Map<string, number[]>,
  calculation: string,
  conversion: CurrencyConversion
): CurrencyCalculationResult["converted"] {
  const all = [...grouped].flatMap(([code, numbers]) =>
    numbers.map((amount) => convertAmount(amount, code, conversion))
  );
  const amounts = all.filter(
    (amount): amount is number => amount !== undefined
  );
  if (amounts.length !== all.length) {
    return;
  }
  const value = numericCalculation(
    amounts.sort((left, right) => left - right),
    calculation
  );
  return value === null
    ? undefined
    : {
        currency: currencyCode(conversion.currency) ?? conversion.currency,
        value,
      };
}

/**
 * A value calculation (sum, average, median, min, max, range) over a column
 * whose rows carry their currency: computed per currency and never mixed.
 * With `currencyConversion` covering every currency, each value is converted
 * first and the calculation runs once in the target currency. `undefined`
 * when the column has no `currencyColumn` or the calculation is a count.
 */
export function calculateCurrencyColumn(
  values: readonly unknown[],
  rows: readonly Readonly<Record<string, unknown>>[],
  calculation: string,
  column: ColumnValueFormat | undefined,
  locale?: string
): CurrencyCalculationResult | undefined {
  if (!(VALUE_CALCULATIONS.has(calculation) && hasCurrencyColumn(column))) {
    return;
  }
  const grouped = valuesByCurrency(values, rows, column);
  const byCurrency: CurrencyAmounts = {};
  for (const [code, numbers] of grouped) {
    const result = numericCalculation(
      numbers.sort((left, right) => left - right),
      calculation
    );
    if (result !== null) {
      byCurrency[code] = result;
    }
  }
  const conversion = columnConversion(column);
  const converted =
    conversion && grouped.size > 1
      ? convertedCalculation(grouped, calculation, conversion)
      : undefined;
  const codes = Object.keys(byCurrency);
  const only =
    codes.length === 1 ? byCurrency[codes[0] ?? NO_CURRENCY] : undefined;
  return {
    raw: converted?.value ?? only ?? null,
    label: formatCurrencyAmounts(
      byCurrency,
      calculation,
      column,
      locale,
      converted
    ),
    byCurrency,
    converted,
  };
}

// Value format contract ------------------------------------------------------
//
// One declaration per column drives every surface: how a value is displayed,
// typed (a tolerant `parse` and a derived editor), exported, synced, imported
// and filtered. Formats are registered by id (`defineValueFormat`); the
// built-in ones cover numbers, money, percents, units, compact numbers,
// dates, dates and times, times and durations. Options cascade from the
// library's defaults to the table's (`formats.defaults`), the column's and
// finally the row's: any option may be a function of the row.

/** Where a value is shown or read. */
export type ValueFormatUsage =
  | "display"
  | "edit"
  | "export"
  | "filter"
  | "sync";

/** A row a format reads its per-row options from. */
export type FormatRow = Readonly<Record<string, unknown>>;

/** An option given as is, or computed from the row (a currency, a unit…). */
export type RowOption<T> = T | ((row: FormatRow | undefined) => T | undefined);

/** What an empty input stores: `null` (default), `0`, `""` or nothing. */
export type EmptyValueMode = "empty-string" | "null" | "undefined" | "zero";

/** Day order of typed and edited dates. */
export type DateOrder = "dmy" | "mdy" | "ymd";

/** Options every format understands; each one may depend on the row. */
export interface ValueFormatOptions {
  locale?: string;
  timeZone?: RowOption<string>;
  currency?: RowOption<string>;
  /** Row field holding each row's ISO 4217 code. */
  currencyColumn?: string;
  currencyDisplay?: ColumnNumberFormat["currencyDisplay"];
  unit?: RowOption<string>;
  unitDisplay?: ColumnNumberFormat["unitDisplay"];
  decimals?: RowOption<number>;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  thousandsSeparator?: string;
  decimalSeparator?: string;
  prefix?: RowOption<string>;
  suffix?: RowOption<string>;
  signDisplay?: ColumnNumberFormat["signDisplay"];
  negative?: ColumnNumberFormat["negative"];
  percentBase?: ColumnNumberFormat["percentBase"];
  display?: ColumnNumberFormat["display"];
  /** Smallest and largest accepted values, shown before typing. */
  min?: RowOption<number>;
  max?: RowOption<number>;
  step?: RowOption<number>;
  /** date-fns display pattern; its day order drives typing too. */
  pattern?: string;
  preset?: DateDisplayPreset;
  hour12?: boolean;
  /** Day order of typed dates; the locale's by default. */
  dateOrder?: DateOrder;
  /** First day of the calendar's week (0 = Sunday); the locale's by default. */
  weekStartsOn?: number;
  /** Unit of a duration's stored number. */
  durationUnit?: "hours" | "minutes" | "seconds";
  empty?: EmptyValueMode;
}

type Resolved<T> = T extends (row: FormatRow | undefined) => unknown
  ? never
  : T;

/** Options with every row function resolved, and a locale. */
export type ResolvedValueFormatOptions = {
  [K in keyof ValueFormatOptions]?: Resolved<ValueFormatOptions[K]>;
} & { locale: string };

/** Table-wide defaults (`formats.defaults`): language, zone, currency, separators. */
export interface ValueFormatDefaults {
  locale?: string;
  timeZone?: string;
  currency?: string;
  thousandsSeparator?: string;
  decimalSeparator?: string;
  dateOrder?: DateOrder;
  weekStartsOn?: number;
  hour12?: boolean;
  empty?: EmptyValueMode;
}

export interface ValueFormatContext {
  usage: ValueFormatUsage;
  locale: string;
  row?: FormatRow;
  options: ResolvedValueFormatOptions;
}

/** Why typed text was refused; field kits turn the code into a translated message. */
export type ValueParseError =
  | "date"
  | "duration"
  | "invalid"
  | "max"
  | "min"
  | "number"
  | "time";

export type ValueParseResult =
  | { ok: true; value: unknown }
  | { ok: false; error: ValueParseError; text: string };

/** The editor kind a format asks for. */
export type ValueEditorKind =
  | "date"
  | "dateTime"
  | "duration"
  | "number"
  | "text"
  | "time";

/** What an editor needs before typing starts. */
export interface ValueFormatEditor {
  kind: ValueEditorKind;
  inputMode: "decimal" | "numeric" | "text";
  prefix?: string;
  suffix?: string;
  decimals?: number;
  step?: number;
  min?: number;
  max?: number;
  /** Shape of the expected text, such as `dd/mm/yyyy` or `jj/mm/aaaa`. */
  placeholder?: string;
  timeZone?: string;
  weekStartsOn: number;
  dateOrder?: DateOrder;
}

/** A value as a spreadsheet cell: typed, with its display pattern. */
export interface ValueExport {
  value: unknown;
  type: "boolean" | "date" | "number" | "string";
  /** Excel number format, when the cell is a number or a date. */
  pattern?: string;
  /** The value as the column shows it (formatted CSV). */
  text: string;
}

/** A named format: what `defineValueFormat` registers. */
export interface ValueFormatDefinition {
  id: string;
  kind: ValueEditorKind;
  /** Options applied before the table's and the column's. */
  defaults?: ValueFormatOptions;
  format: (value: unknown, context: ValueFormatContext) => string;
  parse: (text: string, context: ValueFormatContext) => ValueParseResult;
  editor?: (context: ValueFormatContext) => Partial<ValueFormatEditor>;
  /** The text an editor starts from (exact, without grouping or symbols). */
  editText?: (value: unknown, context: ValueFormatContext) => string;
  toExport?: (value: unknown, context: ValueFormatContext) => ValueExport;
  /** The value sent to a server, a connector or a file (raw). */
  serialize?: (value: unknown, context: ValueFormatContext) => unknown;
  /** A value read from an import, a connector or a server. */
  deserialize?: (raw: unknown, context: ValueFormatContext) => unknown;
  compare?: (
    left: unknown,
    right: unknown,
    context: ValueFormatContext
  ) => number;
}

/** Overrides of one usage (display, edit, export, sync or filter). */
export interface ColumnFormatUsage {
  id?: string;
  options?: ValueFormatOptions;
  format?: ValueFormatDefinition["format"];
  parse?: ValueFormatDefinition["parse"];
}

/** A column's format: an id, or options with per-row and per-usage overrides. */
export interface ColumnFormatConfig {
  /** Registered format id; derived from the column's type and fields by default. */
  id?: string;
  options?: ValueFormatOptions;
  /** Last step of the cascade: options for one row. */
  row?: (row: FormatRow) => ValueFormatOptions | undefined;
  /** Table defaults, set by `applyTableFormats`. */
  defaults?: ValueFormatDefaults;
  display?: ColumnFormatUsage;
  edit?: ColumnFormatUsage;
  export?: ColumnFormatUsage;
  sync?: ColumnFormatUsage;
  filter?: ColumnFormatUsage;
}

export type ColumnFormatSpec = ColumnFormatConfig | string;

/** Table option `formats`: defaults and the table's own named formats. */
export interface TableFormatsConfig {
  defaults?: ValueFormatDefaults;
  definitions?: ValueFormatDefinition[];
}

// Locale helpers ---------------------------------------------------------------

const NUMBER_SEPARATORS = new Map<string, { decimal: string; group: string }>();

/** The decimal and grouping separators of a locale. */
export function localeNumberSeparators(locale: string): {
  decimal: string;
  group: string;
} {
  const cached = NUMBER_SEPARATORS.get(locale);
  if (cached) {
    return cached;
  }
  let decimal = ".";
  let group = ",";
  try {
    for (const part of new Intl.NumberFormat(locale).formatToParts(12_345.6)) {
      if (part.type === "decimal") {
        decimal = part.value;
      } else if (part.type === "group") {
        group = part.value;
      }
    }
  } catch {
    // An unknown locale keeps the English separators.
  }
  const separators = { decimal, group };
  NUMBER_SEPARATORS.set(locale, separators);
  return separators;
}

const DATE_ORDERS = new Map<string, DateOrder>();

/** The order a locale writes day, month and year in. */
export function localeDateOrder(locale: string): DateOrder {
  const cached = DATE_ORDERS.get(locale);
  if (cached) {
    return cached;
  }
  let order: DateOrder = "mdy";
  try {
    const types = new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
      .formatToParts(new Date(2026, 10, 22))
      .map((part) => part.type)
      .filter((type) => type === "day" || type === "month" || type === "year");
    if (types[0] === "year") {
      order = "ymd";
    } else if (types[0] === "day") {
      order = "dmy";
    }
  } catch {
    // An unknown locale keeps the month first.
  }
  DATE_ORDERS.set(locale, order);
  return order;
}

interface WeekInfo {
  firstDay?: number;
}

/** First day of a locale's week (0 = Sunday): Monday in French, Sunday in US English. */
export function localeWeekStart(locale: string): number {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => WeekInfo;
      weekInfo?: WeekInfo;
    };
    const firstDay = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay;
    if (firstDay) {
      return firstDay % 7;
    }
  } catch {
    // An unknown locale falls back below.
  }
  const language = locale.toLowerCase();
  return language === "en" || language.startsWith("en-us") ? 0 : 1;
}

const DAY_TOKEN = /^d/;
const MONTH_TOKEN = /^[ML]/;
const YEAR_TOKEN = /^[yY]/;
const PATTERN_TIME_TOKEN = /^[hHkKm]/;

/** The order of a date-fns pattern's day and month, when it has both. */
function patternDateOrder(pattern: string | undefined): DateOrder | undefined {
  if (!pattern) {
    return;
  }
  const tokens = pattern.match(PATTERN_TOKENS) ?? [];
  const index = (letter: RegExp) =>
    tokens.findIndex((token) => letter.test(token));
  const day = index(DAY_TOKEN);
  const month = index(MONTH_TOKEN);
  const year = index(YEAR_TOKEN);
  if (day < 0 || month < 0) {
    return;
  }
  if (year >= 0 && year < month && year < day) {
    return "ymd";
  }
  return day < month ? "dmy" : "mdy";
}

/** Whether a date-fns pattern shows a time. */
function patternHasTime(pattern: string | undefined): boolean {
  return Boolean(
    pattern &&
      (pattern.match(PATTERN_TOKENS) ?? []).some((token) =>
        PATTERN_TIME_TOKEN.test(token)
      )
  );
}

// Number parsing -------------------------------------------------------------

const SPACES = /[\s  ']/g;
const NUMBER_RUN = /\d[\d.,]*/;
const MINUS_SIGN = /[-−]/;
const COMPACT_SUFFIX = /^\s*(k|m|md|mrd|mio|bn|b|g|t)\b\.?/i;
const COMPACT_SCALE: Record<string, number> = {
  k: 1e3,
  m: 1e6,
  mio: 1e6,
  md: 1e9,
  mrd: 1e9,
  bn: 1e9,
  b: 1e9,
  g: 1e9,
  t: 1e12,
};

const fixFloat = (value: number) => Number(value.toPrecision(15));
const TRAILING_SEPARATOR = /[.,]$/;
const FIRST_DIGIT = /\d/;
const LEADING_NUMBER = /^[\d\s.,\u00a0\u202f']+/;
const UTC_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/;
const HOURS_MINUTES = /(\d)\s*h\s*(\d{1,2})\s*$/i;

function decimalSeparatorOf(
  digits: string,
  decimal: string,
  group: string
): string | undefined {
  const dot = digits.lastIndexOf(".");
  const comma = digits.lastIndexOf(",");
  if (dot >= 0 && comma >= 0) {
    return dot > comma ? "." : ",";
  }
  const separator = dot >= 0 ? "." : ",";
  const position = Math.max(dot, comma);
  if (position < 0 || digits.indexOf(separator) !== position) {
    // None, or several of the same: grouping.
    return;
  }
  if (separator === decimal) {
    return separator;
  }
  const groupLike = group.replace(SPACES, "") === separator;
  return groupLike && digits.length - position - 1 === 3
    ? undefined
    : separator;
}

/**
 * A number typed or pasted in any common shape: "12 500,5 €", "€12,500.50",
 * "12500.5", "15.00", "(1 234)", "−3", "1,3 M". The locale breaks ties
 * ("1,234" is 1234 in English, 1.234 in French); `undefined` when the text
 * holds no number.
 */
export function parseLocaleNumber(
  text: string,
  options: {
    locale?: string;
    decimalSeparator?: string;
    thousandsSeparator?: string;
    compact?: boolean;
    prefix?: string;
    suffix?: string;
  } = {}
): number | undefined {
  let source = text.trim();
  for (const affix of [options.prefix, options.suffix]) {
    if (affix?.trim()) {
      source = source.replace(affix.trim(), " ");
    }
  }
  const locale = options.locale ?? "en";
  const separators = localeNumberSeparators(locale);
  const decimal = options.decimalSeparator ?? separators.decimal;
  const group =
    options.thousandsSeparator === "none"
      ? ""
      : (options.thousandsSeparator ?? separators.group);
  const compacted = source.replace(SPACES, "");
  const match = NUMBER_RUN.exec(compacted);
  if (!match) {
    return;
  }
  const before = compacted.slice(0, match.index);
  const after = compacted.slice(match.index + match[0].length);
  const negative =
    (before.includes("(") && after.includes(")")) ||
    MINUS_SIGN.test(before) ||
    MINUS_SIGN.test(after.slice(0, 1));
  const digits = match[0].replace(TRAILING_SEPARATOR, "");
  const separator = decimalSeparatorOf(
    digits,
    decimal === "," ? "," : ".",
    group
  );
  const normalized = separator
    ? `${digits.slice(0, digits.lastIndexOf(separator)).replace(/[.,]/g, "")}.${digits.slice(digits.lastIndexOf(separator) + 1)}`
    : digits.replace(/[.,]/g, "");
  let value = Number(normalized);
  if (!Number.isFinite(value)) {
    return;
  }
  if (options.compact) {
    const suffix = COMPACT_SUFFIX.exec(
      source.slice(source.search(FIRST_DIGIT)).replace(LEADING_NUMBER, "")
    );
    const scale = suffix ? COMPACT_SCALE[suffix[1]?.toLowerCase() ?? ""] : 1;
    value = fixFloat(value * (scale ?? 1));
  }
  return negative ? -value : value;
}

// Date parsing ---------------------------------------------------------------

const MONTH_NAMES = new Map<string, Map<string, number>>();
const ACCENTS = /[̀-ͯ]/g;
const simplify = (word: string) =>
  word.normalize("NFD").replace(ACCENTS, "").replace(/\./g, "").toLowerCase();

/** Month names of a locale and of English, long and short, without accents. */
function monthNames(locale: string): Map<string, number> {
  const cached = MONTH_NAMES.get(locale);
  if (cached) {
    return cached;
  }
  const names = new Map<string, number>();
  for (const language of [locale, "en"]) {
    for (const month of ["long", "short"] as const) {
      try {
        const formatter = new Intl.DateTimeFormat(language, { month });
        for (let index = 0; index < 12; index += 1) {
          const name = simplify(formatter.format(new Date(2026, index, 15)));
          if (!names.has(name)) {
            names.set(name, index + 1);
          }
        }
      } catch {
        // An unknown locale only reads English names.
      }
    }
  }
  MONTH_NAMES.set(locale, names);
  return names;
}

const TIME_PART =
  /(\d{1,2})\s*(?::|h|H)\s*(\d{2})?(?:\s*:\s*(\d{2}))?\s*([ap]\.?\s?m\.?)?|(\d{1,2})\s*([ap]\.?\s?m\.?)/i;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const WORD = /[^\d\W_]+/gu;

interface ClockTime {
  hours: number;
  minutes: number;
  seconds: number;
}

/** A time of day typed as "14:30", "14h30", "2:30 pm" or "2 pm". */
export function parseClockTime(text: string): ClockTime | undefined {
  const match = TIME_PART.exec(text);
  if (!match) {
    return;
  }
  let hours = Number(match[1] ?? match[5]);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const meridiem = (match[4] ?? match[6] ?? "").toLowerCase();
  if (meridiem.startsWith("p") && hours < 12) {
    hours += 12;
  } else if (meridiem.startsWith("a") && hours === 12) {
    hours = 0;
  }
  if (hours > 23 || minutes > 59 || seconds > 59) {
    return;
  }
  return { hours, minutes, seconds };
}

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

function fullYear(year: number, digits: number): number {
  if (digits > 2) {
    return year;
  }
  const century = new Date().getFullYear() - (new Date().getFullYear() % 100);
  const candidate = century + year;
  return candidate > new Date().getFullYear() + 50
    ? candidate - 100
    : candidate;
}

function validDay(year: number, month: number, day: number): boolean {
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * A calendar day typed in any common shape: "15/3/27", "15.03.2027",
 * "2027-03-15", "15 mars 2027", "Mar 15, 2027", "15/3" (this year). The
 * order of numbers follows `order` (the locale's by default). Returns
 * `YYYY-MM-DD`, or `undefined` when the text is not a day.
 */
export function parseLocaleDay(
  text: string,
  options: { locale?: string; order?: DateOrder } = {}
): string | undefined {
  const source = text.trim();
  const iso = ISO_DAY.exec(source.slice(0, 10));
  if (iso && (source.length === 10 || ISO_INSTANT.test(source))) {
    const [year, month, day] = iso.slice(1).map(Number) as [
      number,
      number,
      number,
    ];
    return validDay(year, month, day) ? source.slice(0, 10) : undefined;
  }
  const locale = options.locale ?? "en";
  const withoutTime = source.replace(TIME_PART, " ");
  const numbers = (withoutTime.match(DIGIT_RUNS) ?? []).map((value) => ({
    value: Number(value),
    digits: value.length,
  }));
  const named = monthInText(withoutTime, monthNames(locale));
  const parts =
    named === undefined
      ? numericDayParts(numbers, options.order ?? localeDateOrder(locale))
      : namedMonthDayParts(numbers, named);
  const year = parts.year ?? new Date().getFullYear();
  const { month, day } = parts;
  if (!(month && day && validDay(year, month, day))) {
    return;
  }
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

const DIGIT_RUNS = /\d+/g;

interface NumberPart {
  value: number;
  digits: number;
}

interface DayParts {
  year?: number;
  month?: number;
  day?: number;
}

/** The month a word of the text names, in the locale or in English. */
function monthInText(
  text: string,
  names: Map<string, number>
): number | undefined {
  for (const word of text.match(WORD) ?? []) {
    const found = names.get(simplify(word));
    if (found) {
      return found;
    }
  }
  return;
}

/** "15 mars 2027": the day and the year around a named month. */
function namedMonthDayParts(numbers: NumberPart[], month: number): DayParts {
  const yearIndex = numbers.findIndex(
    (part) => part.digits === 4 || part.value > 31
  );
  const dayPart = numbers.find((_, index) => index !== yearIndex);
  const yearPart =
    numbers[yearIndex] ?? numbers.find((part) => part !== dayPart);
  return {
    month,
    day: dayPart?.value,
    year: yearPart ? fullYear(yearPart.value, yearPart.digits) : undefined,
  };
}

/** "15/3/27", "3/15/27", "2027-03-15": numbers in the reader's order. */
function numericDayParts(numbers: NumberPart[], order: DateOrder): DayParts {
  const [first, second, third] = numbers;
  if (!(first && second)) {
    return {};
  }
  if (first.digits === 4 || order === "ymd") {
    return {
      year: fullYear(first.value, first.digits),
      month: second.value,
      day: third?.value,
    };
  }
  const [day, month] = order === "dmy" ? [first, second] : [second, first];
  return {
    day: day.value,
    month: month.value,
    year: third ? fullYear(third.value, third.digits) : undefined,
  };
}

// Built-in formats -----------------------------------------------------------

const EMPTY_TEXT = "—";

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === "";

function emptyValue(context: ValueFormatContext): unknown {
  switch (context.options.empty) {
    case "zero":
      return 0;
    case "empty-string":
      return "";
    case "undefined":
      return;
    default:
      return null;
  }
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value.trim());
    return Number.isFinite(numeric) ? numeric : undefined;
  }
  return;
};

type NumberStyle = NonNullable<ColumnNumberFormat["style"]>;

/** The `numberFormat` a number format's options stand for. */
function numberOptions(
  style: NumberStyle,
  options: ResolvedValueFormatOptions
): ColumnNumberFormat {
  return {
    style,
    locale: options.locale,
    currency: style === "currency" ? (options.currency ?? "USD") : undefined,
    currencyDisplay: options.currencyDisplay,
    unit: options.unit,
    unitDisplay: options.unitDisplay,
    decimals: options.decimals,
    minimumFractionDigits: options.minimumFractionDigits,
    maximumFractionDigits: options.maximumFractionDigits,
    thousandsSeparator: options.thousandsSeparator,
    decimalSeparator: options.decimalSeparator,
    prefix: options.prefix,
    suffix: options.suffix,
    signDisplay: options.signDisplay,
    negative: options.negative,
    percentBase: options.percentBase,
    display: options.display,
  };
}

/** Exact text an editor starts from: no grouping, the locale's decimal mark. */
function numberEditText(
  value: unknown,
  style: NumberStyle,
  context: ValueFormatContext
): string {
  const numeric = toNumber(value);
  if (numeric === undefined) {
    return isBlank(value) ? "" : String(value);
  }
  const shown =
    style === "percent" && context.options.percentBase !== "whole"
      ? fixFloat(numeric * 100)
      : numeric;
  const decimal =
    context.options.decimalSeparator ??
    localeNumberSeparators(context.locale).decimal;
  return String(shown).replace(".", decimal);
}

function numberAffixes(
  style: NumberStyle,
  options: ResolvedValueFormatOptions
): { prefix?: string; suffix?: string } {
  if (style === "percent") {
    return { suffix: "%" };
  }
  if (style === "currency") {
    const parts = new Intl.NumberFormat(options.locale, {
      style: "currency",
      currency: options.currency ?? "USD",
      currencyDisplay: options.currencyDisplay,
    }).formatToParts(1);
    const symbol = parts.find((part) => part.type === "currency")?.value;
    const first = parts.findIndex((part) => part.type === "currency");
    const integer = parts.findIndex((part) => part.type === "integer");
    return first < integer ? { prefix: symbol } : { suffix: symbol };
  }
  if (style === "unit" && options.unit) {
    try {
      const unit = new Intl.NumberFormat(options.locale, {
        style: "unit",
        unit: options.unit,
        unitDisplay: options.unitDisplay ?? "short",
      })
        .formatToParts(1)
        .find((part) => part.type === "unit")?.value;
      return { suffix: unit };
    } catch {
      return { suffix: options.unit };
    }
  }
  return {
    prefix: options.prefix?.trim() || undefined,
    suffix: options.suffix?.trim() || undefined,
  };
}

function numberFormatDefinition(
  id: string,
  style: NumberStyle,
  defaults?: ValueFormatOptions
): ValueFormatDefinition {
  return {
    id,
    kind: "number",
    defaults,
    format: (value, context) =>
      formatNumberValue(
        value,
        numberOptions(style, context.options),
        context.locale
      ),
    parse(text, context) {
      if (!text.trim()) {
        return { ok: true, value: emptyValue(context) };
      }
      const parsed = parseLocaleNumber(text, {
        locale: context.locale,
        decimalSeparator: context.options.decimalSeparator,
        thousandsSeparator: context.options.thousandsSeparator,
        compact: style === "compact",
        prefix: context.options.prefix,
        suffix: context.options.suffix,
      });
      if (parsed === undefined) {
        return { ok: false, error: "number", text };
      }
      const value =
        style === "percent" && context.options.percentBase !== "whole"
          ? fixFloat(parsed / 100)
          : parsed;
      return { ok: true, value };
    },
    editText: (value, context) => numberEditText(value, style, context),
    editor(context) {
      const decimals = context.options.decimals;
      return {
        kind: "number",
        inputMode: decimals === 0 ? "numeric" : "decimal",
        decimals,
        step:
          context.options.step ??
          (decimals === undefined ? undefined : 10 ** -decimals),
        ...numberAffixes(style, context.options),
      };
    },
    toExport(value, context) {
      const numeric = toNumber(value);
      const text = isBlank(value)
        ? ""
        : formatNumberValue(
            value,
            numberOptions(style, context.options),
            context.locale
          );
      if (numeric === undefined) {
        return { value: isBlank(value) ? null : value, type: "string", text };
      }
      return {
        value: numeric,
        type: "number",
        pattern: excelNumberPattern(
          numeric,
          numberOptions(style, context.options),
          context.locale
        ),
        text,
      };
    },
    serialize: (value) => toNumber(value) ?? (isBlank(value) ? null : value),
    deserialize(raw, context) {
      if (typeof raw === "number" || isBlank(raw)) {
        return isBlank(raw) ? emptyValue(context) : raw;
      }
      const result = this.parse(String(raw), {
        ...context,
        // Synced and imported text is raw: a fraction, not a typed percent.
        options: { ...context.options, percentBase: "whole" },
      });
      return result.ok ? result.value : raw;
    },
    compare: (left, right) => (toNumber(left) ?? 0) - (toNumber(right) ?? 0),
  };
}

/** Text shape of a typed date in a locale: `dd/mm/yyyy`, `jj/mm/aaaa`. */
function datePlaceholder(order: DateOrder, locale: string): string {
  const french = locale.toLowerCase().startsWith("fr");
  const day = french ? "jj" : "dd";
  const year = french ? "aaaa" : "yyyy";
  if (order === "ymd") {
    return `${year}-mm-${day}`;
  }
  return order === "dmy" ? `${day}/mm/${year}` : `mm/${day}/${year}`;
}

function dayText(day: string, order: DateOrder): string {
  const [year, month, date] = day.split("-");
  if (order === "ymd") {
    return day;
  }
  return order === "dmy"
    ? `${date}/${month}/${year}`
    : `${month}/${date}/${year}`;
}

const dateOrderOf = (context: ValueFormatContext): DateOrder =>
  context.options.dateOrder ??
  patternDateOrder(context.options.pattern) ??
  localeDateOrder(context.locale);

/** A stored day (`YYYY-MM-DD`, a Date or an instant) as a calendar day. */
export function calendarDay(value: unknown): string | undefined {
  if (
    typeof value === "string" &&
    ISO_DAY.test(value.slice(0, 10)) &&
    value.length === 10
  ) {
    return value;
  }
  const date = parseDateValue(value);
  return date
    ? `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    : undefined;
}

function dateDisplay(
  value: unknown,
  context: ValueFormatContext,
  preset: DateDisplayPreset
): string {
  return formatDateValue(value, {
    preset: context.options.preset ?? preset,
    pattern: context.options.pattern,
    locale: context.locale,
    timeZone: context.options.timeZone,
    hour12: context.options.hour12,
  });
}

const excelDatePattern = (order: DateOrder, withTime: boolean) => {
  const DAY_PATTERNS: Record<DateOrder, string> = {
    dmy: "dd/mm/yyyy",
    mdy: "mm/dd/yyyy",
    ymd: "yyyy-mm-dd",
  };
  const day = DAY_PATTERNS[order];
  return withTime ? `${day} hh:mm` : day;
};

const dateDefinition: ValueFormatDefinition = {
  id: "date",
  kind: "date",
  format: (value, context) => dateDisplay(value, context, "localized-short"),
  parse(text, context) {
    if (!text.trim()) {
      return { ok: true, value: emptyValue(context) };
    }
    const day = parseLocaleDay(text, {
      locale: context.locale,
      order: dateOrderOf(context),
    });
    return day ? { ok: true, value: day } : { ok: false, error: "date", text };
  },
  editText(value, context) {
    const day = calendarDay(value);
    return day ? dayText(day, dateOrderOf(context)) : "";
  },
  editor: (context) => ({
    kind: "date",
    inputMode: "numeric",
    placeholder: datePlaceholder(dateOrderOf(context), context.locale),
    dateOrder: dateOrderOf(context),
  }),
  toExport(value, context) {
    const day = calendarDay(value);
    return {
      value: day ?? (isBlank(value) ? null : value),
      type: day ? "date" : "string",
      pattern: day ? excelDatePattern(dateOrderOf(context), false) : undefined,
      text: isBlank(value)
        ? ""
        : dateDisplay(value, context, "localized-short"),
    };
  },
  serialize: (value) => calendarDay(value) ?? (isBlank(value) ? null : value),
  deserialize(raw, context) {
    if (isBlank(raw)) {
      return emptyValue(context);
    }
    if (raw instanceof Date) {
      return calendarDay(raw);
    }
    const day =
      parseLocaleDay(String(raw), {
        locale: context.locale,
        order: dateOrderOf(context),
      }) ?? calendarDay(raw);
    return day ?? raw;
  },
  compare: (left, right) =>
    (calendarDay(left) ?? "").localeCompare(calendarDay(right) ?? ""),
};

/** The wall-clock date and time of an instant in a zone, for typing. */
function instantParts(value: unknown, timeZone: string | undefined) {
  const text = dateTimeInputValue(value, timeZone);
  if (!text) {
    return;
  }
  return { day: text.slice(0, 10), time: text.slice(11, 16) };
}

const instantOf = (value: unknown) => parseDateValue(value)?.getTime();

const dateTimeDefinition: ValueFormatDefinition = {
  id: "dateTime",
  kind: "dateTime",
  format: (value, context) => dateDisplay(value, context, "dateTime"),
  parse(text, context) {
    if (!text.trim()) {
      return { ok: true, value: emptyValue(context) };
    }
    if (ISO_INSTANT.test(text.trim()) && UTC_OFFSET.test(text.trim())) {
      const date = parseDateValue(text.trim());
      return date
        ? { ok: true, value: date.toISOString() }
        : { ok: false, error: "date", text };
    }
    const day = parseLocaleDay(text, {
      locale: context.locale,
      order: dateOrderOf(context),
    });
    if (!day) {
      return { ok: false, error: "date", text };
    }
    const typedTime = TIME_PART.test(text);
    const time = typedTime ? parseClockTime(text) : undefined;
    if (typedTime && !time) {
      return { ok: false, error: "time", text };
    }
    const clock = time ?? { hours: 0, minutes: 0, seconds: 0 };
    const value = dateTimeFromInput(
      `${day}T${pad(clock.hours)}:${pad(clock.minutes)}:${pad(clock.seconds)}`,
      context.options.timeZone
    );
    return value ? { ok: true, value } : { ok: false, error: "date", text };
  },
  editText(value, context) {
    const parts = instantParts(value, context.options.timeZone);
    return parts
      ? `${dayText(parts.day, dateOrderOf(context))} ${parts.time}`
      : "";
  },
  editor: (context) => ({
    kind: "dateTime",
    inputMode: "text",
    placeholder: `${datePlaceholder(dateOrderOf(context), context.locale)} hh:mm`,
    timeZone: context.options.timeZone,
    dateOrder: dateOrderOf(context),
  }),
  toExport(value, context) {
    const date = parseDateValue(value);
    return {
      value: date?.toISOString() ?? (isBlank(value) ? null : value),
      type: date ? "date" : "string",
      pattern: date ? excelDatePattern(dateOrderOf(context), true) : undefined,
      text: isBlank(value) ? "" : dateDisplay(value, context, "dateTime"),
    };
  },
  serialize: (value) =>
    parseDateValue(value)?.toISOString() ?? (isBlank(value) ? null : value),
  deserialize(raw, context) {
    if (isBlank(raw)) {
      return emptyValue(context);
    }
    if (raw instanceof Date) {
      return raw.toISOString();
    }
    const result = this.parse(String(raw), context);
    return result.ok ? result.value : raw;
  },
  compare: (left, right) => (instantOf(left) ?? 0) - (instantOf(right) ?? 0),
};

const TIME_VALUE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

const timeDefinition: ValueFormatDefinition = {
  id: "time",
  kind: "time",
  format(value, context) {
    if (isBlank(value)) {
      return EMPTY_TEXT;
    }
    const match = typeof value === "string" ? TIME_VALUE.exec(value) : null;
    if (!match) {
      return dateDisplay(value, context, "time");
    }
    const date = new Date(
      2026,
      0,
      1,
      Number(match[1]),
      Number(match[2]),
      Number(match[3] ?? 0)
    );
    return new Intl.DateTimeFormat(context.locale, {
      timeStyle: match[3] ? "medium" : "short",
      hour12: context.options.hour12,
    }).format(date);
  },
  parse(text, context) {
    if (!text.trim()) {
      return { ok: true, value: emptyValue(context) };
    }
    const time = parseClockTime(text);
    return time
      ? {
          ok: true,
          value: `${pad(time.hours)}:${pad(time.minutes)}${time.seconds ? `:${pad(time.seconds)}` : ""}`,
        }
      : { ok: false, error: "time", text };
  },
  editText: (value) => (typeof value === "string" ? value : ""),
  editor: () => ({ kind: "time", inputMode: "text", placeholder: "hh:mm" }),
  compare: (left, right) =>
    String(left ?? "").localeCompare(String(right ?? "")),
};

const DURATION_PART =
  /(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|heures?|m|min|mins|minutes?|s|sec|secondes?|seconds?)\b/gi;
const DURATION_CLOCK = /^\s*(\d+):(\d{1,2})(?::(\d{1,2}))?\s*$/;
const DURATION_SECONDS = { hours: 3600, minutes: 60, seconds: 1 } as const;

/** "1:30" or "1:30:15": hours, minutes and seconds. */
function clockSeconds(text: string): number | undefined {
  const clock = DURATION_CLOCK.exec(text);
  return clock
    ? Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3] ?? 0)
    : undefined;
}

/** "1 h 30", "90 min", "1,5 heure": amounts with their units. */
function namedSeconds(text: string): number | undefined {
  const compact = text.replace(HOURS_MINUTES, "$1 h $2 min");
  let total: number | undefined;
  for (const match of compact.matchAll(DURATION_PART)) {
    const amount = Number((match[1] ?? "0").replace(",", "."));
    const name = (match[2] ?? "").toLowerCase();
    let factor = 1;
    if (name.startsWith("h")) {
      factor = 3600;
    } else if (name.startsWith("m")) {
      factor = 60;
    }
    total = (total ?? 0) + amount * factor;
  }
  return total;
}

const durationDefinition: ValueFormatDefinition = {
  id: "duration",
  kind: "duration",
  format(value, context) {
    const numeric = toNumber(value);
    if (numeric === undefined) {
      return isBlank(value) ? EMPTY_TEXT : String(value);
    }
    const unit = context.options.durationUnit ?? "minutes";
    const total = Math.round(Math.abs(numeric) * DURATION_SECONDS[unit]);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const parts = [
      hours ? `${hours} h` : "",
      minutes || !(hours || seconds) ? `${minutes} min` : "",
      seconds ? `${seconds} s` : "",
    ].filter(Boolean);
    return `${numeric < 0 ? "-" : ""}${parts.join(" ")}`;
  },
  parse(text, context) {
    if (!text.trim()) {
      return { ok: true, value: emptyValue(context) };
    }
    const unit = context.options.durationUnit ?? "minutes";
    const plain = () => {
      const amount = parseLocaleNumber(text, { locale: context.locale });
      return amount === undefined ? undefined : amount * DURATION_SECONDS[unit];
    };
    const seconds = clockSeconds(text) ?? namedSeconds(text) ?? plain();
    if (seconds === undefined || !Number.isFinite(seconds)) {
      return { ok: false, error: "duration", text };
    }
    return { ok: true, value: fixFloat(seconds / DURATION_SECONDS[unit]) };
  },
  editor: () => ({
    kind: "duration",
    inputMode: "text",
    placeholder: "1 h 30 min",
  }),
  serialize: (value) => toNumber(value) ?? null,
  compare: (left, right) => (toNumber(left) ?? 0) - (toNumber(right) ?? 0),
};

const textDefinition: ValueFormatDefinition = {
  id: "text",
  kind: "text",
  format: (value) => (isBlank(value) ? EMPTY_TEXT : String(value)),
  parse: (text, context) =>
    text === "" && context.options.empty
      ? { ok: true, value: emptyValue(context) }
      : { ok: true, value: text },
  editText: (value) => (isBlank(value) ? "" : String(value)),
  compare: (left, right, context) =>
    String(left ?? "").localeCompare(String(right ?? ""), context.locale),
};

const BUILT_IN_FORMATS: ValueFormatDefinition[] = [
  numberFormatDefinition("number", "decimal"),
  numberFormatDefinition("integer", "decimal", { decimals: 0 }),
  numberFormatDefinition("money", "currency"),
  numberFormatDefinition("percent", "percent"),
  numberFormatDefinition("unit", "unit"),
  numberFormatDefinition("compact", "compact"),
  dateDefinition,
  dateTimeDefinition,
  timeDefinition,
  durationDefinition,
  textDefinition,
];

/** Ids of the formats the library ships. */
export const BUILT_IN_VALUE_FORMATS = BUILT_IN_FORMATS.map(
  (definition) => definition.id
);

const VALUE_FORMATS = new Map<string, ValueFormatDefinition>(
  BUILT_IN_FORMATS.map((definition) => [definition.id, definition])
);

/**
 * Registers a named format (or replaces one) and returns it. Columns then
 * use it with `valueFormat: "<id>"` or `valueFormat: { id, options }`.
 * Missing methods fall back to sensible defaults: the edit text is the
 * displayed text, exports are text, serialize and deserialize keep values.
 */
export function defineValueFormat(
  definition: ValueFormatDefinition
): ValueFormatDefinition {
  VALUE_FORMATS.set(definition.id, definition);
  return definition;
}

/** A registered format, built in or added with `defineValueFormat`. */
export function getValueFormat(id: string): ValueFormatDefinition | undefined {
  return VALUE_FORMATS.get(id);
}

/** Every registered format id. */
export function valueFormatIds(): string[] {
  return [...VALUE_FORMATS.keys()];
}

// Resolution -----------------------------------------------------------------

const NUMBER_STYLE_FORMATS: Record<NumberStyle, string> = {
  decimal: "number",
  currency: "money",
  percent: "percent",
  unit: "unit",
  compact: "compact",
};

/** The format id a column's legacy fields stand for. */
export function columnFormatId(
  column: ColumnValueFormat | undefined
): string | undefined {
  const spec = column?.valueFormat;
  if (typeof spec === "string") {
    return spec;
  }
  if (spec?.id) {
    return spec.id;
  }
  if (column?.type === "number") {
    const options = resolveNumberFormat(column.numberFormat);
    const style = options.style ?? (options.currency ? "currency" : "decimal");
    return NUMBER_STYLE_FORMATS[style];
  }
  if (column?.type === "date") {
    const preset = column.dateDisplayPreset;
    if (preset === "time") {
      return "time";
    }
    return column.withTime ||
      preset === "dateTime" ||
      patternHasTime(column.dateFormat)
      ? "dateTime"
      : "date";
  }
  if (spec) {
    return "text";
  }
  return;
}

/** The options a column's legacy fields stand for. */
function legacyOptions(
  column: ColumnValueFormat | undefined
): ValueFormatOptions {
  if (!column) {
    return {};
  }
  const number =
    column.type === "number" ? resolveNumberFormat(column.numberFormat) : {};
  const options: ValueFormatOptions = {
    ...(number as ValueFormatOptions),
    decimals: number.decimals ?? number.decimalPlaces,
  };
  if (column.type === "date") {
    options.pattern = column.dateFormat || undefined;
    options.preset = column.dateDisplayPreset;
    options.timeZone = column.timeZone;
    options.hour12 = column.hour12;
  }
  return Object.fromEntries(
    Object.entries(options).filter(([, value]) => value !== undefined)
  ) as ValueFormatOptions;
}

const ROW_OPTIONS = new Set<keyof ValueFormatOptions>([
  "timeZone",
  "currency",
  "unit",
  "decimals",
  "prefix",
  "suffix",
  "min",
  "max",
  "step",
]);

function resolveOptions(
  options: ValueFormatOptions,
  row: FormatRow | undefined,
  locale: string
): ResolvedValueFormatOptions {
  const resolved: Record<string, unknown> = { locale };
  for (const [key, value] of Object.entries(options)) {
    const computed =
      typeof value === "function" &&
      ROW_OPTIONS.has(key as keyof ValueFormatOptions)
        ? (value as (row: FormatRow | undefined) => unknown)(row)
        : value;
    if (computed !== undefined) {
      resolved[key] = computed;
    }
  }
  if (options.currencyColumn && row) {
    resolved.currency =
      currencyCode(row[options.currencyColumn]) ?? resolved.currency;
  }
  resolved.locale =
    typeof resolved.locale === "string" ? resolved.locale : locale;
  return resolved as ResolvedValueFormatOptions;
}

const definedOnly = (options: object | undefined): ValueFormatOptions =>
  Object.fromEntries(
    Object.entries(options ?? {}).filter(([, value]) => value !== undefined)
  );

/** Table defaults that apply to a format: a currency only to money, a zone only to times. */
function tableOptions(
  defaults: ValueFormatDefaults | undefined,
  kind: ValueEditorKind,
  id: string
): ValueFormatOptions {
  if (!defaults) {
    return {};
  }
  return definedOnly({
    thousandsSeparator:
      kind === "number" ? defaults.thousandsSeparator : undefined,
    decimalSeparator: kind === "number" ? defaults.decimalSeparator : undefined,
    currency: id === "money" ? defaults.currency : undefined,
    timeZone: kind === "dateTime" ? defaults.timeZone : undefined,
    dateOrder: defaults.dateOrder,
    weekStartsOn: defaults.weekStartsOn,
    hour12: defaults.hour12,
    empty: defaults.empty,
  });
}

/** A column's format, resolved for one usage, row and locale. */
export interface ResolvedValueFormat {
  id: string;
  kind: ValueEditorKind;
  usage: ValueFormatUsage;
  locale: string;
  options: ResolvedValueFormatOptions;
  context: ValueFormatContext;
  /** The value as text for this usage ("—" when empty). */
  format: (value: unknown) => string;
  /** Typed or pasted text read back into a value. */
  parse: (text: string) => ValueParseResult;
  /** The exact text an editor starts from. */
  editText: (value: unknown) => string;
  editor: ValueFormatEditor;
  toExport: (value: unknown) => ValueExport;
  serialize: (value: unknown) => unknown;
  deserialize: (raw: unknown) => unknown;
  compare: (left: unknown, right: unknown) => number;
}

export interface ResolveValueFormatInput {
  /** The table's locale; `formats.defaults.locale` wins over it. */
  locale?: string;
  row?: FormatRow;
  usage?: ValueFormatUsage;
  /** Table defaults (`formats.defaults`), when the column does not carry them. */
  defaults?: ValueFormatDefaults;
  /** The table's default date preset. */
  fallbackPreset?: DateDisplayPreset;
}

/**
 * A column's value format for one usage: the registered format, its options
 * through the cascade (format < table < column < usage < row), with every
 * row function resolved. `undefined` for columns without a format (text,
 * options, links…), which each surface keeps showing its own way.
 */
export function resolveValueFormat(
  column: ColumnValueFormat | undefined,
  input: ResolveValueFormatInput = {}
): ResolvedValueFormat | undefined {
  const usage = input.usage ?? "display";
  const spec =
    typeof column?.valueFormat === "object" ? column.valueFormat : undefined;
  const override = spec?.[usage];
  const id = override?.id ?? columnFormatId(column);
  const definition = id ? VALUE_FORMATS.get(id) : undefined;
  if (!definition) {
    return;
  }
  const defaults = spec?.defaults ?? input.defaults;
  const locale = defaults?.locale ?? input.locale ?? "en";
  const merged: ValueFormatOptions = {
    ...definition.defaults,
    ...tableOptions(defaults, definition.kind, definition.id),
    ...(definition.kind === "date" &&
    input.fallbackPreset &&
    !column?.dateDisplayPreset
      ? { preset: input.fallbackPreset }
      : {}),
    ...legacyOptions(column),
    ...definedOnly(spec?.options),
    ...definedOnly(override?.options),
  };
  const rowOptions = input.row && spec?.row ? spec.row(input.row) : undefined;
  const options = resolveOptions(
    { ...merged, ...definedOnly(rowOptions) },
    input.row,
    locale
  );
  const context: ValueFormatContext = {
    usage,
    locale: options.locale,
    row: input.row,
    options,
  };
  const format = override?.format ?? definition.format;
  const parse = override?.parse ?? definition.parse;
  const display = (value: unknown) =>
    isBlank(value) ? EMPTY_TEXT : format.call(definition, value, context);
  const editText = (value: unknown) => {
    if (definition.editText) {
      return definition.editText.call(definition, value, context);
    }
    return isBlank(value) ? "" : format.call(definition, value, context);
  };
  const editor: ValueFormatEditor = {
    kind: definition.kind,
    inputMode: "text",
    weekStartsOn: options.weekStartsOn ?? localeWeekStart(options.locale),
    min: options.min,
    max: options.max,
    ...definition.editor?.call(definition, context),
  };
  editor.min ??= options.min;
  editor.max ??= options.max;
  return {
    id: definition.id,
    kind: definition.kind,
    usage,
    locale: options.locale,
    options,
    context,
    format: display,
    parse: (text) => parse.call(definition, text, context),
    editText,
    editor,
    toExport: (value) =>
      definition.toExport?.call(definition, value, context) ?? {
        value: isBlank(value) ? null : value,
        type: typeof value === "boolean" ? "boolean" : "string",
        text: isBlank(value) ? "" : display(value),
      },
    serialize: (value) =>
      definition.serialize
        ? definition.serialize.call(definition, value, context)
        : value,
    deserialize: (raw) =>
      definition.deserialize
        ? definition.deserialize.call(definition, raw, context)
        : raw,
    compare: (left, right) =>
      definition.compare
        ? definition.compare.call(definition, left, right, context)
        : String(left ?? "").localeCompare(String(right ?? ""), options.locale),
  };
}

function displayWithContract(
  value: unknown,
  column: ColumnValueFormat,
  locale: string | undefined,
  row: FormatRow | undefined,
  fallbackPreset?: DateDisplayPreset
): string {
  const resolved = resolveValueFormat(column, { locale, row, fallbackPreset });
  if (resolved) {
    return resolved.format(value);
  }
  return isBlank(value) ? EMPTY_TEXT : String(value);
}

/**
 * Gives every number and date column the table's format defaults
 * (`formats.defaults`) and registers the table's own formats. Columns keep
 * their own options, which come later in the cascade.
 */
export function applyTableFormats<T extends ColumnValueFormat>(
  columns: readonly T[],
  formats: TableFormatsConfig | undefined
): T[] {
  for (const definition of formats?.definitions ?? []) {
    defineValueFormat(definition);
  }
  const defaults = formats?.defaults;
  if (!defaults) {
    return [...columns];
  }
  return columns.map((column) => {
    if (!columnFormatId(column)) {
      return column;
    }
    const spec = column.valueFormat;
    const config: ColumnFormatConfig =
      typeof spec === "string" ? { id: spec } : { ...spec };
    return {
      ...column,
      valueFormat: { ...config, defaults: { ...defaults, ...config.defaults } },
    };
  });
}

/** Export a value as raw data or as the column shows it (CSV "formatted"). */
export function exportColumnValue(
  value: unknown,
  column: ColumnValueFormat | undefined,
  input: ResolveValueFormatInput & { mode?: "formatted" | "raw" } = {}
): unknown {
  const resolved = resolveValueFormat(column, { ...input, usage: "export" });
  if (!resolved) {
    return value;
  }
  return input.mode === "formatted"
    ? resolved.toExport(value).text
    : resolved.serialize(value);
}

/** Read an imported or synced cell back with the column's format. */
export function importColumnValue(
  raw: unknown,
  column: ColumnValueFormat | undefined,
  input: ResolveValueFormatInput = {}
): unknown {
  const resolved = resolveValueFormat(column, { ...input, usage: "sync" });
  return resolved ? resolved.deserialize(raw) : raw;
}

// Round trip -----------------------------------------------------------------

export interface ValueFormatRoundTrip {
  ok: boolean;
  usage: ValueFormatUsage;
  value: unknown;
  text: string;
  parsed?: unknown;
  /** Why the round trip failed. */
  reason?: string;
}

/**
 * Shows a value then reads the text back, as a person would retype it.
 * `edit` (default) must give the original value exactly; `display` must be
 * stable: the value read back shows the same text (a rounded or compact
 * display loses precision by design). For hosts' tests of their own formats.
 */
export function checkValueFormatRoundTrip(
  column: ColumnValueFormat,
  value: unknown,
  input: ResolveValueFormatInput = {}
): ValueFormatRoundTrip {
  const usage = input.usage ?? "edit";
  const resolved = resolveValueFormat(column, { ...input, usage });
  if (!resolved) {
    return { ok: false, usage, value, text: "", reason: "no value format" };
  }
  const text =
    usage === "edit" ? resolved.editText(value) : resolved.format(value);
  const result = resolved.parse(text);
  if (!result.ok) {
    return {
      ok: false,
      usage,
      value,
      text,
      reason: `parse failed (${result.error})`,
    };
  }
  const ok =
    usage === "edit"
      ? resolved.compare(result.value, value) === 0
      : resolved.format(result.value) === text;
  return {
    ok,
    usage,
    value,
    text,
    parsed: result.value,
    reason: ok ? undefined : "the value read back differs",
  };
}

/** Throws when a value does not survive `checkValueFormatRoundTrip`. */
export function assertValueFormatRoundTrip(
  column: ColumnValueFormat,
  value: unknown,
  input: ResolveValueFormatInput = {}
): void {
  const result = checkValueFormatRoundTrip(column, value, input);
  if (!result.ok) {
    throw new Error(
      `Value format round trip failed for ${JSON.stringify(value)} (${result.usage}, "${result.text}"): ${result.reason}`
    );
  }
}
