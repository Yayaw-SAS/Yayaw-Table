/** Framework-independent adapters. Also copied into the standalone Vue registry. */

import {
  calendarDay,
  isRelativeDateToken,
  type RelativeDateContext,
  resolveRelativeDateRule,
} from "./date-filter-days";
import {
  type FieldTypeOptions,
  fieldTypeText,
  filterScalar,
  isFieldType,
  validateFieldType,
} from "./field-types/registry";
import {
  formatLocation,
  locationValueError,
  matchesLocationFilter,
} from "./location-model";
import {
  type ColumnValueFormat,
  formatColumnValue,
  formatDateValue,
  parseDateValue,
} from "./value-format";

/** A numeric threshold alphabetizes lists strictly longer than the given size. */
export type FieldChoiceOrder = "configured" | "alphabetical" | number;

/** Sort independent choices by their displayed label without changing the source order. */
export function sortByLabel<T>(
  choices: readonly T[],
  label: (choice: T) => string,
  locale?: string,
  order: FieldChoiceOrder = 12
): T[] {
  if (
    order === "configured" ||
    (typeof order === "number" && choices.length <= order)
  ) {
    return [...choices];
  }
  const { compare } = new Intl.Collator(locale || undefined, {
    numeric: true,
    sensitivity: "base",
  });
  return [...choices].sort((a, b) => compare(label(a), label(b)));
}

export const BULK_ACTION_TOOLTIP_DELAY_MS = 150;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export type ContractRecord = Record<string, unknown>;
export type ContractColumnSizing = Record<string, number>;

/** One semantic declaration drives the built-in editors in both registries. */
export const TABLE_DATA_TYPES = {
  actions: { form: null, inline: null, filter: "text" },
  boolean: { form: "switch", inline: "boolean", filter: "select" },
  code: { form: "textarea", inline: "textarea", filter: "text" },
  custom: { form: null, inline: null, filter: "text" },
  date: { form: "date", inline: "date", filter: "date" },
  dynamicType: { form: null, inline: null, filter: "text" },
  image: { form: "image", inline: "url", filter: "text" },
  json: { form: "json", inline: "json", filter: "text" },
  location: { form: "location", inline: "location", filter: "location" },
  multiSelect: {
    form: "multiSelect",
    inline: "multiSelect",
    filter: "multiSelect",
  },
  number: { form: "number", inline: "number", filter: "number" },
  select: { form: "select", inline: "select", filter: "select" },
  string: { form: "text", inline: "text", filter: "text" },
  tag: { form: "select", inline: "select", filter: "select" },
  text: { form: "text", inline: "text", filter: "text" },
  url: { form: "url", inline: "url", filter: "text" },
  // Field types (utils/field-types): one kit editor on every surface.
  money: { form: "money", inline: "money", filter: "number" },
  range: { form: "range", inline: "range", filter: "number" },
  priceOrPercent: {
    form: "priceOrPercent",
    inline: "priceOrPercent",
    filter: "number",
  },
  measure: { form: "measure", inline: "measure", filter: "number" },
  time: { form: "time", inline: "time", filter: "text" },
  dateRange: { form: "dateRange", inline: "dateRange", filter: "date" },
  zonedDateTime: {
    form: "zonedDateTime",
    inline: "zonedDateTime",
    filter: "date",
  },
  timeZone: { form: "timeZone", inline: "timeZone", filter: "text" },
  color: { form: "color", inline: "color", filter: "text" },
  file: { form: "file", inline: "file", filter: "text" },
  richText: { form: "richText", inline: "richText", filter: "text" },
  templateText: {
    form: "templateText",
    inline: "templateText",
    filter: "text",
  },
  pastedList: { form: "pastedList", inline: "pastedList", filter: "text" },
  keyValue: { form: "keyValue", inline: "keyValue", filter: "text" },
} as const;

export type TableDataType = keyof typeof TABLE_DATA_TYPES;
export type DataTypeInlineEditor = NonNullable<
  (typeof TABLE_DATA_TYPES)[TableDataType]["inline"]
>;

export function resolveDataType(
  type?: string,
  row?: ContractRecord,
  typeKey = "type"
): TableDataType {
  const candidate =
    type === "dynamicType"
      ? String(row?.[typeKey] ?? "string")
      : (type ?? "string");
  return Object.hasOwn(TABLE_DATA_TYPES, candidate) &&
    candidate !== "dynamicType"
    ? (candidate as TableDataType)
    : "string";
}

/** The hover icon an editable cell shows, named after what its editor does. */
export type InlineEditorIcon =
  | "braces"
  | "calendar"
  | "calendarClock"
  | "chevron"
  | "hash"
  | "link"
  | "list"
  | "mapPin"
  | "pencil"
  | "tag"
  | "text";

const INLINE_EDITOR_ICONS: Record<string, InlineEditorIcon | null> = {
  boolean: null,
  date: "calendar",
  datetime: "calendarClock",
  json: "braces",
  location: "mapPin",
  multiSelect: "list",
  number: "hash",
  select: "chevron",
  textarea: "text",
  url: "link",
};

