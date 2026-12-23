import {
  computed,
  type InjectionKey,
  onBeforeUnmount,
  provide,
  ref,
  watch,
} from "vue";
import {
  createPermission,
  createPrefill,
  type FieldCreateConfig,
  hasExactOption,
  similarOptions,
} from "../form-experience";
import type {
  FormConfig,
  FormFieldContext,
  FormFieldDefinition,
  SelectOption,
  TableRecord,
} from "../types";

/**
 * Creation from the search of a select or multi-select field
 * (`field.create`), bound to its form. Filters and bulk editing never
 * provide it.
 */
export interface FieldCreateBinding {
  create: FieldCreateConfig<FormFieldContext>;
  context: FormFieldContext;
  /** The field's label, for the stacked panel's title and back button. */
  fieldLabel: string;
  /** Opens the stacked creation form; resolves with the new option, or nothing when cancelled. */
  openForm?: (label: string) => Promise<SelectOption | undefined>;
}

/** Opens the stacked creation form of a `field.create` with `mode: "form"` (provided by the form). */
export const createPanelKey = Symbol("yayaw-create-panel") as InjectionKey<
  (
    field: FormFieldDefinition,
    label: string
  ) => Promise<SelectOption | undefined>
>;

const SIMILAR_LOOKUP_DELAY = 250;

/** Who may create, the similar items, and the create action of a field's search. */
export function useFieldCreate(options: {
  binding: () => FieldCreateBinding | undefined;
  text: () => string;
  known: () => readonly SelectOption[];
  open: () => boolean;
  /** The server is still searching: creation waits, so Enter picks a result rather than a new record. */
  searching?: () => boolean;
}) {
  const permission = computed(() => {
    const binding = options.binding();
    return binding ? createPermission(binding.create, binding.context) : "none";
  });
  const offered = computed(
    () =>
      options.text().length > 0 &&
      !options.searching?.() &&
      !hasExactOption(options.text(), options.known())
  );
  const allowed = computed(
    () => permission.value === "allowed" && offered.value
  );
  const denied = computed(() => permission.value === "denied" && offered.value);
  const looked = ref<SelectOption[]>([]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;
  watch(
    () =>
      [
        options.text(),
        options.open(),
        options.binding()?.create.findSimilar,
      ] as const,
    ([text, open, findSimilar]) => {
      clearTimeout(timer);
      request?.abort();
      const binding = options.binding();
      if (!(findSimilar && binding && open && text)) {
        looked.value = [];
        return;
      }
      const current = new AbortController();
      request = current;
      timer = setTimeout(async () => {
        try {
          const found = await findSimilar(
            text,
            binding.context,
            current.signal
          );
          if (!current.signal.aborted) {
            looked.value = found as SelectOption[];
          }
        } catch {
          if (!current.signal.aborted) {
            looked.value = [];
          }
        }
      }, SIMILAR_LOOKUP_DELAY);
    }
  );
  onBeforeUnmount(() => {
    clearTimeout(timer);
    request?.abort();
  });
  const similar = computed<SelectOption[]>(() =>
    options.binding()?.create.findSimilar
      ? looked.value
      : similarOptions(options.text(), options.known())
  );
  /** Asks the host for the new option: through the stacked form, or `create.onCreate` with the prefill. */
  const request_ = async (
    signal: AbortSignal
  ): Promise<SelectOption | undefined> => {
    const binding = options.binding();
    if (!(binding && allowed.value)) {
      return;
    }
    const text = options.text().trim();
    if (binding.create.mode === "form" && binding.openForm) {
      return await binding.openForm(text);
    }
    const created = await binding.create.onCreate?.(
      {
        label: text,
        values: createPrefill(binding.create, text, binding.context),
      },
      binding.context,
      signal
    );
    return (created as SelectOption | undefined) ?? undefined;
  };
  return { permission, allowed, denied, similar, request: request_ };
}

/**
 * The stacked creation form of `field.create` (`mode: "form"`), provided to
 * the fields of a form: the catalogue form of `create.formType`, or one
 * title field, prefilled with the typed text; the new option is selected on
 * save.
 */
export function useStackedCreate(options: {
  context: () => FormFieldContext;
  getFormConfig?: (
    formType: string,
    context: FormFieldContext
  ) => FormConfig | undefined;
  title: (label: string) => string;
}) {
  const pending = ref<{
    field: FormFieldDefinition;
    label: string;
    resolve: (option?: SelectOption) => void;
  }>();
  provide(
    createPanelKey,
    (field, label) =>
      new Promise<SelectOption | undefined>((resolve) => {
        pending.value?.resolve();
        pending.value = { field, label, resolve };
      })
  );
  const panel = computed(() => {
    const current = pending.value;
    if (!current) {
      return;
    }
    const create = current.field.create ?? {};
    const titleField = create.titleField ?? "name";
    const itemLabel = create.itemLabel ?? current.field.label;
    const catalogue = create.formType
      ? options.getFormConfig?.(create.formType, {
          ...options.context(),
          formType: create.formType,
          mode: "create",
          values: {},
        })
      : undefined;
    return {
      field: current.field,
      config:
        catalogue ??
        ({
          id: `create-${current.field.name}`,
          fields: [
            {
              name: titleField,
              label: itemLabel,
              type: "text",
              required: true,
            },
          ],
        } as FormConfig),
      values: createPrefill(create, current.label, options.context()),
      title: options.title(itemLabel),
    };
  });
  const save = async (record: TableRecord) => {
    const current = pending.value;
    const create = current?.field.create;
    if (!(current && create?.onCreate)) {
      return { success: false, error: "" };
    }
    const option = await create.onCreate(
      { label: current.label, values: record },
      options.context(),
      new AbortController().signal
    );
    return { success: true, data: option };
  };
  const done = (option?: SelectOption): void => {
    pending.value?.resolve(option);
    pending.value = undefined;
  };
  return { panel, save, done };
}
