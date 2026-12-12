import {
  type ComputedRef,
  computed,
  type MaybeRefOrGetter,
  toValue,
} from "vue";
import {
  type FieldEditorSpec,
  type FieldKitColumn,
  type FieldLabelKey,
  fieldLabel,
  type ResolveFieldEditorInput,
  resolveFieldEditor,
  translationLookup,
} from "../field-kit";

/** The surface, row and bounds of an editor, with the table's language. */
export interface UseFieldEditorInput
  extends Omit<ResolveFieldEditorInput, "translate"> {
  /** The table's translations (flat keys): they win over the kit's labels. */
  translations?: Readonly<Record<string, unknown>>;
}

/**
 * The editor of a column on a surface (form, inline, bulk, filter), in the
 * table's language: what `FormattedInput` and `DateInput` read. The same
 * contract as the React `useFieldEditor`.
 */
export function useFieldEditor(
  column: MaybeRefOrGetter<FieldKitColumn | undefined>,
  input: MaybeRefOrGetter<UseFieldEditorInput>
): ComputedRef<FieldEditorSpec> {
  return computed(() => {
    const { translations, ...rest } = toValue(input);
    return resolveFieldEditor(toValue(column), {
      ...rest,
      translate: translationLookup(translations),
    });
  });
}

/** A kit label (`fields.pickDate`, `form.required`…) in a language. */
export function useFieldLabel(
  locale: MaybeRefOrGetter<string | undefined>,
  translations?: MaybeRefOrGetter<Readonly<Record<string, unknown>> | undefined>
): (
  key: FieldLabelKey,
  params?: Record<string, number | string | undefined>
) => string {
  return (key, params) =>
    fieldLabel(
      key,
      toValue(locale),
      translationLookup(toValue(translations)),
      params
    );
}