/**
 * Editable cells show this icon on hover, floating over the cell's end so the
 * cell never resizes. A switch needs none, and a tag column shows a tag
 * whatever its editor.
 */
export function inlineEditorIcon(
  editor: string | undefined,
  options: { tags?: boolean } = {}
): InlineEditorIcon | null {
  if (editor === "boolean") {
    return null;
  }
  if (options.tags) {
    return "tag";
  }
  if (editor !== undefined && Object.hasOwn(INLINE_EDITOR_ICONS, editor)) {
    return INLINE_EDITOR_ICONS[editor] ?? null;
  }
  return "pencil";
}

/** Explicit editor overrides win; semantic JSON and array values must retain their shape. */
export function resolveDataTypeEditor({
  explicitEditor,
  columnType,
  formFieldType,
  hasOptions = false,
  withTime = false,
}: {
  explicitEditor?: string;
  columnType?: string;
  formFieldType?: string;
  hasOptions?: boolean;
  /** A date column or field holding a date and a time edits both. */
  withTime?: boolean;
}): DataTypeInlineEditor | "datetime" {
  if (explicitEditor && explicitEditor !== "auto") {
    return explicitEditor as DataTypeInlineEditor;
  }
  const isDate =
    formFieldType === "date" ||
    formFieldType === "datetime" ||
    (!formFieldType && columnType === "date");
  if (isDate && (withTime || formFieldType === "datetime")) {
    return "datetime";
  }
  if (columnType === "multiSelect" || columnType === "json") {
    return columnType;
  }
  const fields: Record<string, DataTypeInlineEditor> = {
    checkbox: "boolean",
    switch: "boolean",
    date: "date",
    json: "json",
    location: "location",
    number: "number",
    select: "select",
    radio: "select",
    "select-with-add-new": "select",
    multiSelect: "multiSelect",
    textarea: "textarea",
    text: "text",
    url: "url",
  };
  return (
    fields[formFieldType ?? ""] ??
    (columnType && columnType !== "dynamicType"
      ? TABLE_DATA_TYPES[resolveDataType(columnType)].inline
      : undefined) ??
    (hasOptions ? "select" : "text")
  );
}

export interface DataTypeColumn {
  id: string;
  header: string;
  type?: string;
  typeKey?: string;
  accessorKey?: unknown;
  accessorFn?: unknown;
  options?: unknown;
  withTime?: boolean;
  timeZone?: string;
  numberFormat?: unknown;
  dateFormat?: string;
  dateDisplayPreset?: string;
  valueFormat?: unknown;
  /** Options of a field type (money, files, rich text…). */
  typeOptions?: FieldTypeOptions;
}

/**
 * The column's time and format options a generated field keeps: typed
 * numbers and dates read in the table's language, with the column's unit
 * and zone (field kit).
 */
function dataTypeFieldFormat(
  column: DataTypeColumn,
  type: string
): Record<string, unknown> {
  const format: Record<string, unknown> = {};
  if (type === "date" && column.withTime) {
    format.withTime = true;
    if (column.timeZone) {
      format.timeZone = column.timeZone;
    }
  }
  if (type === "number" && column.numberFormat !== undefined) {
    format.numberFormat = column.numberFormat;
  }
  if (type === "date" && column.dateFormat) {
    format.dateFormat = column.dateFormat;
  }
  if (type === "date" && column.dateDisplayPreset) {
    format.dateDisplayPreset = column.dateDisplayPreset;
  }
  if (column.valueFormat !== undefined) {
    format.valueFormat = column.valueFormat;
  }
  if (column.typeOptions !== undefined) {
    format.typeOptions = column.typeOptions;
  }
  return format;
}

/** Custom and computed values require a catalogue field describing how to edit them. */
export function generateDataTypeFields(
  columns: DataTypeColumn[],
  row?: ContractRecord,
  rows: ContractRecord[] = []
) {
  return columns.flatMap((column) => {
    if (
      column.type === "dynamicType" &&
      new Set(
        rows.map((item) => resolveDataType(column.type, item, column.typeKey))
      ).size > 1
    ) {
      return [];
    }
    const type =
      TABLE_DATA_TYPES[
        resolveDataType(column.type, { ...rows[0], ...row }, column.typeKey)
      ].form;
    if (
      !type ||
      ["select", "actions"].includes(column.id) ||
      column.accessorFn
    ) {
      return [];
    }
    return [
      {
        name:
          typeof column.accessorKey === "string"
            ? column.accessorKey
            : column.id,
        label: column.header,
        type,
        ...(type === "select" || type === "multiSelect"
          ? { options: column.options ?? [] }
          : {}),
        ...dataTypeFieldFormat(column, type),
      },
    ];
  });
}

