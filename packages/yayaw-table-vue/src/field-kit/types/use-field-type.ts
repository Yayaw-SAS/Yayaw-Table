import {
  type ComputedRef,
  computed,
  type InjectionKey,
  inject,
  type MaybeRefOrGetter,
  provide,
  toValue,
} from "vue";
import { tableContextKey } from "../../context";
import {
  type FieldEditorSpec,
  type FieldEditorSurface,
  type FieldKitColumn,
  resolveFieldEditor,
  translationLookup,
} from "../../field-kit";
import {
  type FieldTypeLabelFn,
  fieldTypeLabel,
} from "../../field-types/labels";
import type {
  FieldKitEditorId,
  FieldTypeOptions,
} from "../../field-types/registry";

/** The language of the field type editors, from the form or the table. */
export interface FieldTypeLanguage {
  locale: string;
  translations?: Readonly<Record<string, unknown>>;
}

const FIELD_TYPE_LANGUAGE: InjectionKey<ComputedRef<FieldTypeLanguage>> =
  Symbol("yayaw-field-type-language");

/**
 * Shares the language of a field type editor with its parts. The host's
 * translations (flat keys) win over the kit's labels; without a locale the
 * table's language applies.
 */
export function provideFieldTypeLanguage(
  input: MaybeRefOrGetter<Partial<FieldTypeLanguage>>
): ComputedRef<FieldTypeLanguage> {
  const table = inject(tableContextKey, undefined);
  const language = computed<FieldTypeLanguage>(() => {
    const { locale, translations } = toValue(input);
    return {
      locale: locale ?? table?.locale ?? "en",
      translations:
        translations ??
        (table?.translations.value as Record<string, unknown> | undefined),
    };
  });
  provide(FIELD_TYPE_LANGUAGE, language);
  return language;
}

/** The language shared by the closest field type editor (or the table's). */
export function useFieldTypeLanguage(): ComputedRef<FieldTypeLanguage> {
  const provided = inject(FIELD_TYPE_LANGUAGE, undefined);
  const table = inject(tableContextKey, undefined);
  return (
    provided ??
    computed(() => ({
      locale: table?.locale ?? "en",
      translations: table?.translations.value as
        | Record<string, unknown>
        | undefined,
    }))
  );
}

/** Field type labels in the editor's language: the React `useFieldTypeLabel`. */
export function useFieldTypeLabel(): FieldTypeLabelFn {
  const language = useFieldTypeLanguage();
  return (key, params) =>
    fieldTypeLabel(
      key,
      language.value.locale,
      translationLookup(language.value.translations),
      params
    );
}

/** The kit spec of one typed part (an amount, a bound, a day, a time). */
export function usePartSpec(
  column: MaybeRefOrGetter<FieldKitColumn>,
  input: MaybeRefOrGetter<{
    surface: FieldEditorSurface;
    row?: Readonly<Record<string, unknown>>;
    bounds?: Pick<FieldTypeOptions, "max" | "min" | "step">;
  }>
): ComputedRef<FieldEditorSpec> {
  const language = useFieldTypeLanguage();
  return computed(() => {
    const { surface, row, bounds = {} } = toValue(input);
    return resolveFieldEditor(toValue(column), {
      surface,
      locale: language.value.locale,
      row,
      translate: translationLookup(language.value.translations),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
    });
  });
}

/** Props every Vue field type editor takes (the React `FieldTypeEditorBaseProps`). */
export interface FieldTypeEditorBaseProps {
  value: unknown;
  options?: FieldTypeOptions;
  surface?: FieldEditorSurface;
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

/** The kit editor and its props, as `FieldTypeEditor.vue` takes them. */
export interface FieldTypeEditorProps extends FieldTypeEditorBaseProps {
  editor: FieldKitEditorId;
  choices?: readonly unknown[];
  multiple?: boolean;
  locale?: string;
  translations?: Readonly<Record<string, unknown>>;
}

/** Joins `aria-describedby` ids. */
export const describedByIds = (
  ...ids: (string | false | undefined)[]
): string | undefined => ids.filter(Boolean).join(" ") || undefined;
