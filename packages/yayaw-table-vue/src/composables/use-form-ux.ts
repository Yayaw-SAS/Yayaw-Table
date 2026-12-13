import { type ComputedRef, computed, type InjectionKey, inject } from "vue";
import { tableContextKey } from "../context";
import { translationLookup } from "../field-kit";
import { type FormUxLabelKey, formUxLabel } from "../form-experience";

/** Language of a form drawn outside a table (`RecordForm`). */
export const formUxLocaleKey = Symbol("yayaw-form-ux") as InjectionKey<{
  locale: ComputedRef<string>;
  translations: ComputedRef<Record<string, unknown> | undefined>;
}>;

export type FormUx = (
  key: FormUxLabelKey,
  params?: Record<string, number | string | undefined>
) => string;

/** The record form's labels (EN and FR), host translations first. */
export function useFormUx(override?: {
  locale: ComputedRef<string>;
  translations: ComputedRef<Record<string, unknown> | undefined>;
}): {
  ux: ComputedRef<FormUx>;
  locale: ComputedRef<string>;
} {
  const table = inject(tableContextKey, undefined);
  // A component that provides the language passes it here: its own provide is not visible to it.
  const own = override ?? inject(formUxLocaleKey, undefined);
  const locale = computed(() => own?.locale.value ?? table?.locale ?? "en");
  const ux = computed<FormUx>(() => {
    const translate = translationLookup(
      own?.translations.value ?? table?.translations.value
    );
    return (key, params) => formUxLabel(key, locale.value, translate, params);
  });
  return { ux, locale };
}
