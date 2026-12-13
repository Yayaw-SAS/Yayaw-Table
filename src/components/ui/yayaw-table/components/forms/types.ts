/**
 * Form field types and interfaces
 * This file defines the types used for the form builder system
 */
import type { ReactNode } from "react";
import type { z } from "zod";
import type { TableConfig } from "../../config/helpers";
import type { TableActions } from "../../providers/table-provider";
import type { DataTableTranslations } from "../../types/translations";
import type {
  ConditionField,
  FormRule,
} from "../../utils/form-conditions";
import type { TableView } from "../../types/view-types";
import type {
  FormLayoutAction,
  FormLayoutBlock,
  FormLayoutRuntime,
} from "../../utils/form-layout";
import type { RecordPresentationConfig } from "../../utils/record-presentation";
import type {
  FormExperienceOptions,
  FormFieldExperience,
} from "../../utils/form-experience";

/** Live state exposed to layout renderers and custom form actions. */
export type FormBlockContext<TFieldValues extends FieldValues = FieldValues> =
  FormConfigContext<TFieldValues> & FormLayoutRuntime;
export type FormBlock<TFieldValues extends FieldValues = FieldValues> =
  FormLayoutBlock<FormBlockContext<TFieldValues>, ReactNode>;
export type FormAction<TFieldValues extends FieldValues = FieldValues> =
  FormLayoutAction<FormBlockContext<TFieldValues>>;

/** Form values type (generic record) */
export type FieldValues = Record<string, unknown>;

/** Field path (dot-notation string for nested fields) */
export type Path<T extends FieldValues> = keyof T extends string
  ? keyof T
  : string;

export type FormConfigMode = "create" | "edit";

/**
 * The rules a form evaluates (`FormConfig.rules`, plus the legacy `hidden`
 * predicates converted at load) and its fields as the engine sees them.
 */
export interface FormRuleSet {
  rules: FormRule[];
  fields: ConditionField[];
}

export interface FormConfigContext<
  TFieldValues extends FieldValues = FieldValues,
  TRowData extends Record<string, unknown> = Record<string, unknown>,
> {
  bulkEdit?: {
    ids: readonly string[];
    rows: readonly Record<string, unknown>[];
    fields: readonly string[];
  };
  setFieldValue?: (name: string, value: unknown) => void;
  touchField?: (name: string) => void;
  formType: string;
  initialData?: Partial<TFieldValues>;
  mode: FormConfigMode;
  row?: TRowData;
  tableId: string;
  tableType: string;
  values?: Partial<TFieldValues>;
  locale?: string;
  translations?: DataTableTranslations;
  /** Set by the form runtime: the rules evaluated against `values`. */
  formRules?: FormRuleSet;
}

/**
 * Minimal field API shape passed from TanStack Form's form.Field children.
 * Used by field components to avoid depending on @tanstack/react-form in types.
 */
export interface FormFieldApi<TValue = unknown> {
  handleBlur: () => void;
  handleChange(value: TValue): void;
  name: string;
  state: {
    meta: { errors: string[]; isValid: boolean };
    value: TValue;
  };
}

/**
 * Declarative form section that groups existing fields for clearer admin forms.
 */
export interface FormSectionDefinition<
  TFieldValues extends FieldValues = FieldValues,
> {
  description?: string;
  descriptionKey?: string;
  columns?: 1 | 2 | 3;
  fields: Path<TFieldValues>[];
  id: string;
  title?: string;
  titleKey?: string;
  /** The section can be folded; its title becomes a button. */
  collapsible?: boolean;
  /** `"auto"`: open when it holds a required field or an error, or comes first. */
  defaultOpen?: boolean | "auto";
}

/**
 * Union type of all possible field definitions
 */
export type AnyFieldDefinition<TFieldValues extends FieldValues = FieldValues> =
  | CheckboxFieldDefinition<TFieldValues>
  | CollectionFieldDefinition<TFieldValues>
  | CustomFieldDefinition<TFieldValues>
  | DateFieldDefinition<TFieldValues>
  | DynamicValueFieldDefinition<TFieldValues>
  | LocationFieldDefinition<TFieldValues>
  | MultiSelectFieldDefinition<TFieldValues>
  | NumberFieldDefinition<TFieldValues>
  | RadioFieldDefinition<TFieldValues>
  | SelectFieldDefinition<TFieldValues>
  | SelectWithAddNewFieldDefinition<TFieldValues>
  | SwitchFieldDefinition<TFieldValues>
  | TablePickerFieldDefinition<TFieldValues>
  | TextareaFieldDefinition<TFieldValues>
  | TextFieldDefinition<TFieldValues>
  | UrlFieldDefinition<TFieldValues>
  | ValueTypeFieldDefinition<TFieldValues>
  | FieldTypeFieldDefinition<TFieldValues>;

