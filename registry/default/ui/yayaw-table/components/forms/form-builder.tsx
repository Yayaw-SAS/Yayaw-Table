/**
 * Form builder component (TanStack Form + Field)
 * Renders a form based on field definitions using form.Field for each field.
 */
"use client";

import { useStore } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "../../providers/table-provider";
import { useTagCatalog } from "../../providers/tag-catalog-provider";
import {
  applyComputedValues,
  applyPrefill,
  collectionInlineTable,
  deriveFormSections,
  type FormExperienceOptions,
  type FormSectionShape,
  fieldCellSelector,
  fieldErrorVisible,
  fieldGridSpan,
  fieldIsReadOnly,
  firstErrorField,
  formDensityGap,
  prepareExperienceFields,
  type ResolvedFormStep,
  requiredMarkers,
  resolveChoiceControl,
  resolveFormSteps,
  resolveSectionNav,
  ruleHints,
  sectionErrorCount,
  sectionStartsOpen,
} from "../../utils/form-experience";
import { resolveFormBlocks } from "../../utils/form-layout";
import {
  FieldTypeField,
  formFieldKitEditor,
} from "../field-kit/types/field-type-field";
import { TagField } from "../tags/tag-field";
import { RuntimeField } from "./field-runtime";
import {
  CheckboxField,
  CollectionField,
  DateField,
  DynamicValueField,
  LocationField,
  MultiSelectField,
  NumberField,
  RadioField,
  SelectField,
  SelectWithAddNewField,
  SwitchField,
  TablePickerField,
  TextareaField,
  TextField,
  UrlField,
  ValueTypeField,
} from "./fields";
import { createCollectionFieldValidators } from "./fields/collection-field-utils";
import {
  CreatePanelContext,
  type CreatePanelRenderer,
  FieldCreateContext,
} from "./fields/field-create";
import { FormBlocks } from "./form-blocks";
import {
  ChoiceCardsField,
  DateShortcuts,
  FormErrorSummary,
  FormFieldFrame,
  FormSectionNav,
  FormSectionView,
  InlineCollectionField,
  LinkedRecordsField,
  ReadOnlyFieldView,
  SegmentedField,
  useFormUx,
} from "./form-experience-view";
import {
  fieldIsRequired,
  formConditions,
  formValuesEqual,
} from "./form-runtime";
import type { FormBuilderFormInstance } from "./hooks/use-form-builder";
import type {
  AnyFieldDefinition,
  CollectionFieldDefinition,
  DynamicValueFieldDefinition,
  FieldValues,
  FormBlock,
  FormBlockContext,
  FormConfigContext,
  FormFieldApi,
  FormSectionDefinition,
  FormSelectOption,
  Path,
  RadioFieldDefinition,
  TablePickerFieldDefinition,
} from "./types";

const DEFAULT_FORM_SECTION_ID = "__default";
const UNGROUPED_FORM_SECTION_ID = "__ungrouped";

interface FormBuilderProps<TFieldValues extends FieldValues> {
  actions?: ReactNode;
  blocks?: FormBlock[];
  context?: FormConfigContext;
  asFieldset?: boolean;
  className?: string;
  disabled?: boolean;
  fields: AnyFieldDefinition<TFieldValues>[];
  form: FormBuilderFormInstance<TFieldValues>;
  isSubmitting?: boolean;
  sections?: FormSectionDefinition<TFieldValues>[];
  submitText?: null | string;
  showFormErrors?: boolean;
  /** The form's experience options (sections, markers, errors, steps…). */
  experience?: FormExperienceOptions;
  /** Current step of a wizard (`experience.steps`), controlled by the caller. */
  step?: number;
  /** The resolved steps, reported to the caller that draws the footer. */
  onStepsChange?: (steps: ResolvedFormStep[]) => void;
  /** Show changed fields with Revert (edit forms). */
  markChanges?: boolean;
}

export interface ResolvedFormBuilderSection<
  TFieldValues extends FieldValues = FieldValues,
> {
  description?: string;
  descriptionKey?: string;
  columns?: 1 | 2 | 3;
  fields: AnyFieldDefinition<TFieldValues>[];
  id: string;
  isDefault?: boolean;
  isUngrouped?: boolean;
  title?: string;
  titleKey?: string;
}

interface WindowWithDynamicUpdates extends Window {
  __dynamicFieldUpdates?: Map<string, { name: string; value: unknown }>;
}

export function resolveFormBuilderSections<
  TFieldValues extends FieldValues = FieldValues,
