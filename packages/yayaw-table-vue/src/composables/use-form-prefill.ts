import { onBeforeUnmount, type Ref, ref, watch } from "vue";
import { applyPrefill } from "../form-experience";
import type { FormConfig, FormFieldContext, TableRecord } from "../types";

/**
 * A choice can prefill other fields (`field.afterChange`), never over what the
 * person typed. Shared by `CatalogueForm` and `RecordForm`; `markEdited` is
 * called for each value the person changes.
 */
export function useFormPrefill(options: {
  config: () => FormConfig;
  values: Ref<TableRecord>;
  touched: Ref<Record<string, boolean>>;
  context: () => FormFieldContext;
  paused?: () => boolean;
}) {
  const prefilled = ref<Record<string, string>>({});
  const edited = new Set<string>();
  let request: AbortController | undefined;
  const sources = () =>
    options.config().fields.filter((field) => field.afterChange);
  const read = () => sources().map((field) => options.values.value[field.name]);
  // The values a form starts from are not a choice: they prefill nothing.
  let start: string | undefined;
  watch(read, async (next, previous) => {
    const started = JSON.stringify(next) === start;
    start = undefined;
    if (started) {
      return;
    }
    const field = sources().find(
      (_field, index) =>
        JSON.stringify(next[index]) !== JSON.stringify(previous[index])
    );
    if (options.paused?.() || !field?.afterChange) {
      return;
    }
    request?.abort();
    const current = new AbortController();
    request = current;
    const typed = new Set(
      [
        ...edited,
        ...Object.keys(options.touched.value).filter(
          (name) => options.touched.value[name]
        ),
      ].filter((name) => name !== field.name)
    );
    try {
      const patch = await field.afterChange(
        options.values.value[field.name],
        options.context(),
        current.signal
      );
      if (current.signal.aborted || !patch) {
        return;
      }
      const result = applyPrefill(options.values.value, patch, {
        touched: typed,
        overwrite: field.afterChangeOverwrite,
      });
      options.values.value = result.values as TableRecord;
      prefilled.value = {
        ...prefilled.value,
        ...Object.fromEntries(result.filled.map((name) => [name, field.label])),
      };
    } catch {
      // A failed prefill leaves the fields as they are.
    }
  });
  onBeforeUnmount(() => request?.abort());
  return {
    prefilled,
    markEdited: (name: string): void => {
      edited.add(name);
    },
    /** The form starts again from other values. */
    reset: (): void => {
      start = JSON.stringify(read());
      request?.abort();
      edited.clear();
      prefilled.value = {};
    },
  };
}
