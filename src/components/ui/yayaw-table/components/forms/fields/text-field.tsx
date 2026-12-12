/**
 * Text field component for forms (TanStack Form + Field)
 */
"use client";

import { useId } from "react";

import { Field, FieldError, FieldLabel } from "@/src/components/ui/field";
import { Input } from "@/src/components/ui/input";
import { useTranslations } from "../../../providers/table-provider";
import type { FormFieldApi, TextFieldDefinition } from "../types";
import { FieldHelp, type FieldFrameProps, fieldA11y } from "./field-a11y";

interface TextFieldProps<TFieldValues extends Record<string, unknown>> {
  field: TextFieldDefinition<TFieldValues> & FieldFrameProps;
  fieldApi: FormFieldApi<string>;
}

export function TextField<TFieldValues extends Record<string, unknown>>({
  field,
  fieldApi,
}: TextFieldProps<TFieldValues>) {
  const { t } = useTranslations();
  const controlId = useId();
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const invalid = errorMessages.length > 0;
  const a11y = fieldA11y(field, controlId, invalid);

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={controlId}>
        {field.labelKey ? t(field.labelKey) : field.label}
      </FieldLabel>
      <FieldHelp id={a11y.descriptionId}>
        {field.descriptionKey ? t(field.descriptionKey) : field.description}
      </FieldHelp>
      <Input
        {...a11y.control}
        {...a11y.input}
        aria-invalid={invalid}
        disabled={field.disabled === true}
        id={controlId}
        name={fieldApi.name}
        onBlur={fieldApi.handleBlur}
        onChange={(e) => fieldApi.handleChange(e.target.value)}
        placeholder={
          field.placeholderKey ? t(field.placeholderKey) : field.placeholder
        }
        type={field.inputType ?? "text"}
        value={fieldApi.state.value ?? ""}
      />
      <FieldError
        errors={errorMessages.map((message) => ({ message }))}
        id={a11y.errorId}
      />
    </Field>
  );
}