/** Preserve incomplete JSON until validation, without confusing a JSON string with source text. */
const JSON_FORM_DRAFT = Symbol.for("yayaw-table.json-form-draft");
export const jsonFormDraft = (text: string) => ({
  [JSON_FORM_DRAFT]: true as const,
  text,
});
export const isJsonFormDraft = (
  value: unknown
): value is ReturnType<typeof jsonFormDraft> => {
  const record = recordValue(value);
  return (
    (record as Record<symbol, unknown>)[JSON_FORM_DRAFT] === true &&
    typeof record.text === "string"
  );
};
export function jsonFormText(value: unknown): string {
  if (isJsonFormDraft(value)) {
    return value.text;
  }
  return value === undefined ? "" : JSON.stringify(value, null, 2);
}
export const parseJsonFormValue = (value: unknown): unknown =>
  isJsonFormDraft(value) ? JSON.parse(value.text) : value;

/** Density labels preserve the existing configuration values in both editions. */
export const TABLE_DENSITY_OPTIONS = [
  { label: "2XS", value: "extra-extra-small" },
  { label: "XS", value: "extra-small" },
  { label: "S", value: "small" },
  { label: "M", value: "medium" },
  { label: "L", value: "large" },
  { label: "XL", value: "extra-large" },
  { label: "2XL", value: "extra-extra-large" },
] as const;

export type TableDensity = (typeof TABLE_DENSITY_OPTIONS)[number]["value"];

/**
 * Spacing is in multiples of Tailwind's default spacing unit (0.25rem); text
 * sizes are in pixels. Text steps from compact (10-12px) through standard
 * (14px) to comfortable (16-18px), and each line fits inside the control.
 */
export const TABLE_DENSITY_METRICS = {
  "extra-extra-small": {
    rowHeight: 5,
    controlHeight: 4,
    paddingX: 1,
    paddingY: 0.5,
    fontSize: 10,
    lineHeight: 14,
  },
  "extra-small": {
    rowHeight: 6,
    controlHeight: 5,
    paddingX: 1,
    paddingY: 0.5,
    fontSize: 11,
    lineHeight: 16,
  },
  small: {
    rowHeight: 8,
    controlHeight: 6,
    paddingX: 1.5,
    paddingY: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  medium: {
    rowHeight: 10,
    controlHeight: 7,
    paddingX: 2,
    paddingY: 1.5,
    fontSize: 14,
    lineHeight: 20,
  },
  large: {
    rowHeight: 12,
    controlHeight: 8,
    paddingX: 3,
    paddingY: 2,
    fontSize: 14,
    lineHeight: 20,
  },
  "extra-large": {
    rowHeight: 15,
    controlHeight: 9,
    paddingX: 3.5,
    paddingY: 3,
    fontSize: 16,
    lineHeight: 24,
  },
  "extra-extra-large": {
    rowHeight: 18,
    controlHeight: 11,
    paddingX: 4,
    paddingY: 3.5,
    fontSize: 18,
    lineHeight: 28,
  },
} as const satisfies Record<
  TableDensity,
  {
    rowHeight: number;
    controlHeight: number;
    paddingX: number;
    paddingY: number;
    fontSize: number;
    lineHeight: number;
  }
>;

export function isTableDensity(value: unknown): value is TableDensity {
  return TABLE_DENSITY_OPTIONS.some((option) => option.value === value);
}

const DEFAULT_COLUMN_RESIZE_STEP = 10;

/** Keep persisted column widths finite, positive, and scoped to known columns. */
export function normalizeColumnSizing(
  value: unknown,
  allowedColumnIds?: readonly string[]
): ContractColumnSizing {
  const allowed = allowedColumnIds ? new Set(allowedColumnIds) : undefined;
  const normalized: ContractColumnSizing = {};
  for (const [columnId, width] of Object.entries(recordValue(value))) {
    const numericWidth = Number(width);
    if (
      (!allowed || allowed.has(columnId)) &&
      Number.isFinite(numericWidth) &&
      numericWidth > 0
    ) {
      normalized[columnId] = Math.round(numericWidth);
    }
  }
  return normalized;
}

/** Resolve the keyboard resize commands shared by the React and Vue headers. */
export function resizedColumnSizeFromKey({
  key,
  maxSize,
  minSize,
  size,
  step = DEFAULT_COLUMN_RESIZE_STEP,
}: {
  key: string;
  maxSize: number;
  minSize: number;
  size: number;
  step?: number;
}): number | undefined {
  let nextSize: number;
  switch (key) {
    case "ArrowLeft":
      nextSize = size - step;
      break;
    case "ArrowRight":
      nextSize = size + step;
      break;
    case "Home":
      nextSize = minSize;
      break;
    case "End":
      nextSize = maxSize;
      break;
    default:
      return undefined;
  }
  return Math.min(maxSize, Math.max(minSize, nextSize));
}

export function recordValue(value: unknown): ContractRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as ContractRecord)
    : {};
}

/** Read both historical arrays and the Vue filter envelope without losing OR semantics. */
export function normalizeFilterEnvelope(value: unknown): {
  filters: ContractRecord[];
  joinOperator: "and" | "or";
} {
  const envelope = recordValue(value);
  const candidates = Array.isArray(value) ? value : envelope.filters;
  const filters = Array.isArray(candidates)
    ? candidates
        .map(recordValue)
        .filter(
          (filter) =>
            typeof filter.columnId === "string" &&
            typeof filter.operator === "string"
        )
    : [];
  const joinOperator =
    envelope.joinOperator === "or" || filters[0]?.joinOperator === "or"
      ? "or"
      : "and";
  return {
    filters: filters.map((filter) => ({
      ...filter,
      isActive: filter.isActive !== false,
      ...(joinOperator === "or" ? { joinOperator } : {}),
    })),
    joinOperator,
  };
}

