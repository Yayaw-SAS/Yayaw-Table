/**
 * The body of a record form, shared by `CatalogueForm` and `RecordForm` and
 * drawn by `FormSections.vue`: sections (titles, descriptions, folding, tabs
 * or anchors), steps, markers, rule hints, changed fields with Revert, and
 * the focus of a field in error. A form option handled here works in every
 * form; neither form draws its fields on its own.
 */

import {
  type ComputedRef,
  computed,
  nextTick,
  type Ref,
  ref,
  useId,
} from "vue";
import {
  applyComputedValues,
  type FormSectionShape,
  fieldCellSelector,
  fieldValueChanged,
  firstErrorField,
  layoutFormSections,
  prepareExperienceFields,
  requiredMarkers,
  resolveFormSteps,
  resolveSectionNav,
  ruleHints,
  sectionStartsOpen,
} from "../form-experience";
import {
  cloneFormValue,
  fieldIsRequired,
  formConditions,
} from "../form-runtime";
import type {
  FormConfig,
  FormFieldContext,
  FormFieldDefinition,
  TableRecord,
} from "../types";
import type { useFormSession } from "./use-form-session";
import type { FormUx } from "./use-form-ux";

export interface FormSectionsOptions {
  config: () => FormConfig;
  /** Sections used in place of the form's own (record details' layout). */
  sections?: () => FormConfig["sections"];
  values: Ref<TableRecord>;
  initial: Ref<TableRecord>;
  errors: Ref<Record<string, string>>;
  touched: Ref<Record<string, boolean>>;
  submitted: Ref<boolean>;
  prefilled: Ref<Record<string, string>>;
  /** The form's context, with its rules. */
  context: () => FormFieldContext;
  locale: () => string;
  ux: ComputedRef<FormUx>;
  editing: () => boolean;
  /** The form's session, read once it exists (its steps come from here). */
  session: () => ReturnType<typeof useFormSession>;
  setFieldValue: (name: string, value: unknown) => void;
}

export type FormSectionsLayout = ReturnType<typeof useFormSections>;

export function useFormSections(options: FormSectionsOptions) {
  const formId = useId();
  const root = ref<HTMLElement>();
  const shownFields = computed(
    () =>
      prepareExperienceFields(
        options.config().fields,
        options.values.value,
        options.locale()
      ) as FormFieldDefinition[]
  );
  const fieldFor = (name: string): FormFieldDefinition =>
    (shownFields.value.find((field) => field.name === name) ??
      options
        .config()
        .fields.find((field) => field.name === name)) as FormFieldDefinition;
  const shapes = computed(() =>
    layoutFormSections(
      shownFields.value.map((field) => ({
        name: field.name,
        section: field.section,
        followUpOf: (field as { followUpOf?: string }).followUpOf,
      })),
      options.sections ? options.sections() : options.config().sections,
      options.ux.value("formUx.other")
    )
  );
  const steps = computed(() =>
    resolveFormSteps(
      options.config().steps,
      options.config().fields.map((field) => field.name),
      shapes.value
    )
  );
  const sections = computed(() => {
    const step =
      steps.value[
        Math.min(options.session().step.value, steps.value.length - 1)
      ];
    const allowed = step
      ? new Set(
          step.fields.flatMap((name) => {
            const followUp = shownFields.value.find(
              (field) => (field as { followUpOf?: string }).followUpOf === name
            );
            return followUp ? [name, followUp.name] : [name];
          })
        )
      : undefined;
    return shapes.value
      .map((section) => ({
        ...section,
        domId: `${formId}-section-${section.id}`,
        fields: allowed
          ? section.fields.filter((name) => allowed.has(name))
          : section.fields,
      }))
      .filter((section) => section.fields.length > 0);
  });
  const experience = computed(() => options.session().experience.value);
  /** Anchors from three sections, or tabs on request. */
  const navMode = computed(() =>
    resolveSectionNav(experience.value.sectionNav, sections.value.length)
  );
  const activeSection = ref<string>();
  const openSections = ref<Record<string, boolean>>({});
  const visibleErrors = computed(() =>
    options.submitted.value ? options.errors.value : {}
  );
  const required = computed(
    () =>
      new Set(
        shownFields.value
          .filter((field) => fieldIsRequired(field, options.context()))
          .map((field) => field.name)
      )
  );
  const markers = computed(() =>
    requiredMarkers(
      shownFields.value.map((field) => field.name),
      required.value,
      experience.value.requiredMarker
    )
  );
  const hints = computed(() => {
    const context = options.context();
    const conditions = formConditions(context) as
      | { matched?: Set<string> }
      | undefined;
    return ruleHints(
      (context.formRules?.rules ?? []) as never,
      conditions?.matched ?? new Set<string>()
    );
  });
  const computedValues = computed(() =>
    applyComputedValues(
      shownFields.value,
      options.values.value,
      options.context()
    )
  );
  const sectionOpen = (section: FormSectionShape, index: number): boolean =>
    openSections.value[section.id] ??
    sectionStartsOpen(section, {
      index,
      errors: visibleErrors.value,
      required: required.value,
    });
  const toggleSection = (section: FormSectionShape, index: number): void => {
    openSections.value = {
      ...openSections.value,
      [section.id]: !sectionOpen(section, index),
    };
  };
  const shownSection = computed(() =>
    navMode.value === "tabs"
      ? (activeSection.value ?? sections.value[0]?.id)
      : undefined
  );
  const selectSection = async (id: string): Promise<void> => {
    activeSection.value = id;
    openSections.value = { ...openSections.value, [id]: true };
    if (navMode.value === "tabs") {
      return;
    }
    await nextTick();
    const domId = sections.value.find((section) => section.id === id)?.domId;
    document.getElementById(domId ?? "")?.scrollIntoView?.({ block: "start" });
  };
  const fieldChanged = (field: FormFieldDefinition): boolean =>
    options.editing() &&
    !options.session().autoMode.value &&
    !field.readOnly &&
    !field.compute &&
    fieldValueChanged(
      options.values.value[field.name],
      options.initial.value[field.name]
    );
  const revert = (name: string): void =>
    options.setFieldValue(name, cloneFormValue(options.initial.value[name]));
  /** Focus a field (from the error summary or after a failed save), opening its section. */
  const focusField = async (name: string): Promise<void> => {
    const section = sections.value.find((candidate) =>
      candidate.fields.includes(name)
    );
    if (section) {
      openSections.value = { ...openSections.value, [section.id]: true };
      activeSection.value = section.id;
    }
    await nextTick();
    const cell = root.value?.querySelector<HTMLElement>(
      fieldCellSelector(name)
    );
    cell?.scrollIntoView?.({ block: "center" });
    cell
      ?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, select, [role="combobox"], button'
      )
      ?.focus();
  };
  /** The first field in error, in reading order. */
  const firstError = (): string | undefined =>
    firstErrorField(
      options.errors.value,
      shownFields.value.map((field) => field.name)
    );
  return {
    activeSection,
    computedValues,
    context: options.context,
    errors: options.errors,
    experience,
    fieldChanged,
    fieldFor,
    firstError,
    focusField,
    formId,
    hints,
    markers,
    navMode,
    prefilled: options.prefilled,
    revert,
    root,
    sectionOpen,
    sections,
    selectSection,
    setFieldValue: options.setFieldValue,
    shownFields,
    shownSection,
    steps,
    toggleSection,
    touched: options.touched,
    ux: options.ux,
    values: options.values,
    visibleErrors,
  };
}
