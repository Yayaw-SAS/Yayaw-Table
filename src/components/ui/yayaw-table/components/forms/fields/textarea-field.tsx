"use client";

import { useId } from "react";

import { Field, FieldError, FieldLabel } from "@/src/components/ui/field";
import { Textarea } from "@/src/components/ui/textarea";
import { useTranslations } from "../../../providers/table-provider";
import {
  isJsonFormDraft,
  jsonFormDraft,
  jsonFormText,
} from "../../../utils/table-contracts";
import type { FormFieldApi, TextareaFieldDefinition } from "../types";
import { FieldHelp, type FieldFrameProps, fieldA11y } from "./field-a11y";

interface TextareaFieldProps {
  field: TextareaFieldDefinition & FieldFrameProps;
  fieldApi: FormFieldApi<unknown>;
}

/** The text of a JSON value: empty for no value, never "null". */
export function jsonEditorText(value: unknown): string {
  if (isJsonFormDraft(value)) {
    return value.text;
  }
  return value === null || value === undefined || value === ""
    ? ""
    : jsonFormText(value);
}

export function TextareaField({ field, fieldApi }: TextareaFieldProps) {
  const { t } = useTranslations();
  const controlId = useId();
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const invalid = errorMessages.length > 0;
  const a11y = fieldA11y(field, controlId, invalid);
  const json = field.type === "json";

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={controlId}>
        {field.labelKey ? t(field.labelKey) : field.label}
      </FieldLabel>
      <FieldHelp id={a11y.descriptionId}>
        {field.descriptionKey ? t(field.descriptionKey) : field.description}
      </FieldHelp>
      <Textarea
        {...a11y.control}
        {...a11y.input}
        aria-invalid={invalid}
        className={json ? "min-h-[100px] font-mono text-xs" : "min-h-[100px]"}
        data-json-editor={json ? "" : undefined}
        disabled={field.disabled === true}
        id={controlId}
        name={fieldApi.name}
        onBlur={fieldApi.handleBlur}
        onChange={(e) =>
          fieldApi.handleChange(
            json ? jsonFormDraft(e.target.value) : e.target.value
          )
        }
        placeholder={
          field.placeholderKey ? t(field.placeholderKey) : field.placeholder
        }
        rows={field.rows ?? (json ? 6 : undefined)}
        spellCheck={json ? false : undefined}
        value={
          json
            ? jsonEditorText(fieldApi.state.value)
            : String(fieldApi.state.value ?? "")
        }
      />
      <FieldError
        errors={errorMessages.map((message) => ({ message }))}
        id={a11y.errorId}
      />
    </Field>
  );
}
