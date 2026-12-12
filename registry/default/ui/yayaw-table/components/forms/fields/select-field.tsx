/**
 * Select field component for forms (TanStack Form + Field)
 */
"use client";

import { useId } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslations } from "../../../providers/table-provider";
import { formLabel } from "../../../utils/form-view";
import {
  LONG_OPTION_LIST,
  optionControlKey,
  optionControlValue,
} from "../../../utils/table-contracts";
import { OptionIcon } from "../../option-icon";
import type { FormFieldApi, SelectFieldDefinition } from "../types";
import { type FieldFrameProps, FieldHelp, fieldA11y } from "./field-a11y";
import { FormSelectContent } from "./form-select-content";
import { OptionCombobox } from "./option-combobox";

interface SelectFieldProps<TFieldValues extends Record<string, unknown>> {
  field: SelectFieldDefinition<TFieldValues> & FieldFrameProps;
  fieldApi: FormFieldApi<string | number | boolean | null>;
}

export function SelectField<TFieldValues extends Record<string, unknown>>({
  field,
  fieldApi,
}: SelectFieldProps<TFieldValues>) {
  const { locale, t } = useTranslations();
  const controlId = useId();
  const errors = fieldApi.state.meta.errors;
  const errorMessages = Array.isArray(errors)
    ? errors.map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  const value = fieldApi.state.value;
  const options = Array.isArray(field.options) ? [...field.options] : [];
  if (
    value != null &&
    value !== "" &&
    !options.some((option) => Object.is(option.value, value))
  ) {
    options.push({ label: String(value), value });
  }
  const selectValue =
    value == null ||
    (value === "" && !options.some((option) => option.value === ""))
      ? null
      : optionControlKey(value);

  const selected = options.find((option) => Object.is(option.value, value));
  const label = field.labelKey ? t(field.labelKey) : field.label;
  const invalid = errorMessages.length > 0;
  const a11y = fieldA11y(field, controlId, invalid);
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      <FieldHelp id={a11y.descriptionId}>
        {field.descriptionKey ? t(field.descriptionKey) : field.description}
      </FieldHelp>
      {/* A long list is searched rather than drawn whole. */}
      {field.searchOptions ||
      field.searchable ||
      options.length > LONG_OPTION_LIST ? (
        <OptionCombobox
          describedBy={a11y.control["aria-describedby"]}
          disabled={field.disabled === true}
          id={controlId}
          invalid={invalid}
          label={label}
          multiple={false}
          onBlur={fieldApi.handleBlur}
          onChange={(next) =>
            fieldApi.handleChange(next as string | number | boolean | null)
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
      ) : (
        <Select
          disabled={field.disabled === true}
          items={options.map((option) => ({
            label: option.label,
            value: optionControlKey(option.value),
          }))}
          onValueChange={(val) =>
            fieldApi.handleChange(
              val == null
                ? null
                : (optionControlValue(val) as string | number | boolean)
            )
          }
          value={selectValue}
        >
          <SelectTrigger
            {...a11y.control}
            aria-invalid={invalid || undefined}
            aria-label={field.labelKey ? t(field.labelKey) : field.label}
            id={controlId}
            onBlur={fieldApi.handleBlur}
          >
            <OptionIcon option={selected} />
            <SelectValue
              placeholder={
                (field.placeholderKey
                  ? t(field.placeholderKey)
                  : field.placeholder) ?? formLabel("choose", locale ?? "en")
              }
            />
          </SelectTrigger>
          <FormSelectContent>
            {options.map((option, index) => (
              <SelectItem
                disabled={option.disabled}
                key={optionControlKey(option.value)}
                value={optionControlKey(option.value)}
              >
                <OptionIcon option={option} />
                {field.optionKeys?.[index]
                  ? t(field.optionKeys[index])
                  : option.label}
              </SelectItem>
            ))}
          </FormSelectContent>
        </Select>
      )}
      <FieldError
        errors={errorMessages.map((message) => ({ message }))}
        id={a11y.errorId}
      />
    </Field>
  );
}
