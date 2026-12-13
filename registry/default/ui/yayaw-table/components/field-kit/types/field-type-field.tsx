"use client";

import { useId } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { useTranslations } from "../../../providers/table-provider";
import {
  type FieldKitEditorId,
  fieldKitEditor,
} from "../../../utils/field-types/registry";
import type {
  AnyFieldDefinition,
  FormConfigContext,
  FormFieldApi,
} from "../../forms/types";
import type { RichChoice } from "./choice-editors";
import { FieldTypeEditor } from "./field-type-editor";

/** The kit editor a form field uses, or undefined for the form's own fields. */
export const formFieldKitEditor = (
  field: AnyFieldDefinition
): FieldKitEditorId | undefined =>
  fieldKitEditor({
    type: field.type,
    typeOptions: field.typeOptions,
    options: Array.isArray(field.options) ? field.options : undefined,
  });

/**
 * A field type in a record form, a bulk editor or the Form view: its
 * label, help and error tied to the editor (aria-describedby,
 * aria-invalid, aria-required), the value kept by the form.
 */
export function FieldTypeField({
  field,
  fieldApi,
  context,
  editor,
}: {
  field: AnyFieldDefinition;
  fieldApi: FormFieldApi<unknown>;
  context?: FormConfigContext;
  editor: FieldKitEditorId;
}) {
  const { t } = useTranslations();
  const controlId = useId();
  const helpId = `${controlId}-help`;
  const errorId = `${controlId}-error`;
  const errors = fieldApi.state.meta.errors.map((message) => ({ message }));
  const invalid = errors.length > 0;
  const label = field.labelKey ? t(field.labelKey) : field.label;
  const description = field.descriptionKey
    ? t(field.descriptionKey)
    : field.description;
  const describedBy =
    [description ? helpId : undefined, invalid ? errorId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;
  const disabled = field.disabled === true;
  return (
    <Field
      data-field-type-field={editor}
      data-invalid={invalid}
      onBlur={fieldApi.handleBlur}
    >
      <FieldLabel htmlFor={controlId}>
        {label}
        {field.required ? <span aria-hidden="true"> *</span> : null}
      </FieldLabel>
      {description ? (
        <FieldDescription id={helpId}>{description}</FieldDescription>
      ) : null}
      <FieldTypeEditor
        choices={
          Array.isArray(field.options) ? (field.options as RichChoice[]) : []
        }
        describedBy={describedBy}
        disabled={disabled}
        editor={editor}
        id={controlId}
        invalid={invalid}
        label={label}
        multiple={field.type === "multiSelect"}
        onValueChange={fieldApi.handleChange}
        options={field.typeOptions ?? {}}
        required={field.required}
        row={context?.row}
        setFieldValue={context?.setFieldValue}
        surface={context?.bulkEdit ? "bulk" : "form"}
        value={fieldApi.state.value}
        values={context?.values}
      />
      <div id={errorId}>
        <FieldError errors={errors} />
      </div>
    </Field>
  );
}
