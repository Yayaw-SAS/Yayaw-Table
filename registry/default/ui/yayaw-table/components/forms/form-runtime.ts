import { bulkConditionState } from "../../utils/bulk-editor";
import {
  type FieldLabelKey,
  fieldLabel,
  translationLookup,
} from "../../utils/field-kit";
import { fieldTypeFormCheck } from "../../utils/field-types/registry";
import {
  type ConditionField,
  conditionFieldType,
  evaluateForm,
  type FormEvaluation,
  type FormRule,
  normalizeRules,
  predicateRule,
} from "../../utils/form-conditions";
import {
  applyComputedValues,
  expandFollowUps,
  fieldIsReadOnly,
  formIsEmpty,
  formUxLabel,
  inactiveFollowUpNames,
  resolveDefaultValues,
} from "../../utils/form-experience";
import { translateFormBlocks } from "../../utils/form-layout";
import {
  dataTypeValueError,
  isJsonFormDraft,
  jsonFormDraft,
  parseJsonFormValue,
} from "../../utils/table-contracts";
import type {
  AnyFieldDefinition,
  FieldValues,
  FormConfig,
  FormConfigContext,
  FormRuleSet,
  FormSectionDefinition,
} from "./types";

/** Clone editable data without sharing nested values with a row or configuration. */
export const cloneFormValue = <T>(value: T): T => {
  if (isJsonFormDraft(value)) {
    return jsonFormDraft(value.text) as T;
  }
  if (value instanceof Date) {
    return new Date(value.getTime()) as T;
  }
  if (Array.isArray(value)) {
    return value.map(cloneFormValue) as T;
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cloneFormValue(item)])
    ) as T;
  }
  return value;
};

export const formValuesEqual = (left: unknown, right: unknown): boolean => {
  if (isJsonFormDraft(left) || isJsonFormDraft(right)) {
    return (
      isJsonFormDraft(left) &&
      isJsonFormDraft(right) &&
      left.text === right.text
    );
  }
  if (Object.is(left, right)) {
    return true;
  }
  if (left instanceof Date || right instanceof Date) {
    return (
      left instanceof Date &&
      right instanceof Date &&
      left.getTime() === right.getTime()
    );
  }
  if (
    !(left && right) ||
    typeof left !== "object" ||
    typeof right !== "object"
  ) {
    return false;
  }
  if (Array.isArray(left) !== Array.isArray(right)) {
    return false;
  }
  const a = Object.entries(left);
  const b = Object.entries(right);
  return (
    a.length === b.length &&
    a.every(
      ([key, value]) =>
        Object.hasOwn(right, key) &&
        formValuesEqual(value, (right as FieldValues)[key])
    )
  );
};

/** The field's own `hidden` flag or predicate, without rules. */
export const fieldHiddenByPredicate = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): boolean =>
  Boolean(
    typeof field.hidden === "function" ? field.hidden(context) : field.hidden
  );

/** Fields as the conditions engine sees them: name, type, label, options. */
export const formRuleFields = (
  fields: readonly AnyFieldDefinition[]
): ConditionField[] =>
  fields.map((field) => ({
    id: field.name,
    type: conditionFieldType(field.type),
    label: field.label,
    options: Array.isArray(field.options) ? field.options : undefined,
    required: field.required,
  }));

/**
 * The legacy `hidden` flag or predicate of each field as a rule, so one
 * engine decides visibility. Predicates still receive the full context.
 */
export const legacyHiddenRules = (
  fields: readonly AnyFieldDefinition[]
): FormRule[] =>
  fields.flatMap((field) =>
    field.hidden === undefined || field.hidden === false
      ? []
      : [
          predicateRule(
            `legacy-hidden:${field.name}`,
            field.name,
            (values, context) =>
              fieldHiddenByPredicate(field, {
                ...(context as FormConfigContext),
                values,
              })
          ),
        ]
  );

const ruleSets = new WeakMap<FormConfig, FormRuleSet>();

/**
 * The rules of a form config: `config.rules` that can act (broken or cyclic
 * ones are dropped) and, unless `legacy: false`, the fields' `hidden`
 * predicates converted at load.
 */
export function formRuleSet(
  config: FormConfig,
  options: { legacy?: boolean } = {}
): FormRuleSet {
  const legacy = options.legacy !== false;
  const cached = legacy ? ruleSets.get(config) : undefined;
  if (cached) {
    return cached;
  }
  const fields = formRuleFields(config.fields);
  const declared = normalizeRules(config.rules ?? [], fields).rules;
  const set = {
    fields,
    rules: legacy
      ? [...legacyHiddenRules(config.fields), ...declared]
      : declared,
  };
  if (legacy) {
    ruleSets.set(config, set);
  }
  return set;
}