>(input: {
  fields: AnyFieldDefinition<TFieldValues>[];
  sections?: FormSectionDefinition<TFieldValues>[];
}): ResolvedFormBuilderSection<TFieldValues>[] {
  if (!input.sections?.length) {
    return [
      {
        fields: input.fields,
        id: DEFAULT_FORM_SECTION_ID,
        isDefault: true,
      },
    ];
  }

  const fieldsByName = new Map(
    input.fields.map((field) => [String(field.name), field] as const)
  );
  const groupedFieldNames = new Set<string>();
  const resolvedSections: ResolvedFormBuilderSection<TFieldValues>[] = [];

  for (const section of input.sections) {
    const sectionFields = section.fields
      .map((fieldName) => fieldsByName.get(String(fieldName)))
      .filter((field): field is AnyFieldDefinition<TFieldValues> =>
        Boolean(field)
      );
    if (sectionFields.length === 0) {
      continue;
    }

    for (const field of sectionFields) {
      groupedFieldNames.add(String(field.name));
    }

    resolvedSections.push({
      columns: section.columns,
      description: section.description,
      descriptionKey: section.descriptionKey,
      fields: sectionFields,
      id: section.id,
      title: section.title,
      titleKey: section.titleKey,
    });
  }

  const ungroupedFields = input.fields.filter(
    (field) => !groupedFieldNames.has(String(field.name))
  );
  if (ungroupedFields.length > 0) {
    resolvedSections.push({
      fields: ungroupedFields,
      id: UNGROUPED_FORM_SECTION_ID,
      isUngrouped: true,
    });
  }

  if (resolvedSections.length === 0) {
    return [
      {
        fields: input.fields,
        id: DEFAULT_FORM_SECTION_ID,
        isDefault: true,
      },
    ];
  }

  return resolvedSections;
}

/** Whether a field's errors show yet (`validateOn`, touched, submitted). */
interface ErrorVisibility {
  validateOn?: FormExperienceOptions["validateOn"];
  submitted: boolean;
}

function normalizeFieldApi<T>(
  field: {
    state: { value: T; meta: { errors: unknown[]; isValid: boolean } };
    handleChange: (value: T) => void;
    handleBlur: () => void;
    name: string;
  },
  visibility: ErrorVisibility = { submitted: true }
): FormFieldApi<T> {
  const meta = field.state.meta as {
    errors: unknown[];
    isBlurred?: boolean;
    isTouched?: boolean;
    isDirty?: boolean;
  };
  const visible = fieldErrorVisible({
    validateOn: visibility.validateOn,
    touched: meta.isBlurred ?? meta.isTouched,
    dirty: meta.isDirty,
    submitted: visibility.submitted,
  });
  const errors = visible ? field.state.meta.errors : [];
  const errorStrings = Array.isArray(errors)
    ? errors
        .filter((e) => e !== undefined && e !== null && e !== "")
        .map((e) => (typeof e === "string" ? e : String(e)))
    : [];
  return {
    handleBlur: field.handleBlur,
    handleChange: field.handleChange,
    name: field.name,
    state: {
      meta: { errors: errorStrings, isValid: errorStrings.length === 0 },
      value: field.state.value,
    },
  };
}

function FormBuilderField<TFieldValues extends FieldValues>(props: {
  context?: FormConfigContext;
  field: AnyFieldDefinition<TFieldValues>;
  form: FormBuilderFormInstance<TFieldValues>;
  visibility: ErrorVisibility;
  openCreateForm?: (
    field: AnyFieldDefinition,
    label: string
  ) => Promise<FormSelectOption | undefined>;
}) {
  const { field, context, openCreateForm } = props;
  const binding = useMemo(
    () =>
      field.create && context
        ? {
            create: field.create,
            context,
            fieldLabel: field.label,
            openForm: openCreateForm
              ? (label: string) =>
                  openCreateForm(field as AnyFieldDefinition, label)
              : undefined,
          }
        : undefined,
    [field, context, openCreateForm]
  );
  if (!binding) {
    return <FormBuilderFieldControl {...props} />;
  }
  return (
    <FieldCreateContext value={binding}>
      <FormBuilderFieldControl {...props} />
    </FieldCreateContext>
  );
}

/** Segmented, pills, cards or radio buttons for a short list of options. */
function renderChoiceControl(
  control: "segmented" | "pills" | "cards" | "radio",
  field: AnyFieldDefinition<FieldValues>,
  api: FormFieldApi<unknown>
) {
  if (control === "segmented" || control === "pills") {
    return <SegmentedField control={control} field={field} fieldApi={api} />;
  }
  if (control === "cards") {
    return <ChoiceCardsField field={field} fieldApi={api} />;
  }
  return (
    <RadioField
      field={{ ...field, type: "radio" } as RadioFieldDefinition<FieldValues>}
      fieldApi={api as FormFieldApi<string | number | boolean | null>}
    />
  );
}

/** Tag catalog fields and field types (money, ranges, files…, rich choices): the kit's editors. */
function specialFieldControl<TFieldValues extends FieldValues>({
  context,
  field,
  form,
  tagCatalog,
  tagColumn,
  visibility,
}: {
  context?: FormConfigContext;
  field: AnyFieldDefinition<TFieldValues>;
  form: FormBuilderFormInstance<TFieldValues>;
  tagCatalog: ReturnType<typeof useTagCatalog>;
  tagColumn: ReturnType<
    NonNullable<ReturnType<typeof useTagCatalog>>["columnForField"]
  >;
  visibility: ErrorVisibility;
}) {
  if (tagCatalog && tagColumn && !field.searchOptions) {
    return (
      <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
        {(f) => (
          <TagField
            catalog={tagCatalog}
            column={tagColumn}
            field={field}
            fieldApi={
              normalizeFieldApi(
                f,
                visibility
              ) as unknown as FormFieldApi<unknown>
            }
          />
        )}
      </form.Field>
    );
  }
  // Field types (money, ranges, files…) and rich choices: the kit's editor.
  const kitEditor = formFieldKitEditor(field as AnyFieldDefinition);
  if (kitEditor && !(tagCatalog && tagColumn)) {
    return (
      <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
        {(f) => (
          <FieldTypeField
            context={context}
            editor={kitEditor}
            field={field as AnyFieldDefinition}
            fieldApi={
              normalizeFieldApi(
                f,
                visibility
              ) as unknown as FormFieldApi<unknown>
            }
          />
        )}
      </form.Field>
    );
  }
  return null;
}

