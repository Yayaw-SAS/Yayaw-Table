"use client";

import { useId, useMemo } from "react";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/src/components/ui/field";
import { useTranslations } from "../../../providers/table-provider";
import type { FieldKitColumn } from "../../../utils/field-kit";
import { FormattedInput } from "../../field-kit/formatted-input";
import { useFieldEditor } from "../../field-kit/use-field-editor";
import type { FormFieldApi, NumberFieldDefinition } from "../types";

interface NumberFieldProps {
  field: NumberFieldDefinition;
  fieldApi: FormFieldApi<number | string>;
}

/**
 * A number of a record form, typed as people write it in the table's
 * language ("12 500,5" in French) and read with the column's format: its
 * currency, unit or percent sits in the field, its bounds show before typing.
 */
export function NumberField({ field, fieldApi }: NumberFieldProps) {
  const { t } = useTranslations();
  const controlId = useId();
  const hintId = `${controlId}-hint`;
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const column = useMemo<FieldKitColumn>(
    () => ({
      type: "number",
      numberFormat: field.numberFormat,
      valueFormat: field.valueFormat,
    }),
    [field.numberFormat, field.valueFormat]
  );
  const spec = useFieldEditor(column, {
    surface: "form",
    min: field.min,
    max: field.max,
    step: field.step,
  });
  const placeholder = field.placeholderKey
    ? t(field.placeholderKey)
    : field.placeholder;
  const invalid = !fieldApi.state.meta.isValid;

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={controlId}>
        {field.labelKey ? t(field.labelKey) : field.label}
      </FieldLabel>
      {field.description != null && (
        <FieldDescription>
          {field.descriptionKey ? t(field.descriptionKey) : field.description}
        </FieldDescription>
      )}
      <FormattedInput
        aria-describedby={spec.hint ? hintId : undefined}
        aria-invalid={invalid}
        aria-required={field.required || undefined}
        data-number-field=""
        disabled={field.disabled === true}
        id={controlId}
        name={fieldApi.name}
        onBlur={fieldApi.handleBlur}
        onInvalidText={(text) => fieldApi.handleChange(text)}
        onValueChange={(value) =>
          fieldApi.handleChange(value === null ? "" : (value as number))
        }
        placeholder={placeholder ?? spec.placeholder}
        spec={spec}
        value={fieldApi.state.value}
      />
      {spec.hint ? (
        <p className="text-muted-foreground text-xs" id={hintId}>
          {spec.hint}
        </p>
      ) : null}
      <FieldError errors={errorMessages.map((message) => ({ message }))} />
    </Field>
  );
}