const evaluations = new WeakMap<object, [FormRuleSet, FormEvaluation]>();

/** The rules of a context evaluated against its values (bulk editors use the shared values). */
export function formConditions(
  context: FormConfigContext
): FormEvaluation | undefined {
  const set = context.formRules;
  if (!set) {
    return;
  }
  const values = (context.values ?? {}) as Record<string, unknown>;
  const cached = evaluations.get(values);
  if (cached?.[0] === set && !context.bulkEdit) {
    return cached[1];
  }
  const evaluation = context.bulkEdit
    ? bulkConditionState({
        rules: set.rules,
        fields: set.fields,
        rows: context.bulkEdit.rows,
        applied: context.bulkEdit.fields,
        values,
      }).evaluation
    : evaluateForm(set.rules, values, set.fields, { context });
  if (!context.bulkEdit) {
    evaluations.set(values, [set, evaluation]);
  }
  return evaluation;
}

/** A context that evaluates the config's rules (kept when one is already set). */
export const withFormRules = (
  config: FormConfig,
  context: FormConfigContext
): FormConfigContext =>
  context.formRules ? context : { ...context, formRules: formRuleSet(config) };

/** Hidden by its `hidden` predicate or by the form's rules. */
export const fieldIsHidden = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): boolean => {
  const conditions = formConditions(context);
  return conditions
    ? conditions.hidden.has(field.name)
    : fieldHiddenByPredicate(field, context);
};

/** Required by the field itself or by a matching `require` rule. */
export const fieldIsRequired = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): boolean => {
  const conditions = formConditions(context);
  return conditions
    ? conditions.required.has(field.name)
    : Boolean(field.required);
};

export const fieldIsDisabled = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): boolean =>
  Boolean(
    typeof field.disabled === "function"
      ? field.disabled(context)
      : field.disabled
  );

export const defaultFieldValue = (field: AnyFieldDefinition): unknown => {
  if (field.defaultValue !== undefined) {
    return cloneFormValue(field.defaultValue);
  }
  if (["number", "date", "select", "json"].includes(field.type)) {
    return null;
  }
  if (field.type === "collection" || field.type === "multiSelect") {
    return [];
  }
  if (field.type === "switch" || field.type === "checkbox") {
    return false;
  }
  return "";
};

/** Defaults of a form, `defaultValues` possibly a function of the context. */
export const formDefaultValues = (
  config: FormConfig,
  context?: Partial<FormConfigContext>
): FieldValues =>
  resolveDefaultValues(
    config.defaultValues as
      | FieldValues
      | ((context: FormConfigContext) => FieldValues)
      | undefined,
    {
      formType: config.id,
      tableId: config.id,
      tableType: config.id,
      mode: "create",
      values: {},
      ...context,
    } as FormConfigContext
  ) as FieldValues;

export const initialFormValues = (
  config: FormConfig,
  row?: FieldValues,
  context?: Partial<FormConfigContext>
): FieldValues =>
  cloneFormValue({
    ...Object.fromEntries(
      config.fields.map((field) => [field.name, defaultFieldValue(field)])
    ),
    ...formDefaultValues(config, {
      mode: row ? "edit" : "create",
      row,
      ...context,
    } as Partial<FormConfigContext>),
    ...row,
  });

export const resolveFormSections = (
  config: FormConfig
): FormSectionDefinition[] => {
  const remaining = new Set(config.fields.map((field) => field.name));
  const sections: FormSectionDefinition[] = [];
  for (const section of config.sections ?? []) {
    const fields = section.fields.filter((name) => remaining.delete(name));
    if (fields.length) {
      sections.push({ ...section, fields });
    }
  }
  if (remaining.size) {
    let id = "__ungrouped";
    while (sections.some((section) => section.id === id)) {
      id += "_";
    }
    sections.push({ id, fields: [...remaining] });
  }
  return sections;
};