function FormBuilderFieldControl<TFieldValues extends FieldValues>({
  context,
  field,
  form,
  visibility,
}: {
  context?: FormConfigContext;
  field: AnyFieldDefinition<TFieldValues>;
  form: FormBuilderFormInstance<TFieldValues>;
  visibility: ErrorVisibility;
}) {
  // A field of a tags column picks from the host's catalog.
  const tagCatalog = useTagCatalog();
  const tagColumn =
    field.type === "multiSelect" || field.type === "select"
      ? tagCatalog?.columnForField(String(field.name))
      : undefined;
  const special = specialFieldControl({
    context,
    field,
    form,
    tagCatalog,
    tagColumn,
    visibility,
  });
  if (special) {
    return special;
  }
  switch (field.type) {
    case "checkbox":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => {
            const normalizedFieldApi = normalizeFieldApi(
              f,
              visibility
            ) as unknown as FormFieldApi<boolean>;
            if (field.variant === "checkbox") {
              return (
                <CheckboxField field={field} fieldApi={normalizedFieldApi} />
              );
            }
            return (
              <SwitchField
                field={{ ...field, variant: "switch" }}
                fieldApi={normalizedFieldApi}
              />
            );
          }}
        </form.Field>
      );
    case "collection": {
      const collectionValidators = createCollectionFieldValidators(field);
      if (collectionInlineTable(field as CollectionFieldDefinition)) {
        return (
          <form.Field
            key={field.name}
            name={field.name as Path<TFieldValues>}
            validators={collectionValidators as never}
          >
            {(f) => (
              <InlineCollectionField
                field={field as CollectionFieldDefinition}
                fieldApi={
                  normalizeFieldApi(
                    f,
                    visibility
                  ) as unknown as FormFieldApi<unknown>
                }
              />
            )}
          </form.Field>
        );
      }

      return (
        <form.Field
          key={field.name}
          name={field.name as Path<TFieldValues>}
          validators={collectionValidators as never}
        >
          {(f) => (
            <CollectionField
              context={context}
              field={field as CollectionFieldDefinition<TFieldValues>}
              fieldApi={
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<unknown>
              }
            />
          )}
        </form.Field>
      );
    }
    case "custom":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) =>
            field.renderField({
              field: normalizeFieldApi(
                f,
                visibility
              ) as unknown as FormFieldApi<unknown>,
              form: {
                getFieldValue: (name) =>
                  form.getFieldValue(name as Path<TFieldValues>),
                setFieldValue: (name, value) =>
                  form.setFieldValue(
                    name as Path<TFieldValues>,
                    value as Parameters<
                      FormBuilderFormInstance<TFieldValues>["setFieldValue"]
                    >[1]
                  ),
              },
            })
          }
        </form.Field>
      );
    case "date":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <>
              <DateField
                field={field}
                fieldApi={
                  normalizeFieldApi(f, visibility) as unknown as FormFieldApi<
                    Date | string | null
                  >
                }
              />
              {field.dateShortcuts !== false && field.disabled !== true ? (
                <DateShortcuts
                  onPick={(value) => {
                    f.handleChange(value as never);
                    f.handleBlur();
                  }}
                  withTime={field.withTime}
                />
              ) : null}
            </>
          )}
        </form.Field>
      );
    case "dynamic-value": {
      if (!("dependsOn" in field)) {
        return null;
      }
      const depField = field.dependsOn.field as Path<TFieldValues>;
      return (
        <form.Subscribe
          key={field.name}
          selector={(state) => state.values[depField]}
        >
          {(depValue: unknown) => {
            const transformed = field.dependsOn.transform(depValue);
            const type = transformed;
            if (
              typeof type !== "string" ||
              !["boolean", "json", "number", "string"].includes(type)
            ) {
              return null;
            }
            return (
              <form.Field name={field.name as Path<TFieldValues>}>
                {(f) => (
                  <DynamicValueField
                    field={field}
                    fieldApi={
                      normalizeFieldApi(
                        f,
                        visibility
                      ) as unknown as FormFieldApi<unknown>
                    }
                    type={type as "boolean" | "json" | "number" | "string"}
                  />
                )}
              </form.Field>
            );
          }}
        </form.Subscribe>
      );
    }
    case "number":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <NumberField
              field={
                field as AnyFieldDefinition<TFieldValues> & { type: "number" }
              }
              fieldApi={
                normalizeFieldApi(f, visibility) as unknown as FormFieldApi<
                  number | string
                >
              }
            />
          )}
        </form.Field>
      );
    case "multiSelect":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <MultiSelectField
              field={field}
              fieldApi={
                normalizeFieldApi(f, visibility) as unknown as FormFieldApi<
                  Array<number | string>
                >
              }
            />
          )}
        </form.Field>
      );
    case "radio":
      if (
        field.control === "segmented" ||
        field.control === "pills" ||
        field.control === "cards"
      ) {
        const { control } = field;
        return (
          <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
            {(f) =>
              renderChoiceControl(
                control,
                field,
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<unknown>
              )
            }
          </form.Field>
        );
      }
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <RadioField
              field={field}
              fieldApi={
                normalizeFieldApi(f, visibility) as unknown as FormFieldApi<
                  string | number | boolean | null
                >
              }
            />
          )}
        </form.Field>
      );
    case "select": {
      const control = resolveChoiceControl({
        type: "select",
        control: field.control,
        optionCount: Array.isArray(field.options) ? field.options.length : 0,
        remote: Boolean(field.searchOptions),
        creatable: Boolean(field.create || field.createOption),
        searchable: field.searchable,
      });
      if (control !== "select" && control !== "combobox") {
        return (
          <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
            {(f) =>
              renderChoiceControl(
                control,
                field,
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<unknown>
              )
            }
          </form.Field>
        );
      }
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <SelectField
              field={{ ...field, searchable: control === "combobox" }}
              fieldApi={
                normalizeFieldApi(f, visibility) as unknown as FormFieldApi<
                  string | number | boolean | null
                >
              }
            />
          )}
        </form.Field>
      );
    }
    case "select-with-add-new":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <SelectWithAddNewField
              fieldApi={
                normalizeFieldApi(f, visibility) as unknown as FormFieldApi<
                  string | null
                >
              }
              items={
                (Array.isArray(field.options) ? field.options : []).map((o) =>
                  String(o.value)
                ) ?? []
              }
              label={field.label}
              name={field.name as string}
              optionsLoader={field.optionsLoader}
              placeholder={field.placeholder}
            />
          )}
        </form.Field>
      );
    case "switch":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <SwitchField
              field={{ ...field, type: "checkbox", variant: "switch" }}
              fieldApi={
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<boolean>
              }
            />
          )}
        </form.Field>
      );
    case "tablePicker":
      if (
        (field as TablePickerFieldDefinition<TFieldValues>).tablePicker
          .display !== "table"
      ) {
        return (
          <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
            {(f) => (
              <LinkedRecordsField
                context={
                  (context ?? {
                    formType: "form",
                    mode: "create",
                    tableId: "form",
                    tableType: "form",
                  }) as FormConfigContext<TFieldValues>
                }
                field={field as TablePickerFieldDefinition<TFieldValues>}
                fieldApi={normalizeFieldApi(f, visibility)}
              />
            )}
          </form.Field>
        );
      }
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <TablePickerField
              context={
                (context ?? {
                  formType: "form",
                  mode: "create",
                  tableId: "form",
                  tableType: "form",
                }) as FormConfigContext<TFieldValues>
              }
              field={field as TablePickerFieldDefinition<TFieldValues>}
              fieldApi={normalizeFieldApi(f, visibility)}
            />
          )}
        </form.Field>
      );
    case "text":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <TextField
              field={field}
              fieldApi={
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<string>
              }
            />
          )}
        </form.Field>
      );
    case "json":
    case "textarea":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <TextareaField
              field={
                field as AnyFieldDefinition<TFieldValues> & {
                  type: "textarea" | "json";
                }
              }
              fieldApi={
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<string>
              }
            />
          )}
        </form.Field>
      );
    case "location":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <LocationField
              field={field}
              fieldApi={normalizeFieldApi(f, visibility)}
            />
          )}
        </form.Field>
      );
    case "url":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <UrlField
              field={field}
              fieldApi={
                normalizeFieldApi(
                  f,
                  visibility
                ) as unknown as FormFieldApi<string>
              }
            />
          )}
        </form.Field>
      );
    case "value-type":
      return (
        <form.Field key={field.name} name={field.name as Path<TFieldValues>}>
          {(f) => (
            <form.Subscribe
              selector={(state) =>
                state.values[field.valueTypeField as Path<TFieldValues>]
              }
            >
              {(valueType: unknown) => (
                <ValueTypeField
                  description={field.description}
                  fieldApi={
                    normalizeFieldApi(
                      f,
                      visibility
                    ) as unknown as FormFieldApi<unknown>
                  }
                  label={field.label}
                  placeholder={field.placeholder}
                  valueType={
                    ((valueType as string) || "string") as
                      | "boolean"
                      | "json"
                      | "number"
                      | "string"
                  }
                />
              )}
            </form.Subscribe>
          )}
        </form.Field>
      );
    default:
      return null;
  }
}

