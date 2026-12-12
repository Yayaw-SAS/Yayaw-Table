"use client";

import type { ComponentProps } from "react";
import { isFormattedFieldKind } from "../../utils/field-kit";
import { DateInput } from "./date-input";
import { FormattedInput } from "./formatted-input";

export type FieldEditorProps = ComponentProps<typeof FormattedInput> &
  Pick<ComponentProps<typeof DateInput>, "maxDay" | "minDay">;

/**
 * The kit's editor of a value: the shared date input for dates and dates
 * with a time, the formatted input for numbers, times and durations. Every
 * surface (form, inline, bulk, filters) renders it from the same
 * `useFieldEditor()` spec; kinds the kit does not draw yet return `null` so
 * the surface keeps its own control.
 */
export function FieldEditor({
  spec,
  minDay,
  maxDay,
  ...props
}: FieldEditorProps) {
  if (spec.kind === "date" || spec.kind === "dateTime") {
    return <DateInput maxDay={maxDay} minDay={minDay} spec={spec} {...props} />;
  }
  if (isFormattedFieldKind(spec.kind)) {
    return <FormattedInput spec={spec} {...props} />;
  }
  return null;
}
