"use client";

import type { ReactNode } from "react";
import { FieldDescription } from "@/src/components/ui/field";
import type { AnyFieldDefinition } from "../types";

/** Ids the form frame adds to a field (rule hints, follow-up notes). */
export interface FieldFrameProps {
  /** Ids of hints shown by the form around the field. */
  fxDescribedBy?: string;
}

/**
 * Accessibility of a record form field: its help sits before the control and
 * is linked with `aria-describedby`, as are the error and the form's hints;
 * required, autofill and keyboard come from the field.
 */
export function fieldA11y(
  field: AnyFieldDefinition & FieldFrameProps,
  controlId: string,
  invalid: boolean,
  extra?: string
) {
  const descriptionId = field.description ? `${controlId}-help` : undefined;
  const errorId = invalid ? `${controlId}-error` : undefined;
  const describedBy =
    [descriptionId, extra, field.fxDescribedBy, errorId]
      .filter(Boolean)
      .join(" ") || undefined;
  return {
    descriptionId,
    errorId,
    control: {
      "aria-describedby": describedBy,
      "aria-required": field.required || undefined,
    },
    /** Autofill and keyboard, for plain text inputs. */
    input: {
      autoComplete: field.autocomplete,
      inputMode: field.inputMode,
    },
  };
}

/** The field's help, before its control. */
export function FieldHelp({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  if (!(id && children)) {
    return null;
  }
  return <FieldDescription id={id}>{children}</FieldDescription>;
}