/**
 * Supplies both editions' existing list parameter names to unchanged
 * application handlers. The shared `list` request. Its `advancedFilters` are the active rules with
 * their tokens resolved (`resolveFilterTokens`): relative dates arrive as
 * days, computed in `context` (the viewer's zone, locale and first weekday;
 * the runtime's without one), and `$viewer` as `context.viewerId` when given.
 */
export function compatibleListParams(
  input: ContractRecord,
  context: FilterTokenContext = {}
): ContractRecord {
  const pageSize = positiveInteger(input.pageSize ?? input.limit, 10);
  const sorting = Array.isArray(input.sorting)
    ? input.sorting
    : Object.entries(recordValue(input.orderBy)).map(([id, direction]) => ({
        id,
        desc: direction === "desc",
      }));
  const orderBy = Object.fromEntries(
    sorting.map((item) => {
      const sort = recordValue(item);
      return [String(sort.id), sort.desc ? "desc" : "asc"];
    })
  );
  const search = String(input.search ?? input.q ?? input.globalSearch ?? "");
  const advanced = normalizeFilterEnvelope(input.advancedFilters);
  return {
    ...input,
    page: positiveInteger(input.page, 1),
    limit: pageSize,
    pageSize,
    orderBy,
    sorting,
    search,
    q: search,
    globalSearch: search,
    filters: recordValue(input.filters),
    advancedFilters: resolveFilterTokens(
      advanced.filters.filter((filter) => filter.isActive !== false),
      context
    ),
    advancedFilterJoin: input.advancedFilterJoin ?? advanced.joinOperator,
    grouping: Array.isArray(input.grouping) ? input.grouping : [],
  };
}

export function positiveInteger(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.max(1, Math.trunc(number))
    : fallback;
}

/** Object keys in order, so `{ id, desc }` and `{ desc, id }` compare equal. */
const orderedKeys = (_key: string, value: unknown): unknown =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).sort(([left], [right]) => (left < right ? -1 : 1))
      )
    : value;

/**
 * A search, filters or a sort in a form that compares. Equal keys are the
 * same query, so the table keeps its page: absent and empty match, a search
 * matches without its surrounding spaces, objects whatever their key order.
 */
export function tableQueryKey(value: unknown): string {
  const comparable = typeof value === "string" ? value.trim() : value;
  const isEmpty =
    comparable === undefined ||
    comparable === null ||
    comparable === "" ||
    (Array.isArray(comparable) && comparable.length === 0);
  return isEmpty ? "" : JSON.stringify(comparable, orderedKeys);
}

/**
 * Most rows footer calculations load in the browser when the host does not
 * calculate them (`actions.aggregate`): beyond it the footers stay empty.
 */
export const MAX_CALCULATION_ROWS = 10_000;

/** Whether a list page announces more matching rows than `maxRows`. */
const exceedsMaxRows = (
  meta: { pageCount?: number; totalCount?: number } | undefined,
  pageSize: number,
  maxRows: number | undefined
): boolean => {
  if (maxRows === undefined) {
    return false;
  }
  const announced = Number.isFinite(meta?.totalCount)
    ? (meta?.totalCount ?? 0)
    : (meta?.pageCount ?? 0) * pageSize;
  return announced > maxRows;
};

/**
 * Collect every result using the server's pagination metadata, including capped page sizes.
 * `maxRows` stops after the first page when the server announces more matching rows.
 */
/** `fetchAllContractRows`' error past `maxRows`, which callers may translate. */
export const TOO_MANY_ROWS_MESSAGE =
  "Too many matching rows to load them all. Narrow the filters and try again.";

export async function fetchAllContractRows<T>({
  list,
  params,
  maxPages = 1000,
  maxRows,
  filterContext,
}: {
  list: (params: ContractRecord) => Promise<{
    data: T[];
    meta?: { pageCount?: number; totalCount?: number };
  }>;
  params: ContractRecord;
  maxPages?: number;
  maxRows?: number;
  /** Resolves relative dates and `$viewer` in the rules (see `compatibleListParams`). */
  filterContext?: FilterTokenContext;
}): Promise<T[]> {
  const request = compatibleListParams(params, filterContext);
  const rows: T[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await list({ ...request, page });
    rows.push(...result.data);
    const pageCount = result.meta?.pageCount;
    const totalCount = result.meta?.totalCount;
    const hasPageCount = Number.isFinite(pageCount) && (pageCount ?? 0) > 0;
    const hasTotalCount =
      Number.isFinite(totalCount) && (totalCount ?? -1) >= 0;
    if (exceedsMaxRows(result.meta, Number(request.pageSize), maxRows)) {
      throw new Error(TOO_MANY_ROWS_MESSAGE);
    }
    if (
      (hasPageCount && page >= (pageCount ?? 0)) ||
      (hasTotalCount && rows.length >= (totalCount ?? 0)) ||
      (!(hasPageCount || hasTotalCount) &&
        result.data.length < Number(request.pageSize))
    ) {
      return rows;
    }
    if (!result.data.length) {
      throw new Error(
        "The list action returned an empty page before all matching rows were loaded."
      );
    }
  }
  throw new Error(
    "Too many pages to load all matching rows. Narrow the filters and try again."
  );
}

