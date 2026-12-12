import {
  bulkClearCandidate,
  bulkConditionState,
  bulkMixedDependencies,
  bulkMixedDependencyIds,
} from "../../utils/bulk-editor";
import { bulkFieldExclusion } from "../../utils/bulk-operations";
import {
  cloneFormValue,
  fieldIsDisabled,
  fieldIsHidden,
  formRuleSet,
  formValuesEqual,
  validateForm,
} from "./form-runtime";
import type {
  AnyFieldDefinition,
  FieldValues,
  FormConfig,
  FormConfigContext,
} from "./types";

const reservedFields = new Set([
  "id",
  "_id",
  "createdAt",
  "updatedAt",
  "created_at",
  "updated_at",
]);

/** Start with common values, never the first row's differing values. */
export const commonBulkValues = (rows: readonly FieldValues[]): FieldValues =>
  cloneFormValue(
    Object.fromEntries(
      Object.entries(rows[0] ?? {}).filter(([key, value]) =>
        rows.every((row) => formValuesEqual(row[key], value))
      )
    )
  );

/** A bulk context evaluating the config's declared rules on the shared values (mixed ones never match). */
export const bulkRuleContext = (
  config: FormConfig,
  context: FormConfigContext
): FormConfigContext => ({
  ...context,
  formRules: formRuleSet(config, { legacy: false }),
});

/** The declared rules of a bulk context, with the fields whose values differ across rows. */
export const bulkRuleState = (context: FormConfigContext) =>
  context.formRules && context.bulkEdit
    ? bulkConditionState({
        rules: context.formRules.rules,
        fields: context.formRules.fields,
        rows: context.bulkEdit.rows,
        applied: context.bulkEdit.fields,
        values: (context.values ?? {}) as FieldValues,
      })
    : undefined;

/** Labels of the mixed fields a field's rules read, for the "mixed" note. */
export const bulkMixedFieldsOf = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): string[] => {
  const state = bulkRuleState(context);
  return state && context.formRules
    ? bulkMixedDependencies(context.formRules, field.name, state.mixed)
    : [];
};

/** Mixed fields a field's rules read, with ids for "Choose … first" links. */
export const bulkMixedDependenciesOf = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): { id: string; label: string }[] => {
  const state = bulkRuleState(context);
  if (!(state && context.formRules)) {
    return [];
  }
  const ids = bulkMixedDependencyIds(
    context.formRules,
    field.name,
    state.mixed
  );
  const labels = bulkMixedDependencies(
    context.formRules,
    field.name,
    state.mixed
  );
  return ids.map((id, index) => ({ id, label: labels[index] ?? id }));
};

/** Unique, read-only and `bulk: false` fields are never bulk edited. */
const bulkExcluded = (field: AnyFieldDefinition): boolean =>
  reservedFields.has(field.name) ||
  bulkFieldExclusion(field as Parameters<typeof bulkFieldExclusion>[0]) !==
    undefined;

/** Legacy predicates run per row, with the draft's changed dependencies. */
const editableInEveryRow = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): boolean => {
  const patch = Object.fromEntries(
    (context.bulkEdit?.fields ?? []).map((name) => [
      name,
      context.values?.[name],
    ])
  );
  return (context.bulkEdit?.rows ?? []).every((row) => {
    const rowContext = {
      ...context,
      formRules: undefined,
      row,
      values: { ...row, ...patch },
    };
    return !(
      fieldIsHidden(field, rowContext) || fieldIsDisabled(field, rowContext)
    );
  });
};

/**
 * Check conditional fields against every target, including explicitly
 * changed dependencies. Declared rules read the edited values or the value
 * shared by every row; a value that differs is treated as not matching.
 */
export const bulkFieldEditable = (
  field: AnyFieldDefinition,
  context: FormConfigContext
): boolean => {
  if (bulkExcluded(field)) {
    return false;
  }
  if (!editableInEveryRow(field, context)) {
    return false;
  }
  return !bulkRuleState(context)?.evaluation.hidden.has(field.name);
};

/** Fields held back only by a rule reading mixed values, with those values' labels. */
export const bulkBlockedFields = (
  fields: readonly AnyFieldDefinition[],
  context: FormConfigContext
): { field: AnyFieldDefinition; mixed: string[]; mixedIds: string[] }[] =>
  fields.flatMap((field) => {
    if (
      bulkExcluded(field) ||
      bulkFieldEditable(field, context) ||
      !editableInEveryRow(field, context)
    ) {
      return [];
    }
    const dependencies = bulkMixedDependenciesOf(field, context);
    return dependencies.length
      ? [
          {
            field,
            mixed: dependencies.map((item) => item.label),
            mixedIds: dependencies.map((item) => item.id),
          },
        ]
      : [];
  });

/** Keep field validation, but not a full-row schema that requires untouched fields. */
export const bulkFormConfig = (
  config: FormConfig,
  context: FormConfigContext
): FormConfig => ({
  ...config,
  schema: undefined,
  submitMode: "full",
  fields: config.fields
    .filter(
      (field) =>
        context.bulkEdit?.fields.includes(field.name) &&
        bulkFieldEditable(field, context)
    )
    .sort(
      (left, right) =>
        (context.bulkEdit?.fields.indexOf(left.name) ?? 0) -
        (context.bulkEdit?.fields.indexOf(right.name) ?? 0)
    )
    .map((field) => ({ ...field, hidden: false, disabled: false })),
});

/** Strip untouched fields before validation and transforms, including undeclared row metadata. */
export const bulkFormValues = (
  config: FormConfig,
  values: FieldValues
): FieldValues =>
  cloneFormValue(
    Object.fromEntries(
      config.fields.map((field) => [field.name, values[field.name]])
    )
  );

/** Invalid completion reports must never clear unrelated rows or cause a silent success. */
export const bulkCompletion = (
  ids: string[],
  result: { success: boolean; failedIds?: string[] }
): { completed: string[]; remaining: string[] } => {
  if (result.success) {
    return { completed: [...ids], remaining: [] };
  }
  const failed = result.failedIds;
  if (!failed?.length || failed.some((id) => !ids.includes(id))) {
    return { completed: [], remaining: [...ids] };
  }
  return {
    completed: ids.filter((id) => !failed.includes(id)),
    remaining: ids.filter((id) => failed.includes(id)),
  };
};

/** Validate drafts without publishing them; reject unsupported clears through the field schema. */
export async function validateBulkDraft(
  config: FormConfig,
  context: FormConfigContext
) {
  const values = context.values ?? {};
  const [draft, candidates] = await Promise.all([
    validateForm(config, bulkFormValues(config, values), context),
    Promise.all(
      config.fields.map(async (field) => {
        const candidate = bulkClearCandidate(field);
        if (!candidate) {
          return;
        }
        const result = await validateForm(
          { ...config, schema: undefined, fields: [field] },
          { [field.name]: candidate.value },
          { ...context, values: { ...values, [field.name]: candidate.value } }
        );
        return Object.keys(result.errors).length
          ? undefined
          : ([field.name, candidate.value] as const);
      })
    ),
  ]);
  const clearValues: FieldValues = {};
  for (const candidate of candidates) {
    if (candidate) {
      clearValues[candidate[0]] = candidate[1];
    }
  }
  return {
    valid: config.fields.length > 0 && !Object.keys(draft.errors).length,
    clearValues,
  };
}