export const translateFormConfig = (config: FormConfig): FormConfig => {
  const keys = config.translations?.keys ?? {};
  const translate = (key: string | undefined, fallback: string | undefined) =>
    key ? (keys[key] ?? fallback) : fallback;
  const field = (value: AnyFieldDefinition): AnyFieldDefinition => ({
    ...value,
    label: translate(value.labelKey, value.label) ?? value.name,
    labelKey:
      value.labelKey && keys[value.labelKey] !== undefined
        ? undefined
        : value.labelKey,
    placeholderKey:
      value.placeholderKey && keys[value.placeholderKey] !== undefined
        ? undefined
        : value.placeholderKey,
    descriptionKey:
      value.descriptionKey && keys[value.descriptionKey] !== undefined
        ? undefined
        : value.descriptionKey,
    description: translate(value.descriptionKey, value.description),
    placeholder: translate(value.placeholderKey, value.placeholder),
    itemFields: value.itemFields?.map(field),
    options: Array.isArray(value.options)
      ? value.options.map((option, index) => ({
          ...option,
          label:
            translate(
              "optionKeys" in value ? value.optionKeys?.[index] : undefined,
              option.label
            ) ?? option.label,
        }))
      : value.options,
  });
  return {
    ...config,
    fields: config.fields.map(field),
    blocks: config.blocks
      ? translateFormBlocks(config.blocks, keys)
      : undefined,
    sections: config.sections?.map((section) => ({
      ...section,
      title: translate(section.titleKey, section.title),
      titleKey:
        section.titleKey && keys[section.titleKey] !== undefined
          ? undefined
          : section.titleKey,
      descriptionKey:
        section.descriptionKey && keys[section.descriptionKey] !== undefined
          ? undefined
          : section.descriptionKey,
      description: translate(section.descriptionKey, section.description),
    })),
  };
};

export interface FormValidationResult {
  values: FieldValues;
  errors: Record<string, string>;
}

const missing = (value: unknown): boolean =>
  value === "" ||
  value === null ||
  value === undefined ||
  (Array.isArray(value) && value.length === 0);

export const dynamicFieldType = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): "boolean" | "json" | "number" | "string" => {
  if (!["dynamic-value", "value-type"].includes(field.type)) {
    return "string";
  }
  const raw =
    field.type === "value-type"
      ? context.values?.[field.valueTypeField ?? ""]
      : field.dependsOn?.transform(context.values?.[field.dependsOn.field]);
  const candidate = String(raw ?? "string") as
    | "boolean"
    | "json"
    | "number"
    | "string";
  return (
    field.supportedTypes ?? ["boolean", "json", "number", "string"]
  ).includes(candidate)
    ? candidate
    : "string";
};

/** A validation message in the form's language (host translations first). */
const validationMessage = (
  key: FieldLabelKey,
  field: AnyFieldDefinition,
  context: FormConfigContext,
  params: Record<string, number | string | undefined> = {}
): string =>
  fieldLabel(key, context.locale, translationLookup(context.translations), {
    label: field.label,
    ...params,
  });

const validateScalar = (
  field: AnyFieldDefinition,
  value: unknown,
  context: FormConfigContext
): string | undefined => {
  // Field types (money, ranges, files…) check their own values.
  const kit = fieldTypeFormCheck(field, value, {
    locale: context.locale,
    translate: translationLookup(context.translations),
    row: context.values,
    required: fieldIsRequired(field, context),
    requiredMessage: validationMessage("form.required", field, context),
  });
  if (kit.handled) {
    return kit.error;
  }
  if (fieldIsRequired(field, context) && missing(value)) {
    return validationMessage("form.required", field, context);
  }
  const numeric =
    field.type === "number" || dynamicFieldType(field, context) === "number";
  if (
    numeric &&
    !missing(value) &&
    (typeof value !== "number" || !Number.isFinite(value))
  ) {
    return validationMessage("form.invalid", field, context);
  }
  const typeError = dataTypeValueError(
    ["dynamic-value", "dynamicValue", "value-type"].includes(field.type)
      ? dynamicFieldType(field, context)
      : field.type,
    value
  );
  if (typeError) {
    return `${field.label}: ${typeError}`;
  }
  if (numeric && typeof value === "number") {
    if (field.min !== undefined && value < field.min) {
      return validationMessage("form.min", field, context, { min: field.min });
    }
    if (field.max !== undefined && value > field.max) {
      return validationMessage("form.max", field, context, { max: field.max });
    }
  }
  return undefined;
};

