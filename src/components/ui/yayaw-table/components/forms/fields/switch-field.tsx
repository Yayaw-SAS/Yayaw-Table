"use client";

import { useId } from "react";

import { Field, FieldError, FieldLabel } from "@/src/components/ui/field";
import { Switch } from "@/src/components/ui/switch";
import { useTranslations } from "../../../providers/table-provider";
import { fieldLabel as kitLabel, translationLookup } from "../../../utils/field-kit";
import type { CheckboxFieldDefinition, FormFieldApi } from "../types";

interface SwitchFieldProps {
  field: CheckboxFieldDefinition;
  fieldApi: FormFieldApi<boolean>;
}

export function SwitchField({ field, fieldApi }: SwitchFieldProps) {
  const { locale, t, translations } = useTranslations();
  const controlId = useId();
  const isChecked = Boolean(fieldApi.state.value);
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const fieldLabel = field.labelKey ? t(field.labelKey) : field.label;
  // A host translation of `value.enabled` / `value.disabled` wins; else the
  // kit's own On / Off in the table's language.
  const hostLabel = (key: string) => {
    const text = t(key);
    return text && text !== key ? text : undefined;
  };
  const translate = translationLookup(translations);
  const enabledStateLabel =
    hostLabel("value.enabled") ?? kitLabel("fields.on", locale, translate);
  const disabledStateLabel =
    hostLabel("value.disabled") ?? kitLabel("fields.off", locale, translate);
  const switchStateLabel = isChecked ? enabledStateLabel : disabledStateLabel;

  return (
    <Field data-invalid={!fieldApi.state.meta.isValid}>
      <div className="flex flex-row items-center justify-between gap-3 rounded-lg border p-3 shadow-sm">
        <div className="min-w-0 space-y-0.5">
          <FieldLabel htmlFor={controlId}>{fieldLabel}</FieldLabel>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-muted-foreground text-xs">
            {switchStateLabel}
          </span>
          <Switch
            aria-label={fieldLabel}
            id={controlId}
            disabled={field.disabled === true}
            onBlur={fieldApi.handleBlur}
            checked={isChecked}
            onCheckedChange={(val) => fieldApi.handleChange(Boolean(val))}
          />
        </div>
      </div>
      <FieldError errors={errorMessages.map((message) => ({ message }))} />
    </Field>
  );
}
