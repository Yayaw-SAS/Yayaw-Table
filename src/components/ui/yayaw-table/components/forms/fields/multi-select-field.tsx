/**
 * Multi-select field component for forms (TanStack Form + Field)
 */
"use client";

import { useId } from "react";
import { Field, FieldError, FieldLabel } from "@/src/components/ui/field";
import { useTranslations } from "../../../providers/table-provider";
import type { FormFieldApi, MultiSelectFieldDefinition } from "../types";
import { FieldHelp, type FieldFrameProps, fieldA11y } from "./field-a11y";
import { OptionCombobox } from "./option-combobox";

type MultiSelectOptionValue = boolean | number | string;

interface MultiSelectFieldProps<TFieldValues extends Record<string, unknown>> {
  field: MultiSelectFieldDefinition<TFieldValues> & FieldFrameProps;
  fieldApi: FormFieldApi<MultiSelectOptionValue[]>;
}

export function normalizeMultiSelectFieldValue(
  value: unknown
): MultiSelectOptionValue[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (item): item is MultiSelectOptionValue =>
      typeof item === "number" ||
      typeof item === "string" ||
      typeof item === "boolean"
  );
}

export function toggleMultiSelectFieldValue(input: {
  currentValue: unknown;
  optionValue: MultiSelectOptionValue;
  options: readonly { value: MultiSelectOptionValue }[];
}): MultiSelectOptionValue[] {
  const selected = normalizeMultiSelectFieldValue(input.currentValue);
  return selected.some((value) => Object.is(value, input.optionValue))
    ? selected.filter((value) => !Object.is(value, input.optionValue))
    : [...selected, input.optionValue];
}

export function MultiSelectField<TFieldValues extends Record<string, unknown>>({
  field,
  fieldApi,
}: MultiSelectFieldProps<TFieldValues>) {
  const { t } = useTranslations();
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const value = normalizeMultiSelectFieldValue(fieldApi.state.value);
  const controlId = useId();
  const label = field.labelKey ? t(field.labelKey) : field.label;
  const options = Array.isArray(field.options) ? field.options : [];
  const invalid = errorMessages.length > 0;
  const a11y = fieldA11y(field, controlId, invalid);

  // Several values are always picked from a search and shown as chips.
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      <FieldHelp id={a11y.descriptionId}>
        {field.descriptionKey ? t(field.descriptionKey) : field.description}
      </FieldHelp>
      <OptionCombobox
        describedBy={a11y.control["aria-describedby"]}
        disabled={field.disabled === true}
        id={controlId}
        invalid={invalid}
        label={label}
        multiple
        onBlur={fieldApi.handleBlur}
        onChange={(next) =>
          fieldApi.handleChange(normalizeMultiSelectFieldValue(next))
        }
        options={options.map((option, index) => ({
          ...option,
          label: field.optionKeys?.[index]
            ? t(field.optionKeys[index])
            : option.label,
        }))}
        placeholder={
          field.placeholderKey ? t(field.placeholderKey) : field.placeholder
        }
        required={field.required}
        value={value}
      />
      <FieldError
        errors={errorMessages.map((message) => ({ message }))}
        id={a11y.errorId}
      />
    </Field>
  );
}