/**
 * Whether "Select all" exceeds `selectAllMaxRows`: the action is then disabled
 * and asks to narrow the filters. No limit when unset or not a positive number.
 */
export function isSelectAllLimited(
  matchingCount: number | undefined,
  maxRows: number | undefined
): boolean {
  return (
    typeof maxRows === "number" &&
    maxRows > 0 &&
    typeof matchingCount === "number" &&
    matchingCount > maxRows
  );
}

/** Canonical saved-view names are React's; legacy Vue names remain readable. */
export function normalizeViewAliases(value: unknown): ContractRecord {
  const view = recordValue(value);
  return {
    ...view,
    columnFilters: view.columnFilters ?? view.filters ?? [],
    globalSearch: view.globalSearch ?? view.search ?? "",
    columnPinning: view.columnPinning ??
      view.pinning ?? { left: [], right: [] },
    grouping:
      view.grouping ??
      (recordValue(view.kanban).groupBy
        ? [recordValue(view.kanban).groupBy]
        : []),
  };
}

const contractList = (value: unknown): ContractRecord[] =>
  Array.isArray(value) ? value.map(recordValue) : [];
const activeRules = (value: unknown): ContractRecord[] =>
  contractList(
    Array.isArray(value) ? value : recordValue(value).filters
  ).filter((rule) => rule.isActive !== false);
// A rule's id and timestamps change with each copy: rules compare by what they filter.
const ruleKey = ({
  id: _id,
  createdAt: _createdAt,
  updatedAt: _updatedAt,
  ...rule
}: ContractRecord): string => tableQueryKey(rule);
const filterKey = (filter: ContractRecord): string =>
  tableQueryKey({ id: filter.id, value: filter.value });

/**
 * What the view settings badge counts: the active filters and sorts the
 * default view (`table.defaultView` over the catalogue's defaults) does not
 * already apply. A table showing its default view has no badge.
 */
export function viewSettingsBadgeCount(
  current: { filters?: unknown; advancedFilters?: unknown; sorting?: unknown },
  defaultView: unknown
): number {
  const defaults = normalizeViewAliases(defaultView);
  const defaultFilters = new Set(
    contractList(defaults.columnFilters).map(filterKey)
  );
  const defaultRules = new Set(
    activeRules(defaults.advancedFilters).map(ruleKey)
  );
  const sorting = contractList(current.sorting);
  const changedSorts =
    tableQueryKey(sorting) === tableQueryKey(defaults.sorting)
      ? 0
      : sorting.length;
  return (
    contractList(current.filters).filter(
      (filter) => !defaultFilters.has(filterKey(filter))
    ).length +
    activeRules(current.advancedFilters).filter(
      (rule) => !defaultRules.has(ruleKey(rule))
    ).length +
    changedSorts
  );
}

/**
 * What a host tells filters at query time: whose "today" and week relative
 * dates use (see `RelativeDateContext`), and who `$viewer` is.
 */
export interface FilterTokenContext extends RelativeDateContext {
  /** Replaces the `$viewer` token in rule values: the signed-in person's id. */
  viewerId?: string | number;
}

/** The table settings filter tokens read (`table.timeZone`, `weekStartsOn`, `viewerId`). */
export interface FilterTokenSettings {
  timeZone?: string;
  weekStartsOn?: number;
  viewerId?: string | number;
}

/** The token context of a table: its settings and the locale it shows. */
export function tableFilterContext(
  table: FilterTokenSettings | undefined,
  locale?: string
): FilterTokenContext {
  const context: FilterTokenContext = {};
  if (table?.timeZone) {
    context.timeZone = table.timeZone;
  }
  if (locale) {
    context.locale = locale;
  }
  if (table?.weekStartsOn !== undefined) {
    context.weekStartsOn = table.weekStartsOn;
  }
  if (table?.viewerId !== undefined && table.viewerId !== null) {
    context.viewerId = table.viewerId;
  }
  return context;
}

/** A rule value standing for the signed-in person, resolved to `viewerId`. */
export const VIEWER_FILTER_TOKEN = "$viewer";

const replaceViewer = (value: unknown, viewerId: string | number): unknown =>
  value === VIEWER_FILTER_TOKEN ? viewerId : value;

/**
 * A filter rule with its tokens resolved: relative dates (`"$thisWeek"`…) of
 * date rules become days (see `resolveRelativeDateRule`), and `"$viewer"`
 * becomes `context.viewerId` when the host gives one (otherwise it stays, for
 * a server to substitute its signed-in user). The same object comes back when
 * nothing changes.
 */