/** Fields as the form shows them: presets, deduced autofill, follow-ups. */
function preparedFields<TFieldValues extends FieldValues>(
  fields: AnyFieldDefinition<TFieldValues>[],
  values: Record<string, unknown>,
  locale: string
): AnyFieldDefinition<TFieldValues>[] {
  return prepareExperienceFields(
    fields as never as (AnyFieldDefinition & { name: string })[],
    values,
    locale
  ) as never as AnyFieldDefinition<TFieldValues>[];
}

/** Sections of the visible fields, follow-ups right after their parent. */
function layoutSections(
  fields: readonly AnyFieldDefinition[],
  declared: readonly FormSectionShape[] | undefined,
  otherTitle: string
): FormSectionShape[] {
  const followUps = new Map<string, string>();
  for (const field of fields) {
    const parent = (field as { followUpOf?: string }).followUpOf;
    if (parent) {
      followUps.set(parent, String(field.name));
    }
  }
  const base = fields.filter(
    (field) => !(field as { followUpOf?: string }).followUpOf
  );
  const names = new Set(base.map((field) => String(field.name)));
  const shaped = declared?.length
    ? resolveFormBuilderSections({
        fields: base,
        sections: declared.map((section) => ({
          ...section,
          fields: section.fields.filter((name) => names.has(name)),
        })) as FormSectionDefinition[],
      }).map((section) => ({
        ...declared.find((candidate) => candidate.id === section.id),
        id: section.id,
        title: section.title,
        description: section.description,
        columns: section.columns,
        fields: section.fields.map((field) => String(field.name)),
      }))
    : deriveFormSections(
        base.map((field) => ({
          name: String(field.name),
          section: field.section,
        })),
        undefined,
        otherTitle
      );
  return shaped.map((section) => ({
    ...section,
    fields: section.fields.flatMap((name) => {
      const followUp = followUps.get(name);
      return followUp ? [name, followUp] : [name];
    }),
  }));
}