const validateCollection = async (
  field: AnyFieldDefinition,
  value: unknown[],
  context: FormConfigContext
): Promise<FormValidationResult> => {
  const items: FieldValues[] = [];
  const errors: Record<string, string> = {};
  for (const [index, item] of value.entries()) {
    const path = `${field.name}.${index}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors[path] = "Invalid item";
      continue;
    }
    const child = await validateFormFields(
      field.itemFields ?? [],
      item as FieldValues,
      { ...context, formRules: undefined, values: item as FieldValues }
    );
    items.push(child.values);
    for (const [name, message] of Object.entries(child.errors)) {
      errors[`${path}.${name}`] = message;
    }
    const issues = field.validateItem?.(child.values, index) ?? [];
    if (issues.length) {
      errors[path] = issues.join("; ");
    }
  }
  const issues = field.validateItems?.(items) ?? [];
  if (issues.length) {
    errors[field.name] = issues.join("; ");
  }
  return { values: { [field.name]: items }, errors };
};

const validateField = async (
  field: AnyFieldDefinition,
  value: unknown,
  context: FormConfigContext
): Promise<FormValidationResult> => {
  const values = { [field.name]: value };
  if ((field.type === "number" || field.type === "date") && value === "") {
    values[field.name] = null;
  }
  if (field.type === "json" || dynamicFieldType(field, context) === "json") {
    // An empty JSON editor is an empty value, never the text "null".
    if (isJsonFormDraft(value) && !value.text.trim()) {
      values[field.name] = null;
    }
    try {
      values[field.name] = parseJsonFormValue(value);
    } catch {
      return {
        values,
        errors: { [field.name]: `Invalid ${field.label}: expected valid JSON` },
      };
    }
  }
  const errors: Record<string, string> = {};
  const scalarError = validateScalar(field, values[field.name], context);
  if (scalarError) {
    return { values, errors: { [field.name]: scalarError } };
  }
  if (field.type === "collection" && Array.isArray(value)) {
    const result = await validateCollection(field, value, context);
    Object.assign(values, result.values);
    Object.assign(errors, result.errors);
  }
  if (field.schema) {
    const result = await field.schema.safeParseAsync(values[field.name]);
    if (result.success) {
      values[field.name] = result.data;
    } else {
      for (const issue of result.error.issues) {
        errors[[field.name, ...issue.path].join(".")] = issue.message;
      }
    }
  }
  return { values, errors };
};

export const validateFormFields = async (
  fields: AnyFieldDefinition[],
  values: FieldValues,
  context: FormConfigContext
): Promise<FormValidationResult> => {
  const output = cloneFormValue(values);
  const errors: Record<string, string> = {};
  for (const field of expandFollowUps(fields as AnyFieldDefinition[], output)) {
    if (
      fieldIsHidden(field, context) ||
      fieldIsDisabled(field, context) ||
      fieldIsReadOnly(field)
    ) {
      continue;
    }
    const result = await validateField(field, output[field.name], context);
    Object.assign(output, result.values);
    Object.assign(errors, result.errors);
  }
  return { values: output, errors };
};

export const validateForm = async (
  config: FormConfig,
  input: FieldValues,
  baseContext: FormConfigContext
): Promise<FormValidationResult> => {
  const ruled = withFormRules(config, { ...baseContext, values: input });
  // `set` rules write their values before validation.
  const values = applyComputedValues(
    config.fields,
    { ...input, ...formConditions(ruled)?.setValues },
    ruled
  ) as FieldValues;
  const context = { ...ruled, values };
  const result = await validateFormFields(config.fields, values, context);
  const names = config.fields.map((field) => field.name);
  if (
    config.allowEmpty === false &&
    context.mode === "create" &&
    !context.bulkEdit &&
    formIsEmpty(values, initialFormValues(config, undefined, context), names)
  ) {
    result.errors.form = formUxLabel(
      "formUx.emptyForm",
      context.locale,
      translationLookup(context.translations)
    );
  }
  if (!Object.keys(result.errors).length && config.schema) {
    const parsed = await config.schema.safeParseAsync(result.values);
    if (parsed.success) {
      if (
        parsed.data &&
        typeof parsed.data === "object" &&
        !Array.isArray(parsed.data)
      ) {
        result.values = parsed.data as FieldValues;
      } else {
        result.errors.form = "The form schema must return an object";
      }
    } else {
      for (const issue of parsed.error.issues) {
        result.errors[issue.path.join(".") || "form"] = issue.message;
      }
    }
  }
  return result;
};

export const formSubmissionValues = (
  config: FormConfig,
  values: FieldValues,
  initial: FieldValues,
  baseContext: FormConfigContext
): FieldValues => {
  const context = withFormRules(config, { ...baseContext, values });
  const output =
    config.submitMode === "patch" && context.mode === "edit"
      ? Object.fromEntries(
          config.fields
            .filter(
              (field) =>
                !formValuesEqual(values[field.name], initial[field.name])
            )
            .map((field) => [field.name, values[field.name]])
        )
      : cloneFormValue(values);
  for (const field of config.fields) {
    if (
      fieldIsHidden(field, context) ||
      fieldIsDisabled(field, context) ||
      fieldIsReadOnly(field)
    ) {
      delete output[field.name];
    }
  }
  for (const name of inactiveFollowUpNames(config.fields, values)) {
    delete output[name];
  }
  const followUps = expandFollowUps(config.fields, values).filter(
    (field) => "followUpOf" in field
  );
  for (const field of followUps) {
    if (!(field.name in output) && values[field.name] !== undefined) {
      output[field.name] = cloneFormValue(values[field.name]);
    }
  }
  return output;
};