export function resolveFilterRuleTokens<T>(
  rule: T,
  context: FilterTokenContext = {}
): T {
  if (!rule || typeof rule !== "object" || Array.isArray(rule)) {
    return rule;
  }
  const record = rule as ContractRecord;
  const values = Array.isArray(record.values) ? record.values : [record.values];
  if (record.type === "date" || record.type === undefined) {
    const dated = resolveRelativeDateRule(record, context);
    if (dated !== record || record.type === "date") {
      return dated as T;
    }
  }
  const { viewerId } = context;
  if (
    viewerId === undefined ||
    viewerId === null ||
    !values.includes(VIEWER_FILTER_TOKEN)
  ) {
    return rule;
  }
  return {
    ...record,
    values: Array.isArray(record.values)
      ? record.values.map((value) => replaceViewer(value, viewerId))
      : replaceViewer(record.values, viewerId),
  } as T;
}

/**
 * Every rule of a filter state with its tokens resolved: a list of rules or
 * a `{ filters, joinOperator }` envelope comes back in the same shape, and
 * the same object when nothing changes. Both editions call it before
 * filtering rows and before handing rules to `actions.list`; a server that
 * reads saved views or config filters itself can call it with the viewer's
 * zone, locale and id.
 */
export function resolveFilterTokens<T>(
  state: T,
  context: FilterTokenContext = {}
): T {
  if (Array.isArray(state)) {
    const rules = state.map((rule) => resolveFilterRuleTokens(rule, context));
    return (
      rules.every((rule, index) => rule === state[index]) ? state : rules
    ) as T;
  }
  const record = recordValue(state);
  if (Array.isArray(record.filters)) {
    const filters = resolveFilterTokens(record.filters, context);
    return (filters === record.filters ? state : { ...record, filters }) as T;
  }
  return state;
}

/** Whether a rule holds a token resolved at query time. */
export const hasFilterToken = (rule: unknown): boolean => {
  const values = recordValue(rule).values;
  return (Array.isArray(values) ? values : [values]).some(
    (value) => value === VIEWER_FILTER_TOKEN || isRelativeDateToken(value)
  );
};

/**
 * Match the shared operators before either framework renders the filtered
 * rows. Tokens resolve with `context` (relative dates in the runtime's zone
 * and locale without one).
 */
export function matchesContractFilter(
  actualValue: unknown,
  input: ContractRecord,
  context: FilterTokenContext = {}
): boolean {
  const filter = resolveFilterRuleTokens(input, context);
  // Field type objects (an amount, a date range) filter by their scalar.
  const actual = filterScalar(actualValue, filter.type);
  const values = Array.isArray(filter.values) ? filter.values : [filter.values];
  const items = Array.isArray(actual) ? actual : [actual];
  const empty =
    actual == null ||
    actual === "" ||
    (Array.isArray(actual) && !actual.length);
  const typed = matchesTypedFilter(actual, filter, values, context.timeZone);
  if (typed !== undefined) {
    return typed;
  }
  if (filter.operator === "isEmpty") {
    return empty;
  }
  if (filter.operator === "isNotEmpty") {
    return !empty;
  }
  if (
    [
      "greaterThan",
      "greaterThanOrEqual",
      "lessThan",
      "lessThanOrEqual",
      "between",
    ].includes(String(filter.operator))
  ) {
    return (
      !empty &&
      matchesNumberFilter(
        Number(actual),
        String(filter.operator),
        values.map(Number)
      )
    );
  }
  const textual = ["text", "string"].includes(String(filter.type));
  const text = String(actual ?? "").toLocaleLowerCase();
  const expected = String(values[0] ?? "").toLocaleLowerCase();
  const contains = (item: unknown) =>
    items.some((value) => String(value) === String(item));
  switch (filter.operator) {
    case "isTrue":
      return actual === true;
    case "isFalse":
      return actual === false;
    case "is":
    case "equals":
      return textual ? text === expected : values.some(contains);
    case "isNot":
    case "notEquals":
      return textual ? text !== expected : !values.some(contains);
    case "isAnyOf":
    case "in":
      return values.some(contains);
    case "isNoneOf":
    case "notIn":
    case "containsNone":
      return !values.some(contains);
    case "containsAll":
      return values.every(contains);
    case "contains":
      return Array.isArray(actual)
        ? values.some(contains)
        : text.includes(expected);
    case "notContains":
      return Array.isArray(actual)
        ? !values.some(contains)
        : !text.includes(expected);
    case "startsWith":
      return text.startsWith(expected);
    case "endsWith":
      return text.endsWith(expected);
    default:
      return true;
  }
}

/** Dates and places have their own operators; undefined for the other types. */
function matchesTypedFilter(
  actual: unknown,
  filter: ContractRecord,
  values: unknown[],
  timeZone?: string
): boolean | undefined {
  if (filter.type === "date") {
    return matchesDateFilter(actual, filter.operator, values, timeZone);
  }
  if (filter.type === "location") {
    return matchesLocationFilter(actual, filter.operator, filter.values);
  }
  return;
}