export interface FormSelectOption {
  /** URL of a monochrome icon that follows the option label color. */
  iconUrl?: string;
  /** Country or region code (ISO 3166-1 alpha-2) shown as a flag. */
  flag?: string;
  /** Picture of the option (a person's photo); initials otherwise. */
  avatar?: string;
  /** A second, quieter line under the label. */
  description?: string;
  label: string;
  value: boolean | number | string;
  disabled?: boolean;
  color?: string;
}
export type FormOptions =
  | FormSelectOption[]
  | ((
      context: FormConfigContext
    ) => FormSelectOption[] | Promise<FormSelectOption[]>);

/**
 * Base field definition that all fields extend
 */
export interface BaseFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends FormFieldExperience<FormConfigContext, AnyFieldDefinition> {
  description?: string;
  descriptionKey?: string;
  disabled?: boolean | ((context: FormConfigContext) => boolean);
  hidden?: boolean | ((context: FormConfigContext) => boolean);
  bulkEdit?: boolean;
  /**
   * Bulk editing: `false` keeps the field out; `{ ops }` lists the operations
   * offered (see `utils/bulk-operations.ts`), `{ irreversible: true }` always
   * confirms.
   */
  bulk?: import("../../utils/bulk-operations").BulkFieldSetting;
  /**
   * `true`: values unique per row (codes, e-mails…) are never bulk edited.
   * On a collection, the item fields that must not repeat.
   */
  unique?: boolean | string[];
  /** Shown but never edited, bulk included. */
  readOnly?: boolean;
  defaultValue?: unknown;
  schema?: z.ZodType;
  options?: FormOptions;
  optionDependencies?: string[];
  optionsScope?: string | number;
  searchOptions?: (
    query: string,
    context: FormConfigContext,
    signal: AbortSignal
  ) => FormSelectOption[] | Promise<FormSelectOption[]>;
  resolveOptions?: (
    values: unknown[],
    context: FormConfigContext,
    signal: AbortSignal
  ) => FormSelectOption[] | Promise<FormSelectOption[]>;
  createOption?: (
    label: string,
    context: FormConfigContext,
    signal: AbortSignal
  ) => FormSelectOption | Promise<FormSelectOption>;
  searchMinLength?: number;
  searchDebounceMs?: number;
  itemFields?: AnyFieldDefinition[];
  validateItem?: (item: FieldValues, index: number | null) => string[];
  validateItems?: (items: readonly FieldValues[]) => string[];
  min?: number;
  max?: number;
  valueTypeField?: string;
  supportedTypes?: Array<"boolean" | "json" | "number" | "string">;
  dependsOn?: { field: string; transform: (value: unknown) => unknown };
  label: string;
  labelKey?: string;
  /** Options of a field type (money, ranges, files, rich text…) or of the `choices` editor. */
  typeOptions?: import("../../utils/field-types/registry").FieldTypeOptions;
  name: Path<TFieldValues>;
  placeholder?: string;
  placeholderKey?: string;
  required?: boolean;
  translationConfig?: {
    namespace: string;
  };
}

/**
 * Props that custom/render field components receive (TanStack Form field API)
 */
export interface BaseFieldProps<
  _TFieldValues extends FieldValues = FieldValues,
> {
  field: FormFieldApi<unknown>;
  form: {
    getFieldValue: (name: string) => unknown;
    setFieldValue: (name: string, value: unknown) => void;
  };
}

/**
 * Checkbox field
 */
export interface CheckboxFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  type: "checkbox";
  variant?: "checkbox" | "switch";
}

export type CollectionFieldItem = Record<string, unknown>;

export interface CollectionFieldColumnDefinition {
  header: string;
  id: string;
  render?: (item: CollectionFieldItem, index: number) => ReactNode;
}

export interface CollectionFieldCreateAction {
  createItem: (items: readonly CollectionFieldItem[]) => CollectionFieldItem;
  id?: string;
  label: string;
}

export interface CollectionFieldActionLabels {
  actions: string;
  addTitle: string;
  cancel: string;
  deleteItem: string;
  editItem: string;
  editTitle: string;
  moveDown: string;
  moveUp: string;
  save: string;
}

