"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "../../providers/table-provider";
import {
  type FieldEditorSpec,
  type FieldKitColumn,
  type FieldLabelKey,
  type FieldTranslate,
  fieldLabel,
  type ResolveFieldEditorInput,
  resolveFieldEditor,
} from "../../utils/field-kit";
import { translateWithFallback } from "../filters/i18n-utils";

/** The host's translations as a kit lookup: a missing key falls back. */
export function useFieldTranslate(): {
  locale: string;
  translate: FieldTranslate;
} {
  const { locale, t } = useTranslations();
  const translate = useCallback<FieldTranslate>(
    (key, fallback) => translateWithFallback(t, key, fallback),
    [t]
  );
  return { locale: locale ?? "en", translate };
}

/** A kit label in the table's language (`form.required`, `fields.pickDate`…). */
export function useFieldLabel(): (
  key: FieldLabelKey,
  params?: Record<string, number | string | undefined>
) => string {
  const { locale, translate } = useFieldTranslate();
  return useCallback(
    (key, params) => fieldLabel(key, locale, translate, params),
    [locale, translate]
  );
}

/**
 * The editor of a column on a surface (form, inline, bulk, filter), in the
 * table's language: what `FieldEditor`, `FormattedInput` and `DateInput` read.
 */
export function useFieldEditor(
  column: FieldKitColumn | undefined,
  input: Omit<ResolveFieldEditorInput, "locale" | "translate">
): FieldEditorSpec {
  const { locale, translate } = useFieldTranslate();
  const { surface, row, defaults, min, max, step } = input;
  return useMemo(
    () =>
      resolveFieldEditor(column, {
        surface,
        locale,
        row,
        defaults,
        translate,
        min,
        max,
        step,
      }),
    [column, defaults, locale, max, min, row, step, surface, translate]
  );
}