/**
 * Date rules compare calendar days: the record's day in the viewer's time
 * zone (a `YYYY-MM-DD` value is that day; a date and time is the day it falls
 * on there) against the rule's days (older instants read as the viewer's
 * days). `between` includes both days, in either order; `notEquals` with two
 * days (a resolved relative range) keeps the days outside them.
 */
function matchesDateFilter(
  actual: unknown,
  operator: unknown,
  values: unknown[],
  timeZone?: string
): boolean {
  const day = calendarDay(actual, timeZone);
  if (operator === "isEmpty" || operator === "isNotEmpty") {
    return operator === "isEmpty" ? day === undefined : day !== undefined;
  }
  const first = calendarDay(values[0]);
  if (!(day && first)) {
    return false;
  }
  switch (operator) {
    case "equals":
      return day === first;
    case "notEquals": {
      const last = values.length > 1 ? calendarDay(values[1]) : undefined;
      return last ? day < first || day > last : day !== first;
    }
    case "before":
    case "lessThan":
      return day < first;
    case "after":
    case "greaterThan":
      return day > first;
    case "greaterThanOrEqual":
      return day >= first;
    case "lessThanOrEqual":
      return day <= first;
    case "between": {
      const last = calendarDay(values[1] ?? values[0]);
      if (!last) {
        return false;
      }
      return last < first
        ? day >= last && day <= first
        : day >= first && day <= last;
    }
    default:
      return true;
  }
}

function matchesNumberFilter(
  actual: number,
  operator: string,
  values: number[]
): boolean {
  switch (operator) {
    case "greaterThan":
      return actual > (values[0] ?? Number.NaN);
    case "greaterThanOrEqual":
      return actual >= (values[0] ?? Number.NaN);
    case "lessThan":
      return actual < (values[0] ?? Number.NaN);
    case "lessThanOrEqual":
      return actual <= (values[0] ?? Number.NaN);
    default:
      return (
        actual >= (values[0] ?? Number.NaN) &&
        actual <= (values[1] ?? Number.NaN)
      );
  }
}

/** Resolve labels with strict primitive identity, preserving unknown stored choices. */
export function dataTypeOptionLabel(value: unknown, options?: unknown): string {
  const option = Array.isArray(options)
    ? options.find((item) => Object.is(item.value, value))
    : undefined;
  return option?.label ?? String(value ?? "");
}

/** What a column says about showing its values as text. */
export interface FieldTextColumn extends ColumnValueFormat {
  options?: unknown;
  typeKey?: string;
  typeOptions?: FieldTypeOptions;
}

const matchingOption = (value: unknown, options: unknown) =>
  Array.isArray(options)
    ? (options as ContractRecord[]).find((item) =>
        Object.is(item?.value, value)
      )
    : undefined;

/**
 * A field's value as one line of text — titles, group and lane names, labels
 * read aloud: option labels, numbers and dates in the column's format and the
 * table locale, places by name. Empty values give "".
 */