const fieldErrorsOf = (
  fieldMeta: Record<string, { errors?: unknown[] } | undefined>
): Record<string, string> => {
  const errors: Record<string, string> = {};
  for (const [name, meta] of Object.entries(fieldMeta)) {
    const messages = (meta?.errors ?? []).filter(
      (error): error is string => typeof error === "string" && error.length > 0
    );
    if (messages.length) {
      errors[name] = messages.join("; ");
    }
  }
  return errors;
};

const blankValue = (value: unknown) =>
  value === "" || value === undefined || value === null;

/** A field differs from its saved value (blank values are all the same). */
function valueChanged(value: unknown, saved: unknown): boolean {
  if (blankValue(value) && blankValue(saved)) {
    return false;
  }
  return !formValuesEqual(value ?? null, saved ?? null);
}

/** The fields of the current step, with their follow-ups. */
function stepFieldNames(
  step: { fields: string[] } | undefined,
  shown: { name: unknown; followUpOf?: string }[]
): Set<string> | undefined {
  if (!step) {
    return;
  }
  return new Set(
    step.fields.flatMap((name) => {
      const followUp = shown.find((field) => field.followUpOf === name);
      return followUp ? [name, String(followUp.name)] : [name];
    })
  );
}

/** Errors shown once the person tried to save: field errors and the form message. */
function shownFormErrors(
  submitted: boolean,
  fieldErrors: Record<string, string>,
  formErrors: unknown[]
): Record<string, string> {
  if (!submitted) {
    return {};
  }
  const message = formErrors.find((error) => typeof error === "string");
  return message
    ? { ...fieldErrors, form: String(message) }
    : { ...fieldErrors };
}

/** What custom blocks receive: the values, the state and validate/submit actions. */
function formBlockContext<TFieldValues extends FieldValues>(
  form: FormBuilderFormInstance<TFieldValues>,
  runtimeContext: FormConfigContext,
  state: {
    blocked: boolean;
    submitting: boolean;
    isValidating: boolean;
    setFieldValue: (name: string, value: unknown) => void;
    reveal: () => void;
  }
): FormBlockContext {
  return {
    ...runtimeContext,
    setFieldValue: state.setFieldValue,
    disabled: state.blocked,
    isSubmitting: state.submitting,
    isValidating: state.isValidating,
    validate: async () => {
      if (state.blocked) {
        return false;
      }
      state.reveal();
      await form.validateAllFields("submit");
      await form.validate("submit");
      return form.state.isValid;
    },
    submit: async () => {
      if (!state.blocked) {
        await form.handleSubmit();
      }
    },
  };
}

/** After a failed save: the summary lists the errors and the first faulty field takes the focus. */
function useFocusAfterFailedSave<TFieldValues extends FieldValues>(
  form: FormBuilderFormInstance<TFieldValues>,
  state: {
    submitting: boolean;
    attempts: number;
    names: string[];
    focusField: (name: string) => void;
    summaryRef: { current: HTMLDivElement | null };
  }
) {
  const lastAttempt = useRef(0);
  useEffect(() => {
    if (state.submitting || state.attempts === lastAttempt.current) {
      return;
    }
    lastAttempt.current = state.attempts;
    const first = firstErrorField(
      fieldErrorsOf(
        form.state.fieldMeta as Record<string, { errors?: unknown[] }>
      ),
      state.names
    );
    if (first) {
      state.focusField(first);
    } else if (form.state.errors.length) {
      state.summaryRef.current?.focus();
    }
  });
}