/**
 * Collection field for editing array-like values with add/edit/delete/reorder
 * controls. The form value remains the source of truth.
 */
export interface CollectionFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  addLabel?: string;
  columns?: CollectionFieldColumnDefinition[];
  collectionMode?: "inline" | "dialog";
  createActions?: CollectionFieldCreateAction[];
  createItem?: (items: readonly CollectionFieldItem[]) => CollectionFieldItem;
  emptyLabel?: string;
  getItemKey?: (item: CollectionFieldItem, index: number) => string;
  itemLabel?: string;
  labelKeys?: Partial<Record<keyof CollectionFieldActionLabels, string>>;
  labels?: Partial<CollectionFieldActionLabels>;
  renderItemForm?: (props: {
    disabled?: boolean;
    index: number | null;
    item: CollectionFieldItem;
    onChange: (item: CollectionFieldItem) => void;
  }) => ReactNode;
  type: "collection";
  validateItem?: (item: CollectionFieldItem, index: number | null) => string[];
  validateItems?: (items: readonly CollectionFieldItem[]) => string[];
}

/**
 * Custom field for special cases
 */
export interface CustomFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  renderField: (props: BaseFieldProps<TFieldValues>) => ReactNode;
  type: "custom";
}

/**
 * Date field using a native date input for predictable serialized values.
 */
export interface DateFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  format?: string;
  maxDate?: Date | string;
  minDate?: Date | string;
  type: "date";
  /**
   * Pick a time as well as a date: the value is an ISO 8601 instant
   * (`"2026-10-11T07:30:00.000Z"`) instead of a `YYYY-MM-DD` day.
   */
  withTime?: boolean;
  /** IANA zone the date and time are picked in; the runtime's without one. */
  timeZone?: string;
  /** The column's date pattern: its day order drives typing. */
  dateFormat?: string;
  dateDisplayPreset?: import("../../utils/value-format").DateDisplayPreset;
  /** The column's value format contract (field kit). */
  valueFormat?: import("../../utils/value-format").ColumnFormatSpec;
}

/**
 * Dynamic value field that changes based on another field
 */
export interface DynamicValueFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  dependsOn: {
    field: Path<TFieldValues>;
    transform: (value: unknown) => unknown;
  };
  type: "dynamic-value";
}

export type FieldDefinition =
  | CheckboxFieldDefinition
  | CollectionFieldDefinition
  | DateFieldDefinition
  | DynamicValueFieldDefinition
  | MultiSelectFieldDefinition
  | NumberFieldDefinition
  | RadioFieldDefinition
  | SelectFieldDefinition
  | SelectWithAddNewFieldDefinition
  | TextFieldDefinition
  | ValueTypeFieldDefinition;

/**
 * All possible field types
 */
export type FieldType = AnyFieldDefinition["type"];

/**
 * Form configuration
 */
export interface FormConfig<TFieldValues extends FieldValues = FieldValues>
  extends FormExperienceOptions {
  /** Default values, or a function of the context (mode, row, table). */
  defaultValues?:
    | Partial<TFieldValues>
    | ((context: FormConfigContext) => Partial<TFieldValues>);
  title?: string | ((mode: FormConfigMode, row?: FieldValues) => string);
  description?: string;
  /** Legacy per-form fallback. Prefer the table-wide presentation option. */
  presentation?: RecordPresentationConfig;
  width?: string;
  submitLabel?: string;
  cancelLabel?: string;
  submitMode?: "full" | "patch";
  loadInitialValues?: (
    row: FieldValues | undefined,
    context: FormConfigContext,
    signal: AbortSignal
  ) => FieldValues | Promise<FieldValues>;
  transform?: (
    values: FieldValues,
    context: FormConfigContext
  ) => FieldValues | Promise<FieldValues>;
  fields: AnyFieldDefinition<TFieldValues>[];
  /**
   * Declarative conditions (shared with the Form view): show, hide, require
   * or set fields from other values. Conditions point at field names
   * (`fieldId`), effects at `then.fieldIds`. Fields keep their `hidden`
   * predicate too; it is converted to a rule when the form loads.
   */
  rules?: FormRule[];
  id: string;
  schema?: z.ZodType<TFieldValues>;
  sections?: FormSectionDefinition<TFieldValues>[];
  /** Optional composition around automatically generated or configured fields. */
  blocks?: FormBlock<TFieldValues>[];
  translations?: {
    keys: {
      [key: string]: string;
    };
    namespace: string;
  };
}

/**
 * Number field with min/max constraints
 */