export function fieldText(
  value: unknown,
  column: FieldTextColumn | undefined,
  locale?: string,
  row?: ContractRecord
): string {
  const kitType = column
    ? resolveDataType(column.type, row, column.typeKey)
    : undefined;
  if (isFieldType(kitType)) {
    return fieldTypeText(kitType, value, column?.typeOptions, { locale, row });
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => fieldText(item, column, locale, row))
      .filter(Boolean)
      .join(", ");
  }
  const option = matchingOption(value, column?.options);
  if (option) {
    return String(option.label ?? option.value ?? "");
  }
  if (value === null || value === undefined || value === "") {
    return "";
  }
  const type = column
    ? resolveDataType(column.type, row, column.typeKey)
    : undefined;
  const formatted = formatColumnValue(
    value,
    column && { ...column, type },
    locale,
    undefined,
    row
  );
  if (formatted !== undefined) {
    return formatted;
  }
  if (type === "location") {
    return formatLocation(value);
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * Group headings use accessor values and option labels, never aggregated
 * IDs; with the column, numbers and dates read in its format.
 */
export function groupedValueLabel(
  value: unknown,
  options?: unknown,
  format?: { column?: FieldTextColumn; locale?: string }
): string {
  if (format?.column) {
    return fieldText(
      value,
      { ...format.column, options: options ?? format.column.options },
      format.locale
    );
  }
  return Array.isArray(value)
    ? value.map((item) => dataTypeOptionLabel(item, options)).join(", ")
    : dataTypeOptionLabel(value, options);
}

const YEAR_MONTH_GROUP_KEY = /^\d{4}-\d{2}$/;

/** A record's group key: `""` groups the records without a value. */
export function groupValueKey(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

/**
 * The heading of the group of records without a value, in Kanban lanes and
 * list and gallery sections alike.
 */
export function emptyGroupLabel(locale?: string): string {
  return locale?.toLowerCase().startsWith("fr") ? "Aucune valeur" : "No value";
}

/**
 * Date columns group by calendar month, whatever their accessor: the key is
 * the local `YYYY-MM` of the value, or `""` when it is not a date.
 */
export function dateGroupKey(value: unknown): string {
  const date = parseDateValue(value);
  if (!date) {
    return "";
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * A group heading: date columns read their month key as the month's name;
 * other columns read the value like `groupedValueLabel`.
 */
export function groupHeadingLabel(
  groupingValue: unknown,
  value: unknown,
  column: FieldTextColumn | undefined,
  locale?: string
): string {
  if (
    column?.type === "date" &&
    typeof groupingValue === "string" &&
    YEAR_MONTH_GROUP_KEY.test(groupingValue)
  ) {
    return formatDateValue(`${groupingValue}-01`, {
      preset: "month-year",
      locale,
    });
  }
  return groupedValueLabel(value, column?.options, { column, locale });
}

/** Count and select records, excluding synthetic rows at every grouping depth. */
export function groupedLeafRows<
  T extends { getIsGrouped: () => boolean; subRows: T[] },
>(row: T): T[] {
  return row.getIsGrouped() ? row.subRows.flatMap(groupedLeafRows) : [row];
}

export function dataTypeFilter(type?: string, hasOptions = false) {
  if (!type) {
    return hasOptions ? "select" : "text";
  }
  return TABLE_DATA_TYPES[resolveDataType(type)].filter;
}

/** A select with more options than this opens a searchable list instead: a plain select draws every option. */
export const LONG_OPTION_LIST = 100;
/** A list of options draws at most this many matches; typing reaches the others. */
export const OPTION_RENDER_LIMIT = 300;
/** The options a list draws, and how many matches it leaves for the search to narrow. */
export function limitOptions<T>(
  options: readonly T[],
  limit = OPTION_RENDER_LIMIT
): { shown: readonly T[]; hidden: number } {
  return options.length > limit
    ? { shown: options.slice(0, limit), hidden: options.length - limit }
    : { shown: options, hidden: 0 };
}

export const optionControlKey = (value: unknown): string =>
  JSON.stringify([typeof value, value]);
export function optionControlValue(key: string): unknown {
  try {
    return JSON.parse(key)[1];
  } catch {
    return key;
  }
}

/** Date-only inputs use local calendar components, never a UTC conversion. */
export function dataTypeDateInput(value: unknown): string {
  if (value == null || value === "") {
    return "";
  }
  if (typeof value === "string" && DATE_ONLY_PATTERN.test(value)) {
    return value;
  }
  const date =
    value instanceof Date ? value : new Date(value as string | number);
  if (!Number.isFinite(date.getTime())) {
    return "";
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Structural validation applies even when the application does not supply a schema. */
export function dataTypeValueError(
  type: string,
  value: unknown
): string | undefined {
  if (value == null || value === "") {
    return;
  }
  return isFieldType(type)
    ? validateFieldType(type, value)
    : builtInValueError(type, value);
}

function builtInValueError(type: string, value: unknown): string | undefined {
  if (type === "location") {
    return locationValueError(value);
  }
  if (
    type === "number" &&
    (typeof value !== "number" || !Number.isFinite(value))
  ) {
    return "Expected a valid number";
  }
  if (
    ["boolean", "switch", "checkbox"].includes(type) &&
    typeof value !== "boolean"
  ) {
    return "Expected a boolean";
  }
  if (
    type === "multiSelect" &&
    (!Array.isArray(value) ||
      value.some(
        (item) => !["string", "number", "boolean"].includes(typeof item)
      ))
  ) {
    return "Expected an array of option values";
  }
  if (type === "date" || type === "datetime") {
    const date =
      value instanceof Date ? value : new Date(value as string | number);
    if (!Number.isFinite(date.getTime())) {
      return "Expected a valid date";
    }
    if (
      typeof value === "string" &&
      DATE_ONLY_PATTERN.test(value) &&
      date.toISOString().slice(0, 10) !== value
    ) {
      return "Expected a valid date";
    }
  }
}

/** Appearance overrides for a built-in action. Colors accept CSS values. */
export interface ActionAppearance<TIcon> {
  label?: string;
  icon?: TIcon;
  color?: string;
  variant?: "default" | "destructive";
  confirmLabel?: string;
  confirmTitle?: string;
  confirmDescription?: string;
}

export type RowActionId = "view" | "edit" | "duplicate" | "delete";
export type BulkActionId =
  | "addTags"
  | "copy"
  | "delete"
  | "edit"
  | "export"
  | "removeTags"
  | "selectAll";

export interface ActionAppearanceConfig<TIcon> {
  /** Overrides for built-in row menu actions. */
  rowActionAppearance?: Partial<Record<RowActionId, ActionAppearance<TIcon>>>;
  /** Overrides for built-in selection bar actions. */
  bulkActionAppearance?: Partial<Record<BulkActionId, ActionAppearance<TIcon>>>;
}

/** Include a configured limit even when it falls outside the suggested choices. */
export function viewLimitOptions(
  choices: readonly number[],
  current: number,
  allLabel?: string
): { value: string; label: string }[] {
  return [...new Set([...choices, current])]
    .sort((left, right) => left - right)
    .map((count) => ({
      value: String(count),
      label: count === 0 && allLabel ? allLabel : String(count),
    }));
}

/** Zero explicitly disables a display limit. Omitted values inherit defaults. */
export function viewDisplayLimit(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : undefined;
}