/** A choice can prefill other fields (`field.afterChange`), never over what the person typed. */
function usePrefillAfterChange<TFieldValues extends FieldValues>(
  fields: AnyFieldDefinition<TFieldValues>[],
  values: Record<string, unknown>,
  form: FormBuilderFormInstance<TFieldValues>,
  runtimeContext: FormConfigContext
): Record<string, string> {
  const [prefilled, setPrefilled] = useState<Record<string, string>>({});
  const previousValues = useRef(values);
  const prefillRequest = useRef<AbortController | null>(null);
  // A choice can prefill other fields (`field.afterChange`), never over what the person typed.
  useEffect(() => {
    const before = previousValues.current;
    previousValues.current = values;
    const changed = fields.find(
      (field) =>
        field.afterChange &&
        !formValuesEqual(before[field.name], values[field.name])
    );
    if (!changed?.afterChange) {
      return;
    }
    prefillRequest.current?.abort();
    const request = new AbortController();
    prefillRequest.current = request;
    const touched = new Set(
      Object.entries(
        form.state.fieldMeta as Record<
          string,
          { isTouched?: boolean } | undefined
        >
      )
        .filter(([name, meta]) => meta?.isTouched && name !== changed.name)
        .map(([name]) => name)
    );
    Promise.resolve(
      changed.afterChange(values[changed.name], runtimeContext, request.signal)
    )
      .then((patch) => {
        if (request.signal.aborted || !patch) {
          return;
        }
        const result = applyPrefill(form.state.values, patch, {
          touched,
          overwrite: changed.afterChangeOverwrite,
        });
        for (const name of result.filled) {
          form.setFieldValue(
            name as Path<TFieldValues>,
            result.values[name] as never,
            {
              dontUpdateMeta: true,
            }
          );
        }
        setPrefilled((previous) => ({
          ...previous,
          ...Object.fromEntries(
            result.filled.map((name) => [name, changed.label])
          ),
        }));
      })
      .catch(() => undefined);
  });
  return prefilled;
}

/** Dynamic-value fields follow the field they depend on. */
function useDynamicValueSync<TFieldValues extends FieldValues>(
  form: FormBuilderFormInstance<TFieldValues>,
  fields: AnyFieldDefinition<TFieldValues>[]
) {
  useEffect(() => {
    const fieldsWithDeps = fields.filter(
      (f): f is DynamicValueFieldDefinition<TFieldValues> =>
        f.type === "dynamic-value" && "dependsOn" in f
    );
    if (fieldsWithDeps.length === 0) {
      return;
    }

    const shouldTransform = (fieldName: string, fieldType: string) => {
      const isValueField = fieldName === "value";
      const isDynamic = fieldType === "dynamic-value";
      return !(isDynamic || isValueField);
    };

    for (const field of fieldsWithDeps) {
      const depField = field.dependsOn.field as Path<TFieldValues>;
      const currentVal = form.getFieldValue(depField);
      if (
        currentVal != null &&
        shouldTransform(field.name as string, field.type)
      ) {
        const transformed = field.dependsOn.transform(currentVal);
        if (typeof transformed === "string") {
          form.setFieldValue(
            field.name as Path<TFieldValues>,
            transformed as Parameters<
              FormBuilderFormInstance<TFieldValues>["setFieldValue"]
            >[1]
          );
        }
      }
    }
  }, [form, fields]);

  useEffect(() => {
    const win = window as WindowWithDynamicUpdates;
    const updates = win.__dynamicFieldUpdates;
    if (updates?.size) {
      for (const update of updates.values()) {
        try {
          form.setFieldValue(
            update.name as Path<TFieldValues>,
            update.value as Parameters<
              FormBuilderFormInstance<TFieldValues>["setFieldValue"]
            >[1]
          );
        } catch {
          // ignore
        }
      }
      updates.clear();
    }
  });
}

/** Section title and description, translated when given as keys. */
function sectionTexts(
  section: {
    title?: string;
    titleKey?: string;
    description?: string;
    descriptionKey?: string;
  },
  t: (key: string) => string
) {
  return {
    title: section.titleKey ? t(section.titleKey) : section.title,
    description: section.descriptionKey
      ? t(section.descriptionKey)
      : section.description,
  };
}

/** Anchors scroll to their section; tabs only switch. */
function scrollToSection(
  tabs: boolean,
  sections: { id: string; domId: string }[],
  id: string
) {
  if (tabs) {
    return;
  }
  const domId = sections.find((section) => section.id === id)?.domId;
  requestAnimationFrame(() =>
    document.getElementById(domId ?? "")?.scrollIntoView?.({ block: "start" })
  );
}

/** The legacy submit row, shown when `submitText` is given. */
function FormBuilderSubmit({
  actions,
  disabled,
  label,
}: {
  actions?: ReactNode;
  disabled: boolean;
  label?: string | null;
}) {
  const { t } = useTranslations();
  if (label == null) {
    return null;
  }
  return (
    <div className="mt-6 flex items-center justify-between">
      <div className="flex items-center gap-4">{actions}</div>
      {label ? (
        <Button disabled={disabled} type="submit">
          {t(label)}
        </Button>
      ) : null}
    </div>
  );
}

/** The stacked "create" panel opened from a field's search. */
function renderPendingCreate(
  createPanel: CreatePanelRenderer | null | undefined,
  pending:
    | {
        field: AnyFieldDefinition;
        label: string;
        resolve: (option?: FormSelectOption) => void;
      }
    | undefined,
  context: FormConfigContext,
  clear: () => void
) {
  if (!(pending && createPanel)) {
    return null;
  }
  return createPanel({
    field: pending.field,
    label: pending.label,
    context,
    onDone: (option) => {
      pending.resolve(option);
      clear();
    },
  });
}

