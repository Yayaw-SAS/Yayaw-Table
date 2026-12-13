"use client";

import { useCallback, useMemo } from "react";
import {
  type FieldEditorSpec,
  type FieldEditorSurface,
  type FieldKitColumn,
  resolveFieldEditor,
} from "../../../utils/field-kit";
import {
  type FieldTypeLabelFn,
  type FieldTypeLabelKey,
  fieldTypeLabel,
} from "../../../utils/field-types/labels";
import type { FieldTypeOptions } from "../../../utils/field-types/registry";
import { useFieldTranslate } from "../use-field-editor";

/** Field type labels in the table's language, overridable by the host. */
export function useFieldTypeLabel(): FieldTypeLabelFn {
  const { locale, translate } = useFieldTranslate();
  return useCallback(
    (
      key: FieldTypeLabelKey,
      params?: Record<string, number | string | undefined>
    ) => fieldTypeLabel(key, locale, translate, params),
    [locale, translate]
  );
}

/**
 * The kit spec of one typed part of a field type (an amount, a bound, a
 * day, a time), in the table's language.
 */
export function usePartSpec(
  column: FieldKitColumn,
  surface: FieldEditorSurface,
  row?: Readonly<Record<string, unknown>>,
  bounds: Pick<FieldTypeOptions, "max" | "min" | "step"> = {}
): FieldEditorSpec {
  const { locale, translate } = useFieldTranslate();
  const key = JSON.stringify([column, bounds]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the serialized column and bounds stand for them.
  return useMemo(
    () =>
      resolveFieldEditor(column, {
        surface,
        locale,
        row,
        translate,
        min: bounds.min,
        max: bounds.max,
        step: bounds.step,
      }),
    [key, surface, locale, row, translate]
  );
}

/** Props every field type editor takes. */
export interface FieldTypeEditorBaseProps {
  value: unknown;
  onValueChange: (value: unknown) => void;
  options: FieldTypeOptions;
  surface: FieldEditorSurface;
  /** The field's accessible name. */
  label: string;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** The record being edited (row options, template values). */
  row?: Readonly<Record<string, unknown>>;
  /** The form's current values (template preview, link inference). */
  values?: Readonly<Record<string, unknown>>;
  /** Sets another field of the form (currency column, inferred fields). */
  setFieldValue?: (name: string, value: unknown) => void;
}