export interface NumberFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  max?: number;
  min?: number;
  step?: number;
  type: "number";
  /** The column's number format: typed amounts read in the table's language. */
  numberFormat?: import("../../utils/value-format").NumberFormatConfig;
  /** The column's value format contract (field kit). */
  valueFormat?: import("../../utils/value-format").ColumnFormatSpec;
}

/**
 * Radio group field for single-choice enum values.
 */
export interface RadioFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  optionKeys?: string[];
  options?: FormOptions;
  type: "radio";
}

/**
 * Basic select field
 */
export interface SelectFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  optionKeys?: string[];
  options?: FormOptions;
  /** A button opening a list that filters as you type, for long option lists. */
  searchable?: boolean;
  type: "select";
}

/**
 * Multi-select field for editing array values from a finite option set.
 */
export interface MultiSelectFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  optionKeys?: string[];
  options?: FormOptions;
  /** A button opening a list that filters as you type, for long option lists. */
  searchable?: boolean;
  type: "multiSelect";
}

/**
 * Select field with ability to add new options
 */
export interface SelectWithAddNewFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  onAddNew?: () => void;
  optionKeys?: string[];
  options?: FormOptions;
  optionsLoader?: () => Promise<string[]>;
  type: "select-with-add-new";
}

/**
 * Switch field (special case of checkbox)
 */
export interface SwitchFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  type: "switch";
}

export interface TablePickerFieldConfig<
  TRow extends Record<string, unknown> = Record<string, unknown>,
  TFieldValues extends FieldValues = FieldValues,
> {
  /** Optional server and saved-view contracts for the nested table. */
  actions?:
    | TableActions
    | ((context: FormConfigContext<TFieldValues>) => TableActions | undefined);
  /** A complete table catalogue, optionally derived from the current form. */
  config:
    | TableConfig
    | ((context: FormConfigContext<TFieldValues>) => TableConfig);
  /** Optional local rows, optionally derived from the current form. */
  data?: TRow[] | ((context: FormConfigContext<TFieldValues>) => TRow[]);
  /** Convert a table row to the stable string ID used by table selection. */
  getRowId?: (row: TRow) => string;
  initialActiveViewId?: string;
  initialViews?: TableView[];
  locale?: string;
  /** Limit the scrolling table body height. */
  maxHeight?: string;
  /** Allow several selected values. Defaults to true. */
  multiple?: boolean;
  /** Convert a selected row ID to the value stored in the form. */
  parseValue?: (id: string) => unknown;
  /** Toggle a row when its non-interactive area is clicked. Defaults to true. */
  selectOnRowClick?: boolean;
  /** Keep nested table state in the URL. Defaults to false for form fields. */
  syncUrl?: boolean;
  /** The nested table catalogue identifier. */
  tableType: string;
  /**
   * `linked` (default): the chosen records as chips with a Browse button
   * opening the table in a stacked panel; `table`: the table inside the form.
   */
  display?: "linked" | "table";
  /** The chip label of a row (its `name`, `title` or `label` by default). */
  getLabel?: (row: TRow) => string;
  translations?: DataTableTranslations;
}

export interface TablePickerFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  tablePicker: TablePickerFieldConfig<Record<string, unknown>, TFieldValues>;
  type: "tablePicker";
}

/**
 * Textarea field for multiline input
 */
export interface TextareaFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  rows?: number;
  type: "textarea" | "json";
}

/**
 * Text field for single line input
 */
export interface TextFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  inputType?: "email" | "password" | "tel" | "text" | "url";
  type: "text";
}

/**
 * A place `{ lat, lng, label?, address? }`: address search with the host's
 * `actions.geocode`, name and coordinates.
 */
export interface LocationFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  type: "location";
}

/**
 * URL field with optional Open Graph meta preview
 */
export interface UrlFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  showMetaPreview?: boolean;
  type: "url";
}

/**
 * Value type field that renders different inputs based on value type
 */
export interface ValueTypeFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  supportedTypes?: Array<"boolean" | "json" | "number" | "string">;
  type: "value-type";
  valueTypeField: Path<TFieldValues>;
}

/**
 * A field type of the kit (money, range, priceOrPercent, measure, time,
 * dateRange, zonedDateTime, timeZone, color, file, image, richText,
 * templateText, pastedList, keyValue), configured with `typeOptions`.
 */
export interface FieldTypeFieldDefinition<
  TFieldValues extends FieldValues = FieldValues,
> extends BaseFieldDefinition<TFieldValues> {
  type: import("../../utils/field-types/registry").FieldTypeId;
}