export function FormBuilder<TFieldValues extends FieldValues>({
  actions,
  blocks,
  context,
  asFieldset = false,
  className,
  disabled = false,
  fields,
  form,
  isSubmitting = false,
  sections,
  submitText,
  showFormErrors = true,
  experience = {},
  step,
  onStepsChange,
  markChanges = false,
}: FormBuilderProps<TFieldValues>) {
  const { locale, t, translations } = useTranslations();
  const ux = useFormUx();
  const formId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const values = useStore(form.store, (state) => state.values);
  const formSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isValidating = useStore(form.store, (state) => state.isValidating);
  const submissionAttempts = useStore(
    form.store,
    (state) => state.submissionAttempts
  );
  const fieldMeta = useStore(
    form.store,
    (state) =>
      state.fieldMeta as Record<
        string,
        | { errors?: unknown[]; isTouched?: boolean; isBlurred?: boolean }
        | undefined
      >
  );
  const formErrors = useStore(form.store, (state) => state.errors);
  // An action that validates (`validate: true`) shows every error, as a save attempt does.
  const [revealed, setRevealed] = useState(false);
  const blocked = disabled || isSubmitting || formSubmitting;
  const setFieldValue = (name: string, value: unknown) => {
    if (!blocked) {
      form.setFieldValue(name as Path<TFieldValues>, value as never);
    }
  };
  const runtimeContext: FormConfigContext = {
    formType: "form",
    tableId: "form",
    tableType: "form",
    mode: "create",
    locale,
    translations,
    ...context,
    values,
    setFieldValue,
  };
  const blockContext = formBlockContext(form, runtimeContext, {
    blocked,
    submitting: isSubmitting || formSubmitting,
    isValidating,
    setFieldValue,
    reveal: () => setRevealed(true),
  });
  const submitted = submissionAttempts > 0 || revealed;
  const visibility: ErrorVisibility = {
    validateOn: experience.validateOn,
    submitted,
  };
  const shown = preparedFields(fields, values, locale ?? "en");
  const computed = applyComputedValues(
    shown as AnyFieldDefinition[],
    values,
    runtimeContext
  );
  const fieldErrors = fieldErrorsOf(fieldMeta);
  const visibleErrors = shownFormErrors(submitted, fieldErrors, formErrors);
  const conditions = formConditions(runtimeContext);
  const hints = ruleHints(
    (runtimeContext.formRules?.rules ?? []) as never,
    conditions?.matched ?? new Set<string>()
  );
  const requiredSet = new Set(
    shown
      .filter((field) =>
        fieldIsRequired(field as AnyFieldDefinition, runtimeContext)
      )
      .map((field) => String(field.name))
  );
  const markers = requiredMarkers(
    shown.map((field) => String(field.name)),
    requiredSet,
    experience.requiredMarker
  );
  const defaults = (form.options.defaultValues ?? {}) as Record<
    string,
    unknown
  >;
  const createPanel = useContext(CreatePanelContext);
  const [pendingCreate, setPendingCreate] = useState<{
    field: AnyFieldDefinition;
    label: string;
    resolve: (option?: FormSelectOption) => void;
  }>();
  const openCreateForm = useMemo(
    () =>
      createPanel
        ? (field: AnyFieldDefinition, label: string) =>
            new Promise<FormSelectOption | undefined>((resolve) =>
              setPendingCreate({ field, label, resolve })
            )
        : undefined,
    [createPanel]
  );
  const prefilled = usePrefillAfterChange(fields, values, form, runtimeContext);
  const resolvedBlocks = blocks
    ? resolveFormBlocks(
        blocks,
        fields.map((field) => String(field.name))
      )
    : undefined;
  const renderControl = (field: AnyFieldDefinition<TFieldValues>) => {
    if (fieldIsReadOnly(field)) {
      return (
        <ReadOnlyFieldView
          computed={Boolean(field.compute)}
          field={field as AnyFieldDefinition}
          value={computed[field.name]}
        />
      );
    }
    return (
      <RuntimeField
        context={runtimeContext}
        field={field as AnyFieldDefinition}
        value={values[field.name]}
      >
        {(resolved) => (
          <FormBuilderField
            context={runtimeContext}
            field={
              {
                ...resolved,
                fxDescribedBy: hints[String(field.name)]
                  ? `${formId}-${String(field.name)}-hint`
                  : undefined,
              } as unknown as AnyFieldDefinition<TFieldValues>
            }
            form={form}
            openCreateForm={openCreateForm}
            visibility={visibility}
          />
        )}
      </RuntimeField>
    );
  };
  const renderField = (name: string) => {
    const field = shown.find((candidate) => candidate.name === name);
    if (!field) {
      return null;
    }
    return renderControl(field);
  };
  const Root = asFieldset ? "fieldset" : "form";
  const sectionShapes = layoutSections(
    shown as AnyFieldDefinition[],
    sections as FormSectionShape[] | undefined,
    ux("formUx.other")
  );
  const baseNames = fields.map((field) => String(field.name));
  // Steps are plain data: a stable key keeps the same list across renders.
  const stepsKey = JSON.stringify(
    resolveFormSteps(experience.steps, baseNames, sectionShapes)
  );
  const steps = useMemo(
    () => JSON.parse(stepsKey) as ReturnType<typeof resolveFormSteps>,
    [stepsKey]
  );
  useEffect(() => {
    onStepsChange?.(steps);
  }, [onStepsChange, steps]);
  const currentStep = steps[Math.min(step ?? 0, steps.length - 1)];
  const stepNames = stepFieldNames(
    currentStep,
    shown as { name: unknown; followUpOf?: string }[]
  );
  const visibleSections = sectionShapes
    .map((section) => ({
      ...section,
      domId: `${formId}-section-${section.id}`,
      fields: stepNames
        ? section.fields.filter((name) => stepNames.has(name))
        : section.fields,
    }))
    .filter((section) => section.fields.length > 0);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [activeSection, setActiveSection] = useState<string>();
  const navMode = resolveSectionNav(
    experience.sectionNav,
    visibleSections.length
  );
  const sectionOpen = (section: FormSectionShape, index: number) =>
    openSections[section.id] ??
    sectionStartsOpen(section, {
      index,
      errors: visibleErrors,
      required: requiredSet,
    });
  const focusField = (name: string) => {
    const section = visibleSections.find((candidate) =>
      candidate.fields.includes(name)
    );
    if (section) {
      setOpenSections((previous) => ({ ...previous, [section.id]: true }));
      setActiveSection(section.id);
    }
    requestAnimationFrame(() => {
      const cell = rootRef.current?.querySelector<HTMLElement>(
        fieldCellSelector(name)
      );
      cell?.scrollIntoView?.({ block: "center" });
      cell
        ?.querySelector<HTMLElement>(
          'input:not([type="hidden"]), textarea, select, button[role="combobox"], [role="combobox"], [role="radio"], button'
        )
        ?.focus();
    });
  };
  useFocusAfterFailedSave(form, {
    submitting: formSubmitting,
    attempts: submissionAttempts,
    names: shown.map((field) => String(field.name)),
    focusField,
    summaryRef,
  });
  const gridField = (
    name: string,
    section: FormSectionShape & { columns?: 1 | 2 | 3 }
  ) => {
    const field = shown.find((candidate) => candidate.name === name);
    if (!field) {
      return null;
    }
    const key = String(field.name);
    const changed =
      markChanges &&
      !fieldIsReadOnly(field) &&
      valueChanged(values[key], defaults[key]);
    return (
      <FormFieldFrame
        changed={changed}
        field={field as AnyFieldDefinition}
        hint={hints[key]}
        hintId={`${formId}-${key}-hint`}
        key={key}
        marker={markers[key]}
        note={
          prefilled[key]
            ? ux("formUx.prefilled", { label: prefilled[key] ?? "" })
            : undefined
        }
        onRevert={() =>
          form.setFieldValue(
            field.name as Path<TFieldValues>,
            defaults[key] as never
          )
        }
        span={fieldGridSpan(field as { type: string }, section.columns)}
      >
        {renderControl(field)}
      </FormFieldFrame>
    );
  };

  useDynamicValueSync(form, fields);

  const tabs = navMode === "tabs";
  const shownSection = tabs
    ? (activeSection ?? visibleSections[0]?.id)
    : undefined;

  return (
    <Root
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!blocked) {
          form.handleSubmit();
        }
      }}
    >
      <div
        className="yayaw-fx-form"
        data-density={experience.density}
        ref={rootRef}
        style={
          {
            "--form-gap": formDensityGap(experience.density),
          } as import("react").CSSProperties
        }
      >
        {showFormErrors && submitted ? (
          <FormErrorSummary
            errors={visibleErrors}
            fields={shown.map((field) => ({
              name: String(field.name),
              label: field.label,
            }))}
            onSelect={focusField}
            summaryRef={summaryRef}
          />
        ) : null}
        {resolvedBlocks ? (
          <fieldset disabled={blocked}>
            <FormBlocks
              blocks={resolvedBlocks}
              context={blockContext}
              renderField={renderField}
            />
          </fieldset>
        ) : (
          <>
            {navMode === "none" ? null : (
              <FormSectionNav
                active={activeSection ?? shownSection}
                errors={Object.fromEntries(
                  visibleSections.map((section) => [
                    section.id,
                    sectionErrorCount(section, visibleErrors),
                  ])
                )}
                mode={navMode}
                onSelect={(id) => {
                  setActiveSection(id);
                  setOpenSections((previous) => ({ ...previous, [id]: true }));
                  scrollToSection(tabs, visibleSections, id);
                }}
                sections={visibleSections}
              />
            )}
            {visibleSections.map((section, index) => {
              const { title, description } = sectionTexts(section, t);
              return (
                <FormSectionView
                  description={description}
                  domId={section.domId}
                  errorCount={sectionErrorCount(section, visibleErrors)}
                  hidden={tabs && section.id !== shownSection}
                  key={section.id}
                  onToggle={() =>
                    setOpenSections((previous) => ({
                      ...previous,
                      [section.id]: !sectionOpen(section, index),
                    }))
                  }
                  open={sectionOpen(section, index)}
                  section={section}
                  title={title}
                >
                  {section.fields.map((name) => gridField(name, section))}
                </FormSectionView>
              );
            })}
          </>
        )}
      </div>
      {renderPendingCreate(createPanel, pendingCreate, runtimeContext, () =>
        setPendingCreate(undefined)
      )}
      <FormBuilderSubmit
        actions={actions}
        disabled={disabled || isSubmitting}
        label={submitText}
      />
    </Root>
  );
}
