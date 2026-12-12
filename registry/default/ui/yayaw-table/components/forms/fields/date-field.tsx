"use client";

import { useId, useMemo } from "react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useTranslations } from "../../../providers/table-provider";
import type { FieldKitColumn } from "../../../utils/field-kit";
import { dataTypeDateInput } from "../../../utils/table-contracts";
import { DateInput } from "../../field-kit/date-input";
import { useFieldEditor } from "../../field-kit/use-field-editor";
import type { DateFieldDefinition, FormFieldApi } from "../types";
import { type FieldFrameProps, FieldHelp, fieldA11y } from "./field-a11y";

interface DateFieldProps<TFieldValues extends Record<string, unknown>> {
  field: DateFieldDefinition<TFieldValues> & FieldFrameProps;
  fieldApi: FormFieldApi<Date | string | null>;
}

/**
 * A date of a record form: typed in the table's language ("15/03/2027",
 * "15/3/27") or picked in a calendar starting on the locale's first day of
 * the week, storing `YYYY-MM-DD` (empty when cleared). With `withTime`, the
 * same input takes a time too ("15/03/2027 14:30"), read in `timeZone` (the
 * viewer's without one), and stores an ISO 8601 instant.
 */
export function DateField<TFieldValues extends Record<string, unknown>>({
  field,
  fieldApi,
}: DateFieldProps<TFieldValues>) {
  const { t } = useTranslations();
  const controlId = useId();
  const hintId = `${controlId}-hint`;
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const column = useMemo<FieldKitColumn>(
    () => ({
      type: "date",
      withTime: field.withTime,
      timeZone: field.timeZone,
      dateFormat: field.dateFormat,
      dateDisplayPreset: field.dateDisplayPreset,
      valueFormat: field.valueFormat,
    }),
    [
      field.dateDisplayPreset,
      field.dateFormat,
      field.timeZone,
      field.valueFormat,
      field.withTime,
    ]
  );
  const spec = useFieldEditor(column, { surface: "form" });
  const placeholder = field.placeholderKey
    ? t(field.placeholderKey)
    : field.placeholder;
  const label = field.labelKey ? t(field.labelKey) : field.label;
  const invalid = errorMessages.length > 0;
  const a11y = fieldA11y(
    field,
    controlId,
    invalid,
    spec.hint ? hintId : undefined
  );

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={controlId} id={`${controlId}-label`}>
        {label}
      </FieldLabel>
      <FieldHelp id={a11y.descriptionId}>
        {field.descriptionKey ? t(field.descriptionKey) : field.description}
      </FieldHelp>
      <DateInput
        {...a11y.control}
        aria-invalid={invalid}
        data-date-time-field={field.withTime ? "" : undefined}
        disabled={field.disabled === true}
        id={controlId}
        maxDay={dataTypeDateInput(field.maxDate) || undefined}
        minDay={dataTypeDateInput(field.minDate) || undefined}
        name={fieldApi.name}
        onBlur={fieldApi.handleBlur}
        onInvalidText={(text) => fieldApi.handleChange(text)}
        onValueChange={(value) =>
          fieldApi.handleChange((value ?? "") as string)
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
      <FieldError
        errors={errorMessages.map((message) => ({ message }))}
        id={a11y.errorId}
      />
    </Field>
  );
}
